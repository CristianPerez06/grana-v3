import {
  Money,
  STATEMENT_CHARGE_KINDS,
  USD_STATEMENT_TAX_KINDS,
  type StatementChargeKind,
  type UsdStatementTaxKind,
} from '@grana/validation'

// Minimal type used by the period-status logic. The full row in DB has more
// columns (id, account_id, is_estimated, etc.) — the pure functions only need
// the date fields plus the derived flags from related tables.
export type CardPeriodWithPayment = {
  id: string
  start_date: string
  end_date: string
  due_date: string
  has_payment: boolean
  tx_count: number
}

export type PeriodStatus = 'open' | 'closed' | 'overdue' | 'paid'

export type PeriodVariant =
  | 'futuro'
  | 'actual'
  | 'tarjeta_nueva'
  | 'cerrado_esperando_pago'
  | 'vencido'
  | 'pagado'
  /** Closed or overdue with nothing imputed: it closes by itself, nothing to pay. */
  | 'sin_consumos'

// ─── Period status / variant derivation ───────────────────────────────────────

export function derivePeriodStatus(
  period: { end_date: string; due_date: string },
  today: Date,
  hasPayment: boolean,
): PeriodStatus {
  if (hasPayment) return 'paid'

  const todayStr = formatDateISO(today)
  if (todayStr <= period.end_date) return 'open'
  if (todayStr <= period.due_date) return 'closed'
  return 'overdue'
}

export function derivePeriodVariant(
  period: { start_date: string; end_date: string; due_date: string },
  today: Date,
  hasPayment: boolean,
  txCount: number,
): PeriodVariant {
  const status = derivePeriodStatus(period, today, hasPayment)

  if (status === 'paid') return 'pagado'
  // An empty statement that already closed has nothing to pay or to fall due.
  if ((status === 'overdue' || status === 'closed') && txCount === 0) return 'sin_consumos'
  if (status === 'overdue') return 'vencido'
  if (status === 'closed') return 'cerrado_esperando_pago'

  // status === 'open'
  const todayStr = formatDateISO(today)
  if (period.start_date > todayStr) return 'futuro'
  if (txCount === 0) return 'tarjeta_nueva'
  return 'actual'
}

// ─── Statement lifecycle classification ───────────────────────────────────────

/**
 * Classify a card's periods into the three coexisting statements of an
 * Argentine credit card lifecycle, around which the detail screen is built:
 *
 * - `apagar`: a statement that already CLOSED but is not yet paid (`closed` or
 *   `overdue`) and has transactions imputed — what the user must pay now.
 *   `null` when everything is up to date.
 * - `curso`: the OPEN statement that contains `today` — still accruing charges.
 *   Falls back to the latest unpaid period when no open period contains today
 *   (so the screen always has a "current" anchor).
 * - `prox`: the first period chronologically AFTER `curso` (real row), or
 *   `null` when none exists yet (the caller may project one with
 *   `suggestNextPeriodDates`, which this pure function does not do).
 *
 * The three are mutually exclusive: a period chosen as `apagar` is never also
 * `curso` or `prox`. Pure: same input → same output.
 */
export function classifyPeriodsLifecycle<P extends CardPeriodWithPayment>(
  periods: P[],
  today: Date,
): { apagar: P | null; curso: P | null; prox: P | null } {
  if (periods.length === 0) return { apagar: null, curso: null, prox: null }

  const sorted = [...periods].sort((a, b) => a.start_date.localeCompare(b.start_date))
  const todayStr = formatDateISO(today)
  const unpaid = sorted.filter((p) => !p.has_payment)

  // "A pagar": prefer overdue-with-debt, then closed-with-debt. Most urgent first.
  const apagar =
    unpaid.find(
      (p) => derivePeriodStatus(p, today, false) === 'overdue' && p.tx_count > 0,
    ) ??
    unpaid.find(
      (p) => derivePeriodStatus(p, today, false) === 'closed' && p.tx_count > 0,
    ) ??
    null

  // "En curso": the open period containing today; fallback to the latest unpaid
  // period that is not the one already taken by `apagar`.
  const openNow = unpaid.find(
    (p) => p.start_date <= todayStr && todayStr <= p.end_date,
  )
  const curso =
    openNow ??
    [...unpaid].reverse().find((p) => p.id !== apagar?.id) ??
    null

  // "Próximo": first period chronologically after `curso` (or after `apagar`
  // when there is no `curso`), excluding the ones already picked.
  const anchor = curso ?? apagar
  const prox = anchor
    ? sorted.find(
        (p) =>
          p.start_date > anchor.start_date &&
          p.id !== apagar?.id &&
          p.id !== curso?.id,
      ) ?? null
    : null

  return { apagar, curso, prox }
}

