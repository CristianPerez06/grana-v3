import type { MovementViewInput } from '@grana/money-logic'
import type { ReimbursementTarget, TransactionWithDetails } from './types'

// The display-VM layer over a transaction row: the `FinancialMovement`
// discriminated union that a movement row renders, the pure bridge to
// `resolveMovementView` of `@grana/money-logic`, and the DB→movement mappers of
// the global feed (`toFinancialMovement`, `toInitialBalanceMovement`). Shared so
// both web (the `/activity` feed, the account detail) and mobile (the card
// statement movements pane, the Movimientos tab) render the same shape. The
// card-specific mapper lives in `@grana/cards`.

export type MovementReviewFlag = 'missing_category'

type BaseMovement = {
  id: string
  date: string
  created_at: string
  amount: number
  currency_code: 'ARS' | 'USD'
  description: string | null
  account_id: string | null
  account_name: string | null
  /** Owning institution name (bank/credit) — the row headline, name goes secondary. */
  account_institution_name: string | null
  /** Category id/name/emoji/color for filtering, the row icon and subtitle (null when not categorized). */
  category_id: string | null
  category_name: string | null
  category_icon: string | null
  category_color: string | null
  /** Translation handles: system categories (is_system) render `categories.{canonical_name}` instead of the raw name. */
  category_canonical_name: string | null
  category_is_system: boolean
  /** Subcategory id/name for the row subtitle (null when not assigned or not applicable). */
  subcategory_id: string | null
  subcategory_name: string | null
  subcategory_canonical_name: string | null
  subcategory_is_system: boolean
  detail_href: string | null
  review_flags: MovementReviewFlag[]
  /** Part of a shared household expense — drives the "Compartido" row marker. */
  isShared: boolean
  /** Confirmed an occurrence of a recurring rule — drives the ↻ row marker. */
  isRecurring: boolean
  /** Who loaded the movement (its owner). Set by the feed mappers; absent on synthetic rows. */
  payerUserId?: string | null
  /**
   * The caller's own part of a shared movement, when the read knows it (the
   * Activity feed). Null/absent when not shared or not read.
   */
  ownShare?: number | null
  /**
   * Type of the movement's own account, when the read knows it: `credit` puts
   * the card badge on the row's icon (spec `activity`). Absent on synthetic rows.
   */
  account_type?: 'cash' | 'bank' | 'credit' | null
  /** Card rows: whether the statement it belongs to was paid. Null off-card. */
  card_status?: 'pending' | 'paid' | null
}

export type IncomeMovement = BaseMovement & {
  kind: 'income'
  title: string
  sign: '+'
}

export type ExpenseMovement = BaseMovement & {
  kind: 'expense'
  title: string
  sign: '-'
}

export type CardPaymentMovement = BaseMovement & {
  kind: 'card_payment'
  title: 'Pago de resumen'
  sign: '-'
  period_id: string
}

export type TransferMovement = BaseMovement & {
  kind: 'transfer'
  title: 'Transferencia'
  sign: null
  destination_account_id: string | null
  destination_account_name: string | null
  destination_account_institution_name: string | null
}

export type AdjustmentMovement = BaseMovement & {
  kind: 'adjustment'
  // 'Ajuste' for real adjustments; settlement legs reuse this structure kind
  // with their own label ("Saldar deuda" / "Pago recibido").
  title: string
  sign: '+' | '-'
}

export type ExchangeMovement = BaseMovement & {
  kind: 'exchange'
  title: 'Cambio'
  // The primary (source) leg is an outflow → negative. The received leg is
  // shown separately as positive.
  sign: '-'
  // `amount` / `currency_code` (from BaseMovement) are the SOURCE leg.
  destination_amount: number
  destination_currency: 'ARS' | 'USD'
  destination_account_id: string | null
  destination_account_name: string | null
  destination_account_institution_name: string | null
}

