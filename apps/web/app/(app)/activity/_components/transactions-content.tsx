'use client'

import { QuickAddFab } from '@/lib/transactions/components/quick-add-fab'
import { MovementFiltersContainer } from './movement-filters-container'
import { MovementListContainer } from './movement-list-container'

/**
 * Visual content of /activity. The route shell (header + drawer loader +
 * outer flex wrapper) lives in `transactions/layout.tsx`. This component holds
 * the filters bar and the list, and nothing above them.
 *
 * What waits for an answer — vencimientos, pending reimbursements, the
 * recurrence suggestion — is NOT here: it is announced by the «Por revisar»
 * header button (`TransactionsHeader`) and lives on its own screen. As blocks
 * above the list they arrived late and pushed the list down. The «¿En qué se fue?»
 * breakdown no longer lives here: it moved to the dashboard (change
 * `movements-become-activity`), and the month control moved into the list's
 * toolbar. No queries/totals here — only layout.
 */
export function TransactionsContent() {
  return (
    <>
      <section className="flex min-w-0 flex-col gap-4">
        <section className="flex flex-col gap-3">
          <MovementFiltersContainer />
          <MovementListContainer />
        </section>
      </section>
      <QuickAddFab />
    </>
  )
}