// ─── Next-period date suggestion ──────────────────────────────────────────────

export function suggestNextPeriodDates(
  periods: Array<{ end_date: string; due_date: string }>,
  today: Date,
): { suggestedEndDate: string; suggestedDueDate: string } {
  const sorted = [...periods].sort((a, b) => a.end_date.localeCompare(b.end_date))

  if (sorted.length === 0) {
    // Fallback: no history to average from
    return {
      suggestedEndDate: addDays(today, 30),
      suggestedDueDate: addDays(today, 45),
    }
  }

  if (sorted.length === 1) {
    // Single period (card just created): the cycle length is unknown (default
    // 30 days) but the close→due gap IS known from that period — anchor on its
    // end_date, never on `today`, so the projection stays contiguous.
    const only = sorted[0]
    const gapDays = Math.max(1, daysBetween(only.end_date, only.due_date))
    const nextEnd = addDaysToISO(only.end_date, 30)
    return {
      suggestedEndDate: nextEnd,
      suggestedDueDate: dueAfterPreviousDueMonth(addDaysToISO(nextEnd, gapDays), only.due_date),
    }
  }

  // Average cycle length from last 3 pairs
  const pairs = sorted.slice(-4)
  let totalCycleDays = 0
  let totalGapDays = 0
  let count = 0

  for (let i = 1; i < pairs.length; i++) {
    totalCycleDays += daysBetween(pairs[i - 1].end_date, pairs[i].end_date)
    totalGapDays += daysBetween(pairs[i].end_date, pairs[i].due_date)
    count++
  }

  const avgCycleDays = Math.round(totalCycleDays / count)
  const avgGapDays = Math.round(totalGapDays / count)

  const last = sorted[sorted.length - 1]
  const nextEnd = addDaysToISO(last.end_date, avgCycleDays)
  const nextDue = dueAfterPreviousDueMonth(addDaysToISO(nextEnd, avgGapDays), last.due_date)

  return { suggestedEndDate: nextEnd, suggestedDueDate: nextDue }
}

/**
 * A card falls due once per calendar month — that is how banks issue
 * statements. Averaging days can still land a projected due date in the SAME
 * month as the previous statement's (previous due 02/11, close 19/11 + 11 days
 * → 30/11), which would put two statements of one card in November and none in
 * December. When the projection does not reach a later month than the previous
 * due date, it moves to the 1st of the month right after it.
 *
 * Only projections go through here: a due date the user typed from a real
 * statement is stored as given.
 */
export function dueAfterPreviousDueMonth(projectedDue: string, previousDue: string): string {
  if (projectedDue.slice(0, 7) > previousDue.slice(0, 7)) return projectedDue
  const [y, m] = previousDue.split('-').map(Number)
  return formatDateISO(new Date(y, m, 1))
}

// ─── Running-cycle confirmation planning (statement payment) ──────────────────

export type RunningCycleConfirmationInput = {
  /** Close of the period being paid — anchors the running cycle's start. */
  paidPeriodEndDate: string
  /** P(n+1), the cycle now running (usually estimated); null on legacy cards. */
  nextPeriod: {
    start_date: string
    end_date: string
    due_date: string
    has_payment: boolean
  } | null
  /** P(n+2) when a row already exists after the running cycle. */
  nextNext: {
    start_date: string
    end_date: string
    is_estimated: boolean
    has_payment: boolean
    has_transactions: boolean
  } | null
  /** Dates the user confirmed from the statement in hand. */
  confirmedEndDate: string
  confirmedDueDate: string
}