export type CardInstallmentMovement = BaseMovement & {
  kind: 'installment_purchase'
  title: string
  sign: '-'
  installments_total: number | null
}

export type ReimbursementState = 'pending' | 'received' | 'cancelled'

export type ReimbursementMovement = BaseMovement & {
  kind: 'reimbursement'
  title: string
  // Always an inflow (it gives money back / reduces the card statement).
  sign: '+'
  target: ReimbursementTarget
  state: ReimbursementState
  // The origin expense this reimbursement is linked to.
  linked_transaction_id: string | null
}

export type FinancialMovement =
  | IncomeMovement
  | ExpenseMovement
  | CardPaymentMovement
  | TransferMovement
  | AdjustmentMovement
  | CardInstallmentMovement
  | ExchangeMovement
  | ReimbursementMovement

/**
 * Build the pure `resolveMovementView` input from a (already mapped)
 * FinancialMovement. The neutral movement carries both ends; the resolver
 * projects it onto a perspective. Keeps the perspective logic in money-logic.
 */
export const toMovementViewInput = (m: FinancialMovement): MovementViewInput => ({
  kind: m.kind,
  accountId: m.account_id,
  accountName: m.account_name,
  destinationAccountId:
    m.kind === 'transfer' || m.kind === 'exchange' ? m.destination_account_id : null,
  destinationAccountName:
    m.kind === 'transfer' || m.kind === 'exchange' ? m.destination_account_name : null,
  amount: m.amount,
  currencyCode: m.currency_code,
  destinationAmount: m.kind === 'exchange' ? m.destination_amount : null,
  destinationCurrency: m.kind === 'exchange' ? m.destination_currency : null,
  baseSign: m.sign,
})

// ── DB → FinancialMovement mappers (global feed) ──────────────────────────────
// Map a `TransactionWithDetails` DB row to the `FinancialMovement` union a row
// renders. Used by the global feed (`getGlobalMovementsPage`) and the account
// detail. Pure — no I/O. The `detail_href` points at the web route; consumers
// that lack that route (mobile) ignore it (non-navigable rows).

const detailHref = (tx: TransactionWithDetails) => `/activity/${tx.id}`

/**
 * Synthetic-id prefix for the per-currency "saldo inicial" rows the account
 * detail injects at display time. These are NOT `transactions` rows — never
 * send their ids to the server (they would fail the uuid cast).
 */
export const INITIAL_BALANCE_ID_PREFIX = 'initial-balance:'

export const isInitialBalanceMovement = (m: FinancialMovement): boolean =>
  m.id.startsWith(INITIAL_BALANCE_ID_PREFIX)

/**
 * Build the synthetic "Saldo inicial" row for one account currency. Shaped as
 * an adjustment so it flows through the shared list (grouping, filters, tone)
 * without a new kind; `detail_href: null` keeps it non-navigable. Only the
 * account detail synthesizes these — the global movements list never sees them.
 */
export const toInitialBalanceMovement = (args: {
  accountId: string
  accountName: string
  currencyCode: 'ARS' | 'USD'
  initialBalance: number
  /** `account_currencies.initial_balance_date` — the account/currency creation day. */
  date: string
  /** `account_currencies.created_at` — sorts the row before same-day transactions. */
  createdAt: string
  /** Localized "Saldo inicial" label (the row's primary line). */
  label: string
}): AdjustmentMovement => ({
  id: `${INITIAL_BALANCE_ID_PREFIX}${args.currencyCode}`,
  date: args.date,
  created_at: args.createdAt,
  amount: Math.abs(args.initialBalance),
  currency_code: args.currencyCode,
  description: args.label,
  account_id: args.accountId,
  account_name: args.accountName,
  account_institution_name: null,
  category_id: null,
  category_name: null,
  category_icon: null,
  category_color: null,
  category_canonical_name: null,
  category_is_system: false,
  subcategory_id: null,
  subcategory_name: null,
  subcategory_canonical_name: null,
  subcategory_is_system: false,
  detail_href: null,
  review_flags: [],
  isShared: false,
  isRecurring: false,
  kind: 'adjustment',
  title: args.label,
  sign: args.initialBalance < 0 ? '-' : '+',
})

