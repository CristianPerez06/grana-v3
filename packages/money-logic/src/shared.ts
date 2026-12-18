import { Money, type MoneyType } from '@grana/validation'
import type { BalanceCurrency } from './balance'

/**
 * Shared module (Compartido) — pure debt math. The caller (web/mobile queries)
 * fetches the shared splits and settlements from Supabase, pre-filters what
 * currently counts (received reimbursements, due installments) and passes plain
 * rows here. No I/O, no React, no DB types. See
 * openspec/changes/add-shared-expenses/design.md (D2, D9, D11).
 */

// ─── Split a shared amount by percentages ────────────────────────────────────

/**
 * Split `amount` across `percentages` (each 1..100, summing 100), distributing
 * the rounding residue to the FIRST part so the parts sum EXACTLY to `amount`
 * (no centavo lost or invented). Mirrors the residue handling of `Money.split`.
 */
export function splitAmountByPercentages(
  amount: number | string,
  percentages: number[],
): MoneyType[] {
  if (percentages.length === 0) return []
  const total = Money.from(amount)
  const parts = percentages.map((p) => Money.multiply(total, p / 100))
  const sum = parts.reduce((acc, m) => Money.add(acc, m), Money.from(0))
  const residue = Money.subtract(total, sum)
  parts[0] = Money.add(parts[0], residue)
  return parts
}

// ─── Installment / reimbursement period gating ───────────────────────────────

/**
 * Whether a movement currently counts toward the debt, given a reference date.
 * A future credit-card installment (its `dueDate` falls in a month AFTER the
 * reference month) does not count until its month arrives; each cuota adds its
 * share of debt only when due. A `null` dueDate (cash/debit or non-installment)
 * always counts. The same gate aligns an "en resumen" reimbursement with the
 * period of the cuota it reduces. Pure: dates are 'YYYY-MM-DD' strings, compared
 * by year-month so there is no timezone dependency.
 */
export function countsByPeriod(dueDate: string | null | undefined, asOf: string): boolean {
  if (!dueDate) return true
  return dueDate.slice(0, 7) <= asOf.slice(0, 7)
}

/**
 * Whether a shared reimbursement currently reduces the household debt. It must
 * be received (`receivedAt` set, not cancelled) and its own period must have
 * arrived. A received "a cuenta" reimbursement (no due date) counts now — it is
 * real money that already moved, so it impacts the balance today even if the
 * expense it offsets is a card purchase that only settles in a later month; the
 * forward view of that expense is surfaced by the projection, not by deferring
 * the reimbursement. An "en resumen" reimbursement carries the due date of the
 * statement it lands in and counts then. Pure: 'YYYY-MM-DD' compared by year-month.
 */
export function reimbursementCountsTowardDebt(
  receivedAt: string | null | undefined,
  cancelledAt: string | null | undefined,
  dueDate: string | null | undefined,
  asOf: string,
): boolean {
  if (receivedAt == null || cancelledAt != null) return false
  return countsByPeriod(dueDate, asOf)
}

// ─── Derived household debt ──────────────────────────────────────────────────

/**
 * One member's split of a shared movement, annotated with what the debt formula
 * needs. `movementOwnerId` is who paid the expense / received the reimbursement.
 * `counts` is decided by the query: future installments and pending/cancelled
 * reimbursements are `false`; due installments and received reimbursements `true`.
 */
export type DebtMovementSplit = {
  currencyCode: BalanceCurrency
  memberId: string
  movementOwnerId: string
  movementKind: 'expense' | 'reimbursement'
  amountAssigned: number | string
  counts: boolean
}

/** A registered settlement (debt repayment) between two members. */
export type DebtSettlement = {
  currencyCode: BalanceCurrency
  payerId: string
  receiverId: string
  amount: number | string
  counts: boolean
  /** When the money moved — 'YYYY-MM-DD' or a full timestamp. The debt at a
   *  given moment counts every settlement regardless; this places each one in a
   *  month when the balance is decomposed into where it came from. */
  date: string
}

/** Net balance per member id, in `number` form. Positive = owed; negative = owes. */
export type MemberBalances = Record<string, number>

/** Debt amounts below this (in absolute value) are treated as "settled". */
const DEBT_TOLERANCE = 0.01