export type RunningCycleConfirmationPlan =
  | {
      action: 'reject'
      reason:
        | 'end_not_after_paid_close'
        | 'next_already_paid'
        | 'boundary_next_paid'
        | 'would_swallow_real_period'
    }
  | {
      action: 'apply'
      /** Legacy cards with no running period row: insert it directly confirmed. */
      createConfirmedNext: boolean
      /** Existing P(n+2) row when the confirmed close moves the boundary. */
      nextNextOp: 'none' | 'shift_extend' | 'shift_shrink' | 'reproject'
      /** No P(n+2) row: create the estimated one eagerly... */
      createEagerEstimated: boolean
      /** ...and move consumos past the confirmed close into it (shrink case). */
      reassignShrunkTailToEager: boolean
    }

/**
 * Paying P(n) confirms the dates of P(n+1) — the cycle the statement in hand
 * announces — instead of asking for P(n+2). This pure planner decides what the
 * mutation layer must do; it mirrors the period-date-edit cascade semantics
 * (contiguous boundary, transaction reassignment, paid-period guards).
 */
export function planRunningCycleConfirmation(
  input: RunningCycleConfirmationInput,
): RunningCycleConfirmationPlan {
  const { paidPeriodEndDate, nextPeriod, nextNext, confirmedEndDate, confirmedDueDate } = input

  if (confirmedEndDate <= paidPeriodEndDate) {
    return { action: 'reject', reason: 'end_not_after_paid_close' }
  }

  if (!nextPeriod) {
    return {
      action: 'apply',
      createConfirmedNext: true,
      nextNextOp: 'none',
      createEagerEstimated: true,
      reassignShrunkTailToEager: false,
    }
  }

  const datesChanged =
    nextPeriod.end_date !== confirmedEndDate || nextPeriod.due_date !== confirmedDueDate

  if (datesChanged && nextPeriod.has_payment) {
    return { action: 'reject', reason: 'next_already_paid' }
  }

  const newNextStart = addDaysToISO(confirmedEndDate, 1)

  if (nextNext && datesChanged && newNextStart !== nextNext.start_date) {
    if (nextNext.has_payment) {
      return { action: 'reject', reason: 'boundary_next_paid' }
    }

    if (confirmedEndDate >= nextNext.end_date) {
      // The confirmed close would swallow P(n+2). A bare estimated projection
      // is simply re-projected; anything with real data keeps the guard.
      if (!nextNext.is_estimated || nextNext.has_transactions) {
        return { action: 'reject', reason: 'would_swallow_real_period' }
      }
      return {
        action: 'apply',
        createConfirmedNext: false,
        nextNextOp: 'reproject',
        createEagerEstimated: false,
        reassignShrunkTailToEager: false,
      }
    }

    return {
      action: 'apply',
      createConfirmedNext: false,
      nextNextOp: confirmedEndDate > nextPeriod.end_date ? 'shift_extend' : 'shift_shrink',
      createEagerEstimated: false,
      reassignShrunkTailToEager: false,
    }
  }

  return {
    action: 'apply',
    createConfirmedNext: false,
    nextNextOp: 'none',
    createEagerEstimated: !nextNext,
    reassignShrunkTailToEager: !nextNext && confirmedEndDate < nextPeriod.end_date,
  }
}

// ─── Roll-forward planning (I-CRED-12) ────────────────────────────────────────

/** Safety cap: ten years of monthly cycles. Only corrupt data gets near it. */
export const MAX_ROLL_FORWARD_PERIODS = 120

export type PlannedPeriod = { start_date: string; end_date: string; due_date: string }