const getReviewFlags = (tx: TransactionWithDetails): MovementReviewFlag[] => {
  const flags: MovementReviewFlag[] = []

  const isCardPayment = (tx.period_payments?.length ?? 0) > 0

  if ((tx.type === 'income' || tx.type === 'expense') && !tx.category && !isCardPayment) {
    flags.push('missing_category')
  }

  // No fx flag: a USD card consumo without cotización is the NORMAL state —
  // the conversion happens at statement payment (payment-day rate).

  return flags
}

/**
 * Whether a row confirmed an occurrence of a recurring rule, from whichever read
 * brought it: the RPC's `is_recurring`, or the occurrence embedded by
 * `TRANSACTION_SELECT` (null, one object or an array). Absent reads as false.
 */
export const isRecurringRow = (
  tx: Pick<TransactionWithDetails, 'is_recurring' | 'recurrence_instance'>,
): boolean => {
  if (tx.is_recurring != null) return tx.is_recurring
  const embedded = tx.recurrence_instance
  if (Array.isArray(embedded)) return embedded.length > 0
  return embedded != null
}

export const toFinancialMovement = (tx: TransactionWithDetails): FinancialMovement => {
  const base = {
    id: tx.id,
    date: tx.date,
    created_at: tx.created_at,
    amount: Math.abs(tx.amount),
    currency_code: tx.currency_code,
    description: tx.description,
    account_id: tx.account_id,
    account_name: tx.source_account?.name ?? null,
    account_institution_name: tx.source_account?.institution?.name ?? null,
    category_id: tx.category_id ?? null,
    category_name: tx.category?.name ?? null,
    category_icon: tx.category?.icon ?? null,
    category_color: tx.category?.color ?? null,
    category_canonical_name: tx.category?.canonical_name ?? null,
    category_is_system: tx.category != null && tx.category.user_id === null,
    subcategory_id: tx.subcategory_id ?? null,
    subcategory_name: tx.subcategory?.name ?? null,
    subcategory_canonical_name: tx.subcategory?.canonical_name ?? null,
    subcategory_is_system: tx.subcategory != null && tx.subcategory.user_id === null,
    detail_href: detailHref(tx),
    review_flags: getReviewFlags(tx),
    isShared: tx.is_shared ?? false,
    isRecurring: isRecurringRow(tx),
    payerUserId: tx.user_id ?? null,
    ownShare: tx.own_share == null ? null : Math.abs(tx.own_share),
    account_type: tx.source_account?.type ?? null,
    card_status: tx.status ?? null,
  }

  if (tx.is_parent) {
    return {
      ...base,
      kind: 'installment_purchase',
      title: tx.description ?? tx.category?.name ?? 'Compra en cuotas',
      sign: '-',
      installments_total: tx.installments_total,
    }
  }

  const payment = tx.period_payments?.[0]
  if (payment) {
    return {
      ...base,
      kind: 'card_payment',
      title: 'Pago de resumen',
      sign: '-',
      period_id: payment.period_id,
    }
  }

  if (tx.type === 'reimbursement') {
    // Category AND subcategory are DERIVED from the linked expense (the
    // reimbursement stores none of its own), so the row reads like its expense.
    const linkedCat = tx.linked_expense?.category ?? null
    const linkedSub = tx.linked_expense?.subcategory ?? null
    // Inherit the origin expense's description so the reimbursement reads the
    // same as its expense in the list (the row's primary line uses `description`).
    const inheritedDesc = tx.linked_expense?.description ?? tx.description
    const state: ReimbursementState = tx.cancelled_at
      ? 'cancelled'
      : tx.received_at
        ? 'received'
        : 'pending'
    return {
      ...base,
      description: inheritedDesc,
      category_id: linkedCat?.id ?? null,
      category_name: linkedCat?.name ?? null,
      category_icon: linkedCat?.icon ?? null,
      category_color: linkedCat?.color ?? null,
      category_canonical_name: linkedCat?.canonical_name ?? null,
      category_is_system: linkedCat != null && linkedCat.user_id === null,
      subcategory_id: linkedSub?.id ?? null,
      subcategory_name: linkedSub?.name ?? null,
      subcategory_canonical_name: linkedSub?.canonical_name ?? null,
      subcategory_is_system: linkedSub != null && linkedSub.user_id === null,
      kind: 'reimbursement',
      title: inheritedDesc ?? 'Reintegro',
      sign: '+',
      target: tx.reimbursement_target ?? 'account',
      state,
      linked_transaction_id: tx.linked_transaction_id,
    }
  }

  if (tx.type === 'income') {
    return {
      ...base,
      kind: 'income',
      title: tx.category?.name ?? 'Ingreso',
      sign: '+',
    }
  }

  if (tx.type === 'expense') {
    return {
      ...base,
      kind: 'expense',
      title: tx.category?.name ?? 'Gasto',
      sign: '-',
    }
  }

  if (tx.type === 'transfer') {
    return {
      ...base,
      kind: 'transfer',
      title: 'Transferencia',
      sign: null,
      destination_account_id: tx.transfer_destination_account_id,
      destination_account_name: tx.destination_account?.name ?? null,
      destination_account_institution_name: tx.destination_account?.institution?.name ?? null,
    }
  }

  if (tx.type === 'exchange') {
    return {
      ...base,
      kind: 'exchange',
      title: 'Cambio',
      sign: '-',
      destination_amount: tx.destination_amount ?? 0,
      destination_currency: tx.destination_currency ?? 'USD',
      destination_account_id: tx.transfer_destination_account_id,
      destination_account_name: tx.destination_account?.name ?? null,
      destination_account_institution_name: tx.destination_account?.institution?.name ?? null,
    }
  }

  if (tx.type === 'settlement') {
    // A debt settlement leg. Renders as a structure movement (like adjustment)
    // but with its own label and a direction-driven sign.
    const isIn = tx.settlement_direction === 'in'
    return {
      ...base,
      kind: 'adjustment',
      title: isIn ? 'Cobro de deuda compartida' : 'Pago de deuda compartida',
      sign: isIn ? '+' : '-',
    }
  }

  return {
    ...base,
    kind: 'adjustment',
    title: 'Ajuste',
    sign: tx.amount >= 0 ? '+' : '-',
  }
}