/**
 * Net balance per member for ONE currency. Positive = the member is owed money;
 * negative = the member owes. Across all members it sums to zero. Pure.
 *
 * Signed sum (D9):
 * - expense split (member ≠ payer): the payer fronted the member's share → the
 *   member owes the payer that share.
 * - reimbursement split (member ≠ receiver): reverses it → the receiver owes the
 *   member back their share of the refund.
 * - settlement: the payer paid the receiver → reduces what the payer owed.
 */
export function computeHouseholdBalances(
  splits: DebtMovementSplit[],
  settlements: DebtSettlement[],
  currency: BalanceCurrency,
): MemberBalances {
  const bal = new Map<string, MoneyType>()
  const get = (id: string) => bal.get(id) ?? Money.from(0)
  const credit = (id: string, m: MoneyType) => bal.set(id, Money.add(get(id), m))
  const debit = (id: string, m: MoneyType) => bal.set(id, Money.subtract(get(id), m))

  for (const s of splits) {
    if (s.currencyCode !== currency || !s.counts) continue
    if (s.memberId === s.movementOwnerId) continue // own share creates no debt
    const share = Money.from(s.amountAssigned)
    if (s.movementKind === 'expense') {
      credit(s.movementOwnerId, share) // owner is owed the member's share
      debit(s.memberId, share) // member owes it
    } else {
      // reimbursement received by the owner: the member's share is credited back
      debit(s.movementOwnerId, share)
      credit(s.memberId, share)
    }
  }

  for (const t of settlements) {
    if (t.currencyCode !== currency || !t.counts) continue
    const amt = Money.from(t.amount)
    credit(t.payerId, amt) // paying down reduces what the payer owed
    debit(t.receiverId, amt)
  }

  const out: MemberBalances = {}
  for (const [id, m] of bal) out[id] = Money.toNumber(m)
  return out
}

export type PairwiseDebt =
  | { kind: 'settled' }
  | { kind: 'owes'; from: string; to: string; amount: number }

/**
 * Pairwise debt between two members from their net balances, for one currency.
 * Amounts under one centavo are reported as settled. For a 2-member household
 * `balances[memberA] === -balances[memberB]` by construction.
 */
export function pairwiseDebt(
  balances: MemberBalances,
  memberA: string,
  memberB: string,
): PairwiseDebt {
  const a = balances[memberA] ?? 0
  if (Math.abs(a) < DEBT_TOLERANCE) return { kind: 'settled' }
  // a > 0 → A is owed → B owes A; a < 0 → A owes B.
  return a > 0
    ? { kind: 'owes', from: memberB, to: memberA, amount: a }
    : { kind: 'owes', from: memberA, to: memberB, amount: -a }
}

// ─── Monthly projection (próximos compromisos) ───────────────────────────────

/**
 * A split kept in raw, projectable form: its debt contribution is re-gated per
 * reference month so the same dataset answers "what counts today" and "what
 * enters next month". `gateDueDate` is the date that gates it — each movement by
 * its own due date (D1). `transactionId` + `label` let the projection itemise
 * what lands in each upcoming month.
 */
export type ProjectableSplit = {
  currencyCode: BalanceCurrency
  memberId: string
  movementOwnerId: string
  movementKind: 'expense' | 'reimbursement'
  amountAssigned: number | string
  gateDueDate: string | null
  receivedAt: string | null
  cancelledAt: string | null
  transactionId: string
  label: string
  /** The movement's own accounting date (used to order the ledger when there is
   *  no gating due date — cash/debit). 'YYYY-MM-DD'. */
  date: string
  /** Which installment of a card purchase this split's movement is; `null` when it
   *  is not an installment. Display only. */
  installment?: Installment | null
}

/** "cuota {n} de {total}". */
export type Installment = { n: number; total: number }

/**
 * How a split moves member A's net balance (positive = A is owed more). Own-share
 * splits create no debt. Mirrors the signed sum of `computeHouseholdBalances`.
 */
export function splitContributionForA(s: ProjectableSplit, memberA: string): number {
  if (s.memberId === s.movementOwnerId) return 0
  const amt = typeof s.amountAssigned === 'string' ? Number(s.amountAssigned) : s.amountAssigned
  const sign = s.movementKind === 'expense' ? 1 : -1
  if (s.movementOwnerId === memberA) return sign * amt // A paid: A is owed (expense) / owes back (reimb)
  if (s.memberId === memberA) return -sign * amt // A's share: A owes (expense) / is credited (reimb)
  return 0
}