/**
 * Periods to create so that one covers `throughDate`: contiguous from the last
 * known period, each projected with `suggestNextPeriodDates` over the existing
 * periods PLUS the ones already planned. Returns `[]` when the last period
 * already reaches `throughDate`, or when there is no period to anchor on.
 * Pure: the caller inserts them.
 */
export function planPeriodRollForward(
  periods: Array<{ start_date: string; end_date: string; due_date: string }>,
  throughDate: string,
  today: Date,
): PlannedPeriod[] {
  if (periods.length === 0) return []
  const known = [...periods].sort((a, b) => a.end_date.localeCompare(b.end_date))
  const planned: PlannedPeriod[] = []

  let last = known[known.length - 1]
  while (last.end_date < throughDate && planned.length < MAX_ROLL_FORWARD_PERIODS) {
    const start = addDaysToISO(last.end_date, 1)
    const suggestion = suggestNextPeriodDates([...known, ...planned], today)
    // Degenerate history (non-increasing closes) must never stall the walk.
    const end =
      suggestion.suggestedEndDate >= start ? suggestion.suggestedEndDate : addDaysToISO(last.end_date, 30)
    const due = suggestion.suggestedDueDate > end ? suggestion.suggestedDueDate : addDaysToISO(end, 10)
    const next = { start_date: start, end_date: end, due_date: due }
    planned.push(next)
    last = next
  }

  return planned
}

// ─── Period close edit planning (boundary cascade + estimated absorption) ─────

export type PeriodEndEditLater = {
  id: string
  start_date: string
  end_date: string
  is_estimated: boolean
  has_payment: boolean
  has_transactions: boolean
}

export type PeriodEndEditPlan =
  | { action: 'reject'; reason: 'boundary_next_paid' | 'would_swallow_next' }
  | {
      action: 'apply'
      /** Empty estimated periods the new close covers entirely: deleted. */
      deleteIds: string[]
      /** The first period left after the new close, whose start follows it. */
      shift: { id: string; newStartDate: string; direction: 'extend' | 'shrink' } | null
      /** Absorption left no period after the edited one: project a new estimated. */
      createEstimatedAfter: boolean
    }

/**
 * Decide what editing a period's close does to the periods after it. The new
 * close may only swallow periods that are a bare projection (estimated, no
 * transactions, no payment): those are deleted. Anything with real data keeps
 * the `would_swallow_next` guard. Pure; mirrors `planRunningCycleConfirmation`.
 */
export function planPeriodEndEdit(input: {
  oldEndDate: string
  newEndDate: string
  /** Every period after the edited one, any order. */
  later: PeriodEndEditLater[]
}): PeriodEndEditPlan {
  const { oldEndDate, newEndDate } = input
  const later = [...input.later].sort((a, b) => a.start_date.localeCompare(b.start_date))
  const noop = { action: 'apply' as const, deleteIds: [], shift: null, createEstimatedAfter: false }

  const next = later[0]
  if (!next) return noop

  const newNextStart = addDaysToISO(newEndDate, 1)
  if (newNextStart === next.start_date) return noop

  if (next.has_payment) return { action: 'reject', reason: 'boundary_next_paid' }

  const swallowed = later.filter((p) => p.end_date <= newEndDate)
  if (swallowed.some((p) => !p.is_estimated || p.has_payment || p.has_transactions)) {
    return { action: 'reject', reason: 'would_swallow_next' }
  }

  const remaining = later.filter((p) => p.end_date > newEndDate)
  const following = remaining[0] ?? null
  if (following && following.has_payment) return { action: 'reject', reason: 'boundary_next_paid' }

  return {
    action: 'apply',
    deleteIds: swallowed.map((p) => p.id),
    shift: following
      ? {
          id: following.id,
          newStartDate: newNextStart,
          direction: newEndDate > oldEndDate ? 'extend' : 'shrink',
        }
      : null,
    createEstimatedAfter: following === null,
  }
}

// ─── Transaction → period assignment ──────────────────────────────────────────

