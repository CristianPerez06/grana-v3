import type { FinancialMovement } from '@grana/transactions'
import type { CardPeriodDetail } from './detail-queries'

type CardTx = CardPeriodDetail['transactions'][number]

/**
 * Map a card-period transaction (the shape returned by `getCardPeriods` /
 * `getCardPeriodDetail`) to a `FinancialMovement`, so the statement movements
 * pane can reuse the exact `MovementRow`/`MovementList` from transactions.
 *
 * Card-period rows are children (never parents): regular consumptions and
 * installment children are shown as `expense`; received statement
 * reimbursements as `reimbursement`. The installment position («2/6») is NOT
 * carried on the movement (the type has no slot for it) — the caller builds an
 * id→position map via `installmentPosition` and passes it to `MovementList`.
 */
export const cardPeriodTransactionToMovement = (tx: CardTx): FinancialMovement => {
  const base = {
    id: tx.id,
    date: tx.date,
    created_at: tx.date,
    amount: Math.abs(Number(tx.amount)),
    currency_code: (tx.currency_code === 'USD' ? 'USD' : 'ARS') as 'ARS' | 'USD',
    description: tx.description,
    account_id: null,
    account_name: null,
    account_institution_name: null,
    category_id: tx.category_id ?? null,
    category_name: tx.category?.name ?? null,
    category_icon: tx.category?.icon ?? null,
    category_color: tx.category?.color ?? null,
    category_canonical_name: tx.category?.canonical_name ?? null,
    category_is_system: tx.category != null && tx.category.user_id === null,
    subcategory_id: null,
    subcategory_name: tx.subcategory?.name ?? null,
    subcategory_canonical_name: tx.subcategory?.canonical_name ?? null,
    subcategory_is_system: tx.subcategory != null && tx.subcategory.user_id === null,
    detail_href: `/activity/${tx.id}`,
    review_flags: [] as never[],
    // The card-statement pane does not surface the shared marker (the global
    // movements list does); the card-period query doesn't carry is_shared.
    isShared: false,
    // Same for the ↻ mark: the card-period query doesn't carry it.
    isRecurring: false,
  }

  if (tx.type === 'reimbursement') {
    return {
      ...base,
      kind: 'reimbursement',
      title: tx.description ?? 'Reintegro',
      sign: '+',
      target: 'statement',
      state: tx.received_at ? 'received' : tx.cancelled_at ? 'cancelled' : 'pending',
      linked_transaction_id: null,
    }
  }

  return {
    ...base,
    kind: 'expense',
    title: tx.description ?? tx.category?.name ?? 'Consumo',
    sign: '-',
  }
}

/** Position of an installment child (2 of 6) for the row's «2/6», or null. */
export const installmentPosition = (tx: CardTx): { n: number; total: number } | null =>
  tx.installments_total && tx.installments_total > 1 && tx.installment_n
    ? { n: tx.installment_n, total: tx.installments_total }
    : null