/** Re-gate a projectable split to a concrete `DebtMovementSplit` for `asOf`. */
export function gateSplit(s: ProjectableSplit, asOf: string): DebtMovementSplit {
  const counts =
    s.movementKind === 'reimbursement'
      ? reimbursementCountsTowardDebt(s.receivedAt, s.cancelledAt, s.gateDueDate, asOf)
      : countsByPeriod(s.gateDueDate, asOf)
  return {
    currencyCode: s.currencyCode,
    memberId: s.memberId,
    movementOwnerId: s.movementOwnerId,
    movementKind: s.movementKind,
    amountAssigned: s.amountAssigned,
    counts,
  }
}

/** Net debt between two members for one currency, evaluated at `asOf`. */
export function householdDebtAt(
  splits: ProjectableSplit[],
  settlements: DebtSettlement[],
  currency: BalanceCurrency,
  asOf: string,
  memberA: string,
  memberB: string,
): PairwiseDebt {
  const gated = splits.map((s) => gateSplit(s, asOf))
  return pairwiseDebt(computeHouseholdBalances(gated, settlements, currency), memberA, memberB)
}

// ─── Where the debt came from ────────────────────────────────────────────────

/** 'YYYY-MM' of the month a split enters the debt. A card split enters when its
 *  statement falls due; a reimbursement "a cuenta" when it was received; anything
 *  else on the movement's own accounting date. */
const splitDebtMonth = (s: ProjectableSplit): string => {
  if (s.gateDueDate) return s.gateDueDate.slice(0, 7)
  if (s.movementKind === 'reimbursement' && s.receivedAt) return s.receivedAt.slice(0, 7)
  return s.date.slice(0, 7)
}

/** Today's debt and the two terms it is made of. */
export type DebtRollforward = {
  /** What was already owed when the month began. */
  opening: PairwiseDebt
  /** What the month moved. A direction of its own, which can be the opposite of
   *  `opening`'s; `settled` means the debt did not move at all. */
  month: PairwiseDebt
  /** The debt today — the same figure `householdDebtAt` derives, untouched. */
  closing: PairwiseDebt
}

/**
 * Where today's debt came from: what was already owed when `month` began, and
 * what `month` moved.
 *
 * `closing` is the debt today, derived exactly as before. `opening` runs the
 * same engine over a FILTERED input — only the rows that had entered the debt
 * before `month` — and the month's movement falls out as the difference.
 *
 * Deriving the movement instead of computing it is the point: `opening + month
 * === closing` then holds by construction, not because two computations happened
 * to agree. It is also why this cannot be done by asking `householdDebtAt` for a
 * past date: `asOf` gates whether each expense's impact month has arrived, but
 * lets every settlement through whenever it was paid, so a past date subtracts
 * payments that had not happened yet and returns a plausible, wrong number.
 * Filtering the rows — splits by their impact month, settlements by their own
 * date — is what makes the opening true, and reusing the engine is what keeps
 * the signs, the reimbursements and the contra entries in one place.
 *
 * Pure: no I/O, no clock.
 */
export function householdDebtRollforward(
  splits: ProjectableSplit[],
  settlements: DebtSettlement[],
  currency: BalanceCurrency,
  /** 'YYYY-MM' of the month being decomposed. */
  month: string,
  /** Reference date for the gate of `closing` — normally today. */
  asOf: string,
  memberA: string,
  memberB: string,
): DebtRollforward {
  const gated = splits.map((s) => gateSplit(s, asOf))
  const closingBalances = computeHouseholdBalances(gated, settlements, currency)

  const openingBalances = computeHouseholdBalances(
    splits.filter((s) => splitDebtMonth(s) < month).map((s) => gateSplit(s, asOf)),
    settlements.filter((t) => t.date.slice(0, 7) < month),
    currency,
  )

  const moved = (closingBalances[memberA] ?? 0) - (openingBalances[memberA] ?? 0)

  return {
    opening: pairwiseDebt(openingBalances, memberA, memberB),
    month: pairwiseDebt({ [memberA]: moved, [memberB]: -moved }, memberA, memberB),
    closing: pairwiseDebt(closingBalances, memberA, memberB),
  }
}