export function assignTransactionToPeriod<P extends CardPeriodWithPayment>(
  periods: P[],
  txDate: string,
): P | null {
  return (
    periods.find(
      (p) => !p.has_payment && p.start_date <= txDate && txDate <= p.end_date,
    ) ?? null
  )
}

// ─── Installments / money arithmetic ──────────────────────────────────────────

export function splitAmountIntoInstallments(amount: number, n: number): Money[] {
  return Money.split(Money.from(amount), n)
}

export function sumMoneyValues(values: Array<number | string>): number {
  const total = values.reduce(
    (acc, value) => Money.add(acc, Money.from(value)),
    Money.from(0),
  )

  return Money.toNumber(total)
}

export function subtractMoneyValues(a: number | string, b: number | string): number {
  return Money.toNumber(Money.subtract(Money.from(a), Money.from(b)))
}

/**
 * Total ARS suggested when paying a statement: pending ARS + pending USD
 * converted at the payment-day fx rate, rounded to centavos. Returns null when
 * there is USD debt but no usable rate yet (the form shows "—" until typed).
 * Exact arithmetic via Money so the centavo never drifts.
 */
export function computeStatementPaymentTotal(
  pendingARS: number,
  pendingUSD: number,
  fxRate: number | null,
): number | null {
  if (pendingUSD <= 0) return Money.toNumber(Money.from(pendingARS))
  if (fxRate == null || fxRate <= 0) return null
  // Money.multiply rounds to centavos by contract.
  const usdInArs = Money.multiply(Money.from(pendingUSD), fxRate)
  return Money.toNumber(Money.add(Money.from(pendingARS), usdInArs))
}

// ─── Impuesto de sellos (stamp tax) ──────────────────────────────────────────

/**
 * Alícuotas provinciales más comunes del impuesto de sellos sobre resúmenes de
 * tarjeta, ordenadas por prevalencia. Se usan SOLO para sugerir montos en pesos
 * la primera vez (cuando la tarjeta todavía no tiene tasa). El usuario nunca ve
 * el porcentaje: la UI le muestra el monto resultante. 0,012 = 1,2% (Bs As y
 * varias), 0,01 = 1% (Tucumán), 0,001 = 0,1% (Jujuy / Santa Fe).
 */
export const COMMON_STAMP_TAX_RATES: readonly number[] = [0.012, 0.01, 0.001]

/**
 * Deriva la alícuota de sellos a partir del monto que el banco cobró y la base
 * (total del resumen). Es un ratio, NO dinero: se mantiene a precisión completa
 * (Money redondea a centavos y colapsaría una tasa como 0,001 a 0). Devuelve
 * null si la base o el monto no son positivos.
 */
export function deriveStampTaxRate(base: number, amount: number): number | null {
  if (base <= 0 || amount <= 0) return null
  return amount / base
}

/**
 * Sugiere el monto del impuesto de sellos para un resumen, dada la alícuota
 * recordada de la tarjeta y la base (total del resumen). El monto SÍ es dinero:
 * se redondea a centavos vía Money.multiply. Devuelve 0 si base o tasa no son
 * positivas.
 */
export function suggestStampTaxAmount(base: number, rate: number): number {
  if (base <= 0 || rate <= 0) return 0
  return Money.toNumber(Money.multiply(Money.from(base), rate))
}

// ─── Statement taxes on dollar spending ──────────────────────────────────────

export {
  STATEMENT_CHARGE_KINDS,
  USD_STATEMENT_TAX_KINDS,
  type StatementChargeKind,
  type UsdStatementTaxKind,
} from '@grana/validation'

/** Percepciones: the dollar taxes that, unlike the stamps, enter the pesos stamp base. */
export const STATEMENT_PERCEPTION_KINDS: readonly UsdStatementTaxKind[] = [
  'perception_income_tax',
  'vat_digital_services',
  'perception_gross_income',
]

export type StatementTaxRates = Record<UsdStatementTaxKind, number | null>

/**
 * Rates fixed by law, the same for every bank: the percepción a cuenta de
 * Ganancias (RG 5617, 30%) and the IVA on digital services (RG 4240, 21%). The bank
 * prints both next to the base. The stamp on dollars and the IIBB perception
 * depend on province and bank, so they have no statutory rate here.
 */
