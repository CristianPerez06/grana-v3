'use client'

import { QuickAddFab } from '@/lib/transactions/components/quick-add-fab'
import { MovementFiltersContainer } from './movement-filters-container'
import { MovementListContainer } from './movement-list-container'
import { PendingReimbursementsBlockContainer } from './pending-reimbursements-block-container'
import { RecurrenceSuggestionBannerContainer } from './recurrence-suggestion-banner-container'

/**
 * Visual content of /activity. The route shell (header + drawer loader +
 * outer flex wrapper) lives in `transactions/layout.tsx`. This component stacks
 * the sections in a single column:
 *
 *   ┌──────────────────────────────┐
 *   │  recurrence suggestion       │
 *   │  pending reimbursements      │
 *   │  ledger (month nav, toolbar, │
 *   │          chips + list)       │
 *   └──────────────────────────────┘
 *
 * The recurrence suggestion and the pending reimbursements are notices stacked
 * full-width above the list, so every aviso reads top-to-bottom. The review
 * alert is NOT here: on Actividad it is a header button (`TransactionsHeader`),
 * so it never leaves a gap that collapses under the list. The «¿En qué se fue?»
 * breakdown no longer lives here: it moved to the dashboard (change
 * `movements-become-activity`), and the month control moved into the list's
 * toolbar. No queries/totals here — only layout.
 */
export function TransactionsContent() {
  return (
    <>
      <section className="flex min-w-0 flex-col gap-4">
        <RecurrenceSuggestionBannerContainer />
        <PendingReimbursementsBlockContainer />
        <section className="flex flex-col gap-3">
          <MovementFiltersContainer />
          <MovementListContainer />
        </section>
      </section>
      <QuickAddFab />
    </>
  )
}
