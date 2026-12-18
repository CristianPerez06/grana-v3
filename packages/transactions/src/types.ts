export type TransactionType =
  | 'income'
  | 'expense'
  | 'transfer'
  | 'adjustment'
  | 'exchange'
  | 'reimbursement'
  | 'settlement'

export type ReimbursementTarget = 'account' | 'statement'

export type Transaction = {
  id: string
  user_id: string
  account_id: string | null
  category_id: string | null
  subcategory_id: string | null
  transfer_destination_account_id: string | null
  type: TransactionType
  amount: number
  currency_code: 'ARS' | 'USD'
  // Exchange (currency conversion) destination leg. Only set for type='exchange'.
  destination_amount: number | null
  destination_currency: 'ARS' | 'USD' | null
  date: string
  description: string | null
  created_at: string
  // Credit card fields
  status: 'pending' | 'paid' | null
  due_date: string | null
  is_parent: boolean
  parent_id: string | null
  installment_n: number | null
  installments_total: number | null
  card_period_id: string | null
  fx_rate_to_ars: number | null
  // Reimbursement (reintegro / cashback) fields. Only set for type='reimbursement'.
  linked_transaction_id: string | null
  reimbursement_target: ReimbursementTarget | null
  estimated_amount: number | null
  received_at: string | null
  cancelled_at: string | null
  // Debt-settlement leg direction. Only set for type='settlement'.
  settlement_direction: 'out' | 'in' | null
  // Shared module (Compartido): a shared expense impacts the owner's balance and
  // carries per-member splits; the household it belongs to.
  is_shared: boolean
  household_id: string | null
}

export type TransactionCategory = {
  id: string
  name: string
  canonical_name: string
  color: string | null
  icon: string | null
  /** NULL = system category (translatable via `categories.{canonical_name}`). */
  user_id: string | null
  /**
   * Only present on reads that select it (`TRANSACTION_SELECT`); `undefined`
   * elsewhere. Test it as `is_active === false` — an omitted column must never
   * read as archived, or a read that forgot it would strip live categories.
   */
  is_active?: boolean
  /** Only present on reads that select it (`TRANSACTION_SELECT`). */
  type?: 'income' | 'expense' | 'both'
}

export type TransactionSubcategory = {
  id: string
  name: string
  canonical_name: string
  category_id: string
  /** NULL = system subcategory (translatable via `subcategories.{canonical_name}`). */
  user_id: string | null
  /** See `TransactionCategory.is_active`. */
  is_active?: boolean
}

export type TransactionAccount = {
  id: string
  name: string
  type: 'cash' | 'bank' | 'credit'
  institution?: { name: string | null } | null
}

export type TransactionWithDetails = Transaction & {
  category: TransactionCategory | null
  subcategory: TransactionSubcategory | null
  destination_account: TransactionAccount | null
  source_account: TransactionAccount | null
  period_payments: Array<{
    id: string
    period_id: string
    period?: {
      id: string
      start_date: string
      end_date: string
      due_date: string
      account: TransactionAccount | null
    } | null
  }> | null
  // Only on rows of the `get_movements_page` RPC (migration 0004): the caller's
  // own part of a shared movement (sum of her splits; over the children for an
  // installment purchase). Null when not shared; undefined on other reads.
  own_share?: number | null
  // Whether the row confirmed an occurrence of a recurring rule (the ↻ mark).
  // Only on rows of the `get_movements_page` RPC (migration 0006).
  is_recurring?: boolean
  // The same fact on `TRANSACTION_SELECT` reads: the occurrence this row
  // confirmed, embedded through its FK. The unique index on
  // `confirmed_transaction_id` is partial, so the Data API may hand it back as
  // an array; `isRecurringRow` reads every shape.
  recurrence_instance?: { id: string } | Array<{ id: string }> | null
  // For a reimbursement: the linked origin expense, used to derive its category
  // and subcategory and to show what the reimbursement is for.
  linked_expense?: {
    id: string
    description: string | null
    amount: number
    currency_code: 'ARS' | 'USD'
    date: string
    category: TransactionCategory | null
    subcategory: TransactionSubcategory | null
  } | null
}

// ── getPendingReimbursements view model ────────────────────────────────────────
// Pending reimbursements (expected, not yet received nor cancelled), surfaced in
// the "A confirmar" block. Optionally scoped to one account (its account detail).

export type PendingReimbursementVM = {
  id: string
  target: 'account' | 'statement'
  estimatedAmount: number
  currencyCode: 'ARS' | 'USD'
  accountId: string | null
  accountName: string | null
  cardPeriodId: string | null
  categoryName: string | null
  /** Translation handles: system categories render `categories.{canonical_name}`. */
  categoryCanonicalName: string | null
  categoryIsSystem: boolean
  categoryIcon: string | null
  categoryColor: string | null
  expenseDescription: string | null
  /** Date of the linked consumption — the default date when confirming. */
  expenseDate: string | null
}