export const STATUTORY_STATEMENT_TAX_RATES: Partial<Record<UsdStatementTaxKind, number>> = {
  perception_income_tax: 0.3,
  vat_digital_services: 0.21,
}

/**
 * Suggested amount for each dollar tax on the statement base, or `null` when
 * there is nothing to suggest yet. The base is the pesos figure the bank prints
 * next to the percepciones — dollars at the CLOSING rate, never the payment-day
 * rate.
 *
 * - RG 5617 and IVA always use the statutory rate, with the centavo fraction
 *   DROPPED as the bank charges it (10.932,09 × 30% = 3.279,627 → 3.279,62). They
 *   are never learned: a rate derived back from a truncated amount would drift.
 * - The others use the rate the card learned, rounded, reproducing that bank.
 * - The stamp on dollars and the IIBB perception have no statutory rate: the first
 *   time, the user copies them from the statement.
 */
export function suggestStatementTaxes(input: {
  base: number | null
  rates: StatementTaxRates
}): Record<UsdStatementTaxKind, number | null> {
  const out = {} as Record<UsdStatementTaxKind, number | null>
  const hasBase = input.base != null && input.base > 0
  for (const kind of USD_STATEMENT_TAX_KINDS) {
    const learned = input.rates[kind]
    const statutory = STATUTORY_STATEMENT_TAX_RATES[kind]
    out[kind] = !hasBase
      ? null
      : statutory != null
        ? Money.toNumber(Money.multiplyTruncated(Money.from(input.base as number), statutory))
        : learned != null && learned > 0
          ? suggestStampTaxAmount(input.base as number, learned)
          : null
  }
  return out
}

/**
 * Base of the PESOS stamp: the statement's pending pesos plus the percepciones
 * registered in the same payment — the bank charges the stamp on those too. The
 * stamps themselves never enter it. Mirrors what `pay_card_period_legs` freezes
 * as `stamp_tax_base_ars`.
 */
export function computePesosStampBase(
  pendingARS: number,
  charges: Partial<Record<StatementChargeKind, number | null>>,
): number {
  return sumMoneyValues([
    pendingARS,
    ...STATEMENT_PERCEPTION_KINDS.map((kind) => Math.max(charges[kind] ?? 0, 0)),
  ])
}

/** Total of the taxes a payment registers, all in pesos. */
export function sumStatementCharges(
  charges: Partial<Record<StatementChargeKind, number | null>>,
): number {
  return sumMoneyValues(STATEMENT_CHARGE_KINDS.map((kind) => Math.max(charges[kind] ?? 0, 0)))
}

/**
 * Amounts offered as one-tap chips for the PESOS stamp: the card's learned
 * amount first (when there is one) and each common provincial rate applied to
 * the base, deduplicated, largest first. The user never sees a percentage.
 *
 * `max` keeps only the most likely ones — the learned amount, then the common
 * rates in order of prevalence — so the chips fit on one row; they are still
 * shown largest first.
 */
export function stampTaxChipAmounts(
  base: number,
  learnedRate: number | null,
  max: number = Infinity,
): number[] {
  const learned = learnedRate != null ? suggestStampTaxAmount(base, learnedRate) : 0
  return Array.from(
    new Set(
      [
        ...(learned > 0 ? [learned] : []),
        ...COMMON_STAMP_TAX_RATES.map((rate) => suggestStampTaxAmount(base, rate)),
      ].filter((amt) => amt > 0),
    ),
  )
    .slice(0, max)
    .sort((a, b) => b - a)
}

export type StatementPaymentDraftInput = {
  pendingARS: number
  pendingUSD: number
  /** The dollar part is paid in pesos at the payment-day rate. */
  pesifyUsd: boolean
  fxRate: number | null
  /** Pesos stamp, 0 when the bank charged none. */
  stampARS: number
  /** Taxes on dollar spending. Ignored unless `pesifyUsd`: paying dollars with dollars has none. */
  usdTaxes: Partial<Record<UsdStatementTaxKind, number | null>>
}