/** One movement that lands in a projected month, with its effect on A. */
export type OutlookItem = {
  transactionId: string
  label: string
  /** Effect on A's balance for that month (negative = A owes more). */
  amountForA: number
}

export type OutlookMonth = {
  /** 'YYYY-MM' of the projected month. */
  month: string
  /** The cumulative net debt at the end of that month (positive = B owes A). */
  cumulativeForA: number
  /** What this month adds vs. the previous one (positive = B owes A more). */
  deltaForA: number
  /** The movements that land in this month (sum of `amountForA` === `deltaForA`). */
  items: OutlookItem[]
}

/**
 * Project the cumulative debt, the per-month increment ("lo que entra") and the
 * itemised movements landing in each month, for one currency. `asOfByMonth` maps
 * each 'YYYY-MM' to a reference date within it. The delta of the first entry is
 * measured against `baselineForA` (the debt the month just before the sequence).
 * A movement lands in a month when its own gate date falls in that month (so
 * already-counted "a cuenta" splits sit in the baseline, not in a future month).
 * Pure: re-gates the same splits per month; no I/O.
 */
export function householdOutlook(
  splits: ProjectableSplit[],
  settlements: DebtSettlement[],
  currency: BalanceCurrency,
  asOfByMonth: Array<{ month: string; asOf: string }>,
  memberA: string,
  baselineForA: number,
): OutlookMonth[] {
  let prev = baselineForA
  const out: OutlookMonth[] = []
  for (const { month, asOf } of asOfByMonth) {
    const gated = splits.map((s) => gateSplit(s, asOf))
    const cumulativeForA = computeHouseholdBalances(gated, settlements, currency)[memberA] ?? 0

    // Movements whose gate month is exactly this month, grouped by transaction.
    const byTx = new Map<string, OutlookItem>()
    for (const s of splits) {
      if (s.currencyCode !== currency) continue
      if (!s.gateDueDate || s.gateDueDate.slice(0, 7) !== month) continue
      if (s.movementKind === 'reimbursement' && (s.receivedAt == null || s.cancelledAt != null)) continue
      const c = splitContributionForA(s, memberA)
      if (c === 0) continue
      const cur = byTx.get(s.transactionId) ?? {
        transactionId: s.transactionId,
        label: s.label,
        amountForA: 0,
      }
      cur.amountForA += c
      byTx.set(s.transactionId, cur)
    }
    const items = [...byTx.values()]
      .filter((i) => Math.abs(i.amountForA) > 0.01)
      .sort((a, b) => Math.abs(b.amountForA) - Math.abs(a.amountForA))

    out.push({ month, cumulativeForA, deltaForA: cumulativeForA - prev, items })
    prev = cumulativeForA
  }
  return out
}

// ─── Cuenta corriente (derived ledger) ───────────────────────────────────────

/** A settlement enriched for the ledger: identity, date and display status. */
export type LedgerSettlement = {
  currencyCode: BalanceCurrency
  id: string
  date: string
  payerId: string
  receiverId: string
  amount: number | string
  /** `reversed` = original anulada por contraasiento; `contra` = el contraasiento. */
  status: 'completed' | 'pending' | 'reversed' | 'contra'
  /** On a `contra`: the id of the settlement it reverses. */
  reversesId?: string | null
}

/** Semantic of "qué cambia" — the UI maps it to natural-language copy. */
export type LedgerChange =
  | 'adds_other_share' // gasto que pagó A: suma la parte del otro (+)
  | 'adds_your_share' // gasto que pagó el otro: suma tu parte (−)
  | 'reduces_debt' // reintegro: baja la deuda
  | 'reduces_balance' // liquidación: reduce el saldo
  | 'restores_amount' // contraasiento: restaura el importe

