'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { getHousehold } from '@grana/shared'
import {
  adaptFiltersForQuery,
  clearSheetFilters,
  isPureCategoryDrill,
  pruneActivityParams,
  setAccountIds,
  setCategory,
  setSubcategory,
  type MovementFiltersState,
} from '@grana/transactions'
import { MovementFilters } from '@/lib/transactions/components/movement-filters'
import { createClient } from '@/lib/backend/client'
import { getMovementFilterOptions } from '@/lib/transactions/queries'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import {
  useActivityDraftCount,
  useActivityDrillLines,
  useActivityFeed,
} from '@/lib/transactions/use-activity-feed'
import { useTransactionsFilters } from '@/lib/transactions/filters-context'
import { useActivityArrival } from '@/lib/transactions/arrival-context'

/**
 * Client container for `<MovementFilters>` on Actividad. Reads the filters from
 * the context, fetches the option catalog (accounts, categories and every
 * subcategory), counts the panel's draft for «Ver N movimientos» and hands the
 * panel's results back to the context. The rules themselves are `@grana/transactions`'.
 */
export function MovementFiltersContainer() {
  const { filters, apply } = useTransactionsFilters()

  // The list on screen is also read here — the feed, or the drilled category
  // list when the filters are a pure drill. TanStack dedupes both with the list
  // container by queryKey, so this is a free lookup that lets the toolbar
  // reflect the list's loading state without adding I/O.
  const adapted = useMemo(() => adaptFiltersForQuery(filters), [filters])
  const [draft, setDraft] = useState<MovementFiltersState | null>(null)
  const draftCount = useActivityDraftCount(draft)
  const drilling = isPureCategoryDrill(filters)
  const pageQ = useActivityFeed(adapted, { enabled: !drilling })
  const linesQ = useActivityDrillLines(filters)
  const [filterOptionsQ, householdQ] = useQueries({
    queries: [
      {
        queryKey: QUERY_KEYS.transactionsFilterOptions,
        queryFn: () => getMovementFilterOptions(createClient()),
      },
      // Same key as the movement drawer's loader, so it is already cached.
      { queryKey: QUERY_KEYS.householdDetail, queryFn: () => getHousehold(createClient()) },
    ],
  })
  const filterOptions = filterOptionsQ.data
  const listLoading = drilling ? linesQ.isPending : pageQ.isPending
  const household = householdQ.data ?? null
  const otherMember = household?.members[1] ?? null
  const accounts = useMemo(() => filterOptions?.accounts ?? [], [filterOptions])
  const cardIds = useMemo(
    () => accounts.filter((a) => a.type === 'credit').map((a) => a.id),
    [accounts],
  )

  // The ids that arrived in the address were only checked by FORM. Once the
  // catalog for the arriving category is loaded, drop the ones this person does
  // not have — silently, as the spec asks. Once per visit: after that, every id
  // in the state was picked from the catalog by the person herself.
  const arrival = useActivityArrival()
  const arrivalChecked = useRef(false)
  useEffect(() => {
    if (arrivalChecked.current || !filterOptions) return
    arrivalChecked.current = true
    const pruned = pruneActivityParams(arrival, filterOptions)
    let next = filters
    if (arrival.categoryId && !pruned.categoryId) next = setCategory(next, null)
    else if (arrival.subcategoryId && !pruned.subcategoryId) next = setSubcategory(next, null)
    if (arrival.accountId && !pruned.accountId) next = setAccountIds(next, [])
    if (next !== filters) apply(next)
  }, [arrival, filterOptions, filters, apply])

  // Until filter options resolve, render the filters with empty option arrays —
  // the search input still works (it doesn't depend on options) and the sheet
  // selectors fall back to empty selects. The first paint cost is well worth
  // not blocking the search affordance behind a skeleton.
  return (
    <MovementFilters
      filters={filters}
      // The search is always in view on Actividad (spec `activity`).
      searchMode="inline"
      onApply={apply}
      onClearAll={() => apply(clearSheetFilters(filters))}
      onSetQuery={(query) => apply({ ...filters, query })}
      accounts={accounts}
      categories={filterOptions?.categories ?? []}
      subcategories={filterOptions?.subcategories ?? []}
      // «Pagado con» only means something with two or more accounts.
      showAccountFilter={accounts.length >= 2}
      // No month selector: the period is the Desde/Hasta pair in the panel,
      // empty by default — the whole history (spec `activity`).
      showDateRange
      showRecurrence
      quickChips={{ cardIds, hasHousehold: household != null }}
      onDraftChange={setDraft}
      draftCount={draftCount}
      sharedFilter={{
        // Offered in the sheet only with a household; the chips of a filter
        // that arrived in the address still render (and clear) meanwhile.
        available: household != null,
        otherName: otherMember?.fullName || null,
      }}
      disabled={listLoading}
    />
  )
}
