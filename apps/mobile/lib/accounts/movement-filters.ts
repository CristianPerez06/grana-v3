import type { BalanceCurrency } from '@grana/money-logic'
import {
  movementMatchesFilters,
  type FinancialMovement,
  type MovementFiltersState,
  type TransactionWithDetails,
} from '@grana/transactions'

// The filter rules — state, transitions, chips, count, empty state and WHICH
// movement matches — live once in `@grana/transactions`, shared with web and
// with the Actividad tab. What stays here is what belongs to this surface: it
// holds the account's history as `TransactionWithDetails` rows (the running
// balance reads them) and filters that history in memory.
//
// Memory here, database in Actividad: not drift. The detail loads the account's
// whole history (it needs it for the per-row running balance); the feed
// paginates, so filtering a partial page there would answer a different
// question. Both run the same match.

/**
 * Keep the rows whose derived movement passes the filters. `movementById`
 * carries the `FinancialMovement` per row, derived once per load with
 * `toFinancialMovement` — the single kind derivation — which is what the shared
 * match reads (the type axis is the derived `kind`, the search runs on
 * `movementMatchesText`, a reimbursement inherits its expense's category).
 */
export function applyAccountFilters(
  movements: TransactionWithDetails[],
  filters: MovementFiltersState,
  movementById: Map<string, FinancialMovement>,
  accountId: string,
  lens: BalanceCurrency | null,
): TransactionWithDetails[] {
  return movements.filter((tx) => {
    const movement = movementById.get(tx.id)
    return movement != null && movementMatchesFilters(movement, filters, { accountId, lens })
  })
}