export type LedgerEntry = {
  id: string
  /** Impact date 'YYYY-MM-DD' (gating date when present, else the movement date). */
  date: string
  label: string
  kind: 'expense' | 'reimbursement' | 'settlement'
  /** Settlement display state; `null` for expense/reimbursement. */
  state: 'completed' | 'pending' | 'reversed' | 'contra' | null
  /** Who paid the expense / registered the settlement (for "Pagó X · split"). */
  payerId: string | null
  /** Signed effect on member A's balance (positive = in A's favour). */
  amountForA: number
  /** Running balance for A after this entry (positive = B owes A). */
  runningForA: number
  change: LedgerChange
  /** On a settlement `contra`: the id of the settlement it reverses. */
  reversesId?: string | null
  /** On an installment: which one. */
  installment?: Installment | null
}

export type CurrentAccountEquation = {
  /** Partes del otro en lo que pagó A (+). */
  otherSharesYouPaid: number
  /** Tus partes en lo que pagó el otro (−). */
  yourSharesTheyPaid: number
  /** Reintegros y liquidaciones (cobradas). */
  reimbursementsAndSettlements: number
  /** = los tres anteriores. Positive = B owes A. */
  balanceForA: number
}

export type CurrentAccount = {
  currency: BalanceCurrency
  /** Entries in DISPLAY order (most recent first). */
  entries: LedgerEntry[]
  equation: CurrentAccountEquation
  debt: PairwiseDebt
}

/**
 * Derive the cuenta corriente (running ledger) for one currency at `asOf`, from
 * the same splits + settlements as the debt. Each shared expense/reimbursement is
 * one entry (grouped by transaction) signed by its effect on member A; each
 * settlement is one entry. The running balance is the cumulative effect on A and
 * its final value EQUALS `householdDebtAt` for A (same inputs, same gating). The
 * equation aggregates the entries by kind (a reconciliation check; the screen
 * groups them per month with `deriveMonthlyAccounts`). Pure; `Money`
 * accumulation so there is no centavo drift. See spec `shared`
 * "La cuenta del mes explica el saldo de hoy".
 */
export function deriveCurrentAccount(
  splits: ProjectableSplit[],
  settlements: LedgerSettlement[],
  currency: BalanceCurrency,
  asOf: string,
  memberA: string,
  _memberB: string,
): CurrentAccount {
  type Draft = Omit<LedgerEntry, 'runningForA'> & { amt: MoneyType }
  const byTx = new Map<string, Draft>()

  for (const s of splits) {
    if (s.currencyCode !== currency) continue
    const counts =
      s.movementKind === 'reimbursement'
        ? reimbursementCountsTowardDebt(s.receivedAt, s.cancelledAt, s.gateDueDate, asOf)
        : countsByPeriod(s.gateDueDate, asOf)
    if (!counts) continue
    const c = splitContributionForA(s, memberA)
    const impactDate =
      s.movementKind === 'reimbursement'
        ? s.gateDueDate ?? s.receivedAt?.slice(0, 10) ?? s.date // receivedAt is a timestamp
        : s.gateDueDate ?? s.date
    const existing = byTx.get(s.transactionId)
    if (existing) {
      existing.amt = Money.add(existing.amt, Money.from(c))
      existing.amountForA = Money.toNumber(existing.amt)
    } else {
      const paidByA = s.movementOwnerId === memberA
      byTx.set(s.transactionId, {
        id: s.transactionId,
        date: impactDate,
        label: s.label,
        kind: s.movementKind,
        state: null,
        payerId: s.movementOwnerId,
        installment: s.installment ?? null,
        amt: Money.from(c),
        amountForA: c,
        change:
          s.movementKind === 'reimbursement'
            ? 'reduces_debt'
            : paidByA
              ? 'adds_other_share'
              : 'adds_your_share',
      })
    }
  }

  const drafts: Draft[] = [...byTx.values()]

  for (const t of settlements) {
    if (t.currencyCode !== currency) continue
    const amt = Money.from(t.amount)
    // A settlement reduces what the payer owed: +amount to the payer's balance.
    const forA = t.payerId === memberA ? amt : t.receiverId === memberA ? Money.subtract(Money.from(0), amt) : Money.from(0)
    drafts.push({
      id: t.id,
      date: t.date,
      label: t.status === 'contra' ? 'Reversión de liquidación' : 'Liquidación',
      kind: 'settlement',
      state: t.status,
      payerId: t.payerId,
      amt: forA,
      amountForA: Money.toNumber(forA),
      change: t.status === 'contra' ? 'restores_amount' : 'reduces_balance',
      reversesId: t.reversesId ?? null,
    })
  }

  // Chronological ASC to compute the running balance (id as a stable tiebreaker).
  drafts.sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  )

  let running = Money.from(0)
  let other = Money.from(0)
  let yours = Money.from(0)
  let reimbSettle = Money.from(0)
  const asc: LedgerEntry[] = drafts.map((d) => {
    running = Money.add(running, d.amt)
    if (d.kind === 'expense') {
      if (d.payerId === memberA) other = Money.add(other, d.amt)
      else yours = Money.add(yours, d.amt)
    } else {
      reimbSettle = Money.add(reimbSettle, d.amt)
    }
    const { amt: _omit, ...rest } = d
    return { ...rest, runningForA: Money.toNumber(running) }
  })

  const balanceForA = Money.toNumber(running)
  const debt: PairwiseDebt =
    Math.abs(balanceForA) < DEBT_TOLERANCE
      ? { kind: 'settled' }
      : balanceForA > 0
        ? { kind: 'owes', from: _memberB, to: memberA, amount: balanceForA }
        : { kind: 'owes', from: memberA, to: _memberB, amount: -balanceForA }

  return {
    currency,
    entries: asc.reverse(), // display: most recent first
    equation: {
      otherSharesYouPaid: Money.toNumber(other),
      yourSharesTheyPaid: Money.toNumber(yours),
      reimbursementsAndSettlements: Money.toNumber(reimbSettle),
      balanceForA,
    },
    debt,
  }
}