/**
 * What a shared row says about who paid and what part is yours (spec `shared`:
 * the list is a log of expenses, not a debt statement). The amount on the row is
 * always the TOTAL; this only adds the two secondary facts:
 *   - `payer`: 'me' («Pagaste») or 'other' («Pagó {nombre}»), from the owner;
 *   - `ownShare`: «Tu parte», only when there was a real split (≠ total).
 * Null for a non-shared row, which shows neither.
 */
export type SharedRowInfo = {
  payer: 'me' | 'other'
  /** Shown as «Tu parte: …»; null when it equals the total (it would repeat it). */
  ownShare: number | null
}

export function sharedRowInfo(
  movement: Pick<FinancialMovement, 'isShared' | 'payerUserId' | 'ownShare' | 'amount'>,
  currentUserId: string | null,
): SharedRowInfo | null {
  if (!movement.isShared) return null
  // Without a known caller (no household) RLS only exposes the caller's own
  // rows, so a shared row she can see is one she loaded.
  const payer =
    currentUserId == null || movement.payerUserId == null || movement.payerUserId === currentUserId
      ? 'me'
      : 'other'
  const own = movement.ownShare
  const ownShare = own == null || Math.abs(own - movement.amount) < 0.005 ? null : own
  return { payer, ownShare }
}