export type StatementPaymentDraft = {
  /** Dollars converted at the payment-day rate; null when not pesifying or no rate yet. */
  usdConvertedARS: number | null
  usdTaxesTotal: number
  /** Base the pesos stamp is suggested on: pending pesos + percepciones. */
  stampBase: number
  /** The taxes the payment registers, ready for `PayCardPeriodInput.charges`. */
  charges: Array<{ kind: StatementChargeKind; amount: number }>
  /** What the pesos debit cancels as ARS: pending pesos plus every tax. */
  arsToSettle: number
  /** The single pesos debit; null while a pesified payment has no rate. */
  arsDebit: number | null
}

/**
 * Everything the statement-payment screen derives from what the user typed, in
 * one place so web and native show the same numbers. Taxes are always charged in
 * pesos from the pesos account; pesifying adds the converted dollars to that
 * same debit (one debit, never two).
 */
export function computeStatementPaymentDraft(input: StatementPaymentDraftInput): StatementPaymentDraft {
  const pesify = input.pesifyUsd && input.pendingUSD > 0
  const usdTaxes = pesify ? input.usdTaxes : {}
  const charges: StatementPaymentDraft['charges'] = []
  if (input.stampARS > 0) charges.push({ kind: 'stamp_ars', amount: input.stampARS })
  for (const kind of USD_STATEMENT_TAX_KINDS) {
    const amount = usdTaxes[kind]
    if (amount != null && amount > 0) charges.push({ kind, amount })
  }
  const usdTaxesTotal = sumMoneyValues(
    charges.filter((c) => c.kind !== 'stamp_ars').map((c) => c.amount),
  )
  const total = pesify
    ? computeStatementPaymentTotal(input.pendingARS, input.pendingUSD, input.fxRate)
    : null
  const usdConvertedARS = total != null ? subtractMoneyValues(total, input.pendingARS) : null
  const arsToSettle = sumMoneyValues([input.pendingARS, ...charges.map((c) => c.amount)])
  const arsDebit = pesify
    ? usdConvertedARS != null
      ? sumMoneyValues([arsToSettle, usdConvertedARS])
      : null
    : arsToSettle
  return {
    usdConvertedARS,
    usdTaxesTotal,
    stampBase: computePesosStampBase(input.pendingARS, usdTaxes),
    charges,
    arsToSettle,
    arsDebit,
  }
}

// ─── ISO date arithmetic + AR clock helpers ──────────────────────────────────

const AR_TIMEZONE = 'America/Argentina/Buenos_Aires'

const arFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: AR_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/**
 * Today as a `Date` in the Argentina/Buenos_Aires timezone. The returned `Date`
 * carries the AR Y/M/D values; consumers should treat it as a calendar date,
 * not a precise instant. Used everywhere the "today" reference is the user's
 * AR calendar day (transactions, recurrences, card periods, etc.).
 */
export function getTodayAR(): Date {
  const parts = arFormatter.formatToParts(new Date())
  const year = Number(parts.find((p) => p.type === 'year')!.value)
  const month = Number(parts.find((p) => p.type === 'month')!.value)
  const day = Number(parts.find((p) => p.type === 'day')!.value)
  return new Date(year, month - 1, day)
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDaysToISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + days)
  return formatDateISO(date)
}

export function addMonthsToISO(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const date = new Date(y, m - 1 + months, d)
  return formatDateISO(date)
}

function addDays(date: Date, days: number): string {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return formatDateISO(result)
}

function daysBetween(isoA: string, isoB: string): number {
  const [ay, am, ad] = isoA.split('-').map(Number)
  const [by, bm, bd] = isoB.split('-').map(Number)
  const a = new Date(ay, am - 1, ad).getTime()
  const b = new Date(by, bm - 1, bd).getTime()
  return Math.round((b - a) / (1000 * 60 * 60 * 24))
}