// ─── Cuenta del mes (the screen's grouping of the ledger) ────────────────────

/** One movement of a month's group: what the unfolded row lists. */
export type MonthlyItem = {
  /** The movement's id (an installment's own id). */
  id: string
  /** The date that puts it in the month (its ledger date). */
  date: string
  label: string
  /** Its effect on A (positive = in A's favour). */
  amountForA: number
  installment: Installment | null
}

/**
 * A group of shared movements of one month: the summed effect on A, how many,
 * and the movements themselves, newest first (display order). `count === items.length` and the
 * items add up to `amountForA`, by construction.
 */
export type MonthlyGroup = { amountForA: number; count: number; items: MonthlyItem[] }

/** A settlement row of a month's account. */
export type MonthlyPayment = {
  id: string
  /** Its own date (a timestamp for settlements). */
  date: string
  payerId: string | null
  /** Effect on A (positive = in A's favour). */
  amountForA: number
  state: 'completed' | 'pending' | 'reversed' | 'contra'
  /** The reversal, when it landed in the SAME month: shown in one box with the
   *  original struck through. The pair adds up to zero. */
  reversal: { id: string; date: string; amountForA: number } | null
  /** On a `reversed` original whose reversal landed in a LATER month: its date. */
  reversedOn: string | null
  /** On a `contra` whose original landed in an EARLIER month: the original's date. */
  reversesDate: string | null
}

/** One month of the account between the two members, for one currency. */
export type MonthlyAccount = {
  /** 'YYYY-MM'. */
  month: string
  /** The balance the month opened with (positive = B owes A) — the previous close. */
  openingForA: number
  /** Expenses A paid: the other member's shares. */
  youPaid: MonthlyGroup
  /** Expenses the other member paid: A's shares. */
  theyPaid: MonthlyGroup
  /** Received reimbursements on shared expenses. */
  reimbursements: MonthlyGroup
  /** Settlements, oldest first. A reversal paired in the same month is not listed
   *  on its own: it rides on its original's `reversal`. */
  payments: MonthlyPayment[]
  /** `openingForA` + every row of the month (positive = B owes A). */
  closingForA: number
}

const monthOf = (date: string): string => date.slice(0, 7)

/**
 * Group a currency's ledger into the per-month account the screen shows: the
 * current month first (always present, possibly empty), then every earlier month
 * that had movements, newest first. A movement lands in the month of its ledger
 * date — the impact date for expenses/reimbursements, the settlement's own date
 * for payments — the same rule `householdDebtRollforward` uses for its opening,
 * so the current month's `openingForA` IS that opening. Each month opens with the
 * previous one's close, so `opening + rows = closing` holds by construction and
 * the current month's close is the ledger's final running balance. Months with
 * no movement are not listed (their close is the previous one). Pure.
 * See spec `shared` "La cuenta del mes explica el saldo de hoy".
 */
