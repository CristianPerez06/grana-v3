'use client'

import { useMemo } from 'react'
import { activityQuery, seedFilters, type ActivityParams } from '@grana/transactions'
import { FiltersProvider } from '@/lib/transactions/filters-context'
import { createInitialView } from '@/lib/transactions/filters-state'
import { ArrivalProvider } from '@/lib/transactions/arrival-context'
import { TransactionsContent } from './transactions-content'

/**
 * Top-level client shell for /activity. The TanStack QueryClient is mounted
 * at the (app) layout level (`AppQueryProvider`), so this shell only adds the
 * route-specific filters context on top of it.
 *
 * `arrival` is the filters the address brought. They seed the filter state
 * once — without a month in it there are no dates, and the list reads the whole
 * history; the provider is keyed by them, so navigating to `/activity` with
 * different filters — or with none, from the tab — mounts a fresh state instead
 * of keeping the previous visit's (same route, so React would otherwise reuse it).
 *
 * It no longer materializes due occurrences. That moved to the app layout
 * (`RecurrenceMaterializationProvider`): tying it to this route meant a user who
 * opened the app on the dashboard and stayed there never materialized anything.
 */
export function TransactionsShell({ arrival = {} }: { arrival?: ActivityParams }) {
  const key = activityQuery(arrival)
  const initialState = useMemo(
    () => createInitialView({ filters: seedFilters(arrival) }),
    [arrival],
  )
  return (
    <ArrivalProvider value={arrival}>
      <FiltersProvider key={key} initialState={initialState}>
        <TransactionsContent />
      </FiltersProvider>
    </ArrivalProvider>
  )
}
