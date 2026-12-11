'use client'

import { QuickAddFab } from '@/lib/transactions/components/quick-add-fab'
import { MovementFiltersContainer } from './movement-filters-container'
import { MovementListContainer } from './movement-list-container'
import { ReviewPendingAlert } from '@/lib/recurrences/components/review-pending-alert'
import { PendingReimbursementsBlockContainer } from './pending-reimbursements-block-container'
import { RecurrenceSuggestionBannerContainer } from './recurrence-suggestion-banner-container'

/**
 * Visual content of /activity. The route shell (header + drawer loader +
 * outer flex wrapper) lives in `transactions/layout.tsx`. This component stacks
 * the sections in a single column:
 *
 *   ┌──────────────────────────────┐
 *   │  recurrence suggestion       │
 *   │  pending recurrences         │
 *   │  pending reimbursements      │
 *   │  ledger (month nav, toolbar, │
 *   │          chips + list)       │
 *   └──────────────────────────────┘
 *
 * The recurrence suggestion, the pending-recurrences hub AND the pending
 * reimbursements are collapsible "por confirmar" notices stacked full-width
 * above the list, so every aviso reads top-to-bottom. The «¿En qué se fue?»
 * breakdown no longer lives here: it moved to the dashboard (change
 * `movements-become-activity`), and the month control moved into the list's
 * toolbar. No queries/totals here — only layout.
 */
export function TransactionsContent() {
  return (
    <>
      <section className="flex min-w-0 flex-col gap-4">
        <RecurrenceSuggestionBannerContainer />
        <ReviewPendingAlert origin="transactions" />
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