export function deriveMonthlyAccounts(
  entries: LedgerEntry[],
  memberA: string,
  currentMonth: string,
): MonthlyAccount[] {
  const asc = [...entries].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  )
  // A movement dated past the current month cannot count today; clamp defensively.
  const keyOf = (e: LedgerEntry) => {
    const m = monthOf(e.date)
    return m > currentMonth ? currentMonth : m
  }

  const contraByOriginal = new Map<string, LedgerEntry>()
  const originalById = new Map<string, LedgerEntry>()
  for (const e of asc) {
    if (e.kind !== 'settlement') continue
    if (e.state === 'contra' && e.reversesId) contraByOriginal.set(e.reversesId, e)
    else originalById.set(e.id, e)
  }

  type Acc = {
    month: string
    amt: MoneyType
    youPaid: GroupAcc
    theyPaid: GroupAcc
    reimb: GroupAcc
    payments: MonthlyPayment[]
  }
  type GroupAcc = { amt: MoneyType; items: MonthlyItem[] }
  const zero = (): GroupAcc => ({ amt: Money.from(0), items: [] })
  // Added where the group sums, so the list and the total cannot disagree.
  const addTo = (g: GroupAcc, e: LedgerEntry, amt: MoneyType) => {
    g.amt = Money.add(g.amt, amt)
    g.items.push({ id: e.id, date: e.date, label: e.label, amountForA: e.amountForA, installment: e.installment ?? null })
  }
  const groupOut = (g: GroupAcc): MonthlyGroup => ({
    amountForA: Money.toNumber(g.amt),
    count: g.items.length,
    // Summed oldest first; shown newest first, like every list of the app.
    items: [...g.items].reverse(),
  })
  const byMonth = new Map<string, Acc>()
  const accOf = (month: string): Acc => {
    let a = byMonth.get(month)
    if (!a) {
      a = { month, amt: Money.from(0), youPaid: zero(), theyPaid: zero(), reimb: zero(), payments: [] }
      byMonth.set(month, a)
    }
    return a
  }
  accOf(currentMonth)

  for (const e of asc) {
    const acc = accOf(keyOf(e))
    const amt = Money.from(e.amountForA)
    acc.amt = Money.add(acc.amt, amt)
    if (e.kind === 'expense') {
      addTo(e.payerId === memberA ? acc.youPaid : acc.theyPaid, e, amt)
      continue
    }
    if (e.kind === 'reimbursement') {
      addTo(acc.reimb, e, amt)
      continue
    }
    // Settlement.
    if (e.state === 'contra' && e.reversesId) {
      const original = originalById.get(e.reversesId)
      if (original && keyOf(original) === keyOf(e)) continue // rides on its original
      acc.payments.push({
        id: e.id,
        date: e.date,
        payerId: e.payerId,
        amountForA: e.amountForA,
        state: 'contra',
        reversal: null,
        reversedOn: null,
        reversesDate: original?.date ?? null,
      })
      continue
    }
    const contra = contraByOriginal.get(e.id)
    const sameMonth = contra ? keyOf(contra) === keyOf(e) : false
    acc.payments.push({
      id: e.id,
      date: e.date,
      payerId: e.payerId,
      amountForA: e.amountForA,
      state: e.state ?? 'completed',
      reversal: contra && sameMonth ? { id: contra.id, date: contra.date, amountForA: contra.amountForA } : null,
      reversedOn: contra && !sameMonth ? contra.date : null,
      reversesDate: null,
    })
  }

  const months = [...byMonth.values()].sort((a, b) => (a.month < b.month ? -1 : 1))
  let running = Money.from(0)
  const out: MonthlyAccount[] = []
  for (const m of months) {
    const opening = running
    running = Money.add(running, m.amt)
    out.push({
      month: m.month,
      openingForA: Money.toNumber(opening),
      youPaid: groupOut(m.youPaid),
      theyPaid: groupOut(m.theyPaid),
      reimbursements: groupOut(m.reimb),
      payments: m.payments,
      closingForA: Money.toNumber(running),
    })
  }
  return out.reverse()
}
