import type { ExpenseReimbursementVM } from './queries'

export type ExpenseReimbursementStatus = 'received' | 'pending' | 'cancelled'

/**
 * What the «Estado» row of an expense's detail says about its reimbursements,
 * on web and native. Money that came back wins; then one still expected; and
 * with only cancelled ones left, the expense says it was cancelled. Asking only
 * «was anything received?» used to show a cancelled reimbursement as
 * «Reintegro esperado», as if it were still coming.
 *
 * Call it with at least one reimbursement: an expense without any has no such
 * row.
 */
export const expenseReimbursementStatus = (
  reimbursements: Pick<ExpenseReimbursementVM, 'state'>[],
): ExpenseReimbursementStatus => {
  if (reimbursements.some((r) => r.state === 'received')) return 'received'
  if (reimbursements.some((r) => r.state === 'pending')) return 'pending'
  return 'cancelled'
}
