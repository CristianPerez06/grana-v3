'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { getHousehold } from '@grana/shared'
import {
  adaptFiltersForQuery,
  clearSheetFilters,
  pruneActivityParams,
  setCategory,
  setSubcategory,
} from '@grana/transactions'
import { MovementFilters } from '@/lib/transactions/components/movement-filters'
import { createClient } from '@/lib/backend/client'
import {
  getGlobalMovementsPage,
  getMovementFilterOptions,
} from '@/lib/transactions/queries'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { useTransactionsFilters } from '@/lib/transactions/filters-context'
import { useActivityArrival } from '@/lib/transactions/arrival-context'

/**
 * localStorage key for the persisted "show shared movements" preference. Scoped
 * to the global Movimientos module; the account detail view does not read it.
 */
const SHOW_SHARED_KEY = 'grana:tx:showShared'

/**
 * Client container for `<MovementFilters>` on Actividad. Reads the filters from
 * the context, fetches the option catalog (accounts, categories, the
 * subcategories of the category the panel is showing) and hands the panel's
 * results back to the context. The rules themselves are `@grana/transactions`'.
 */
export function MovementFiltersContainer() {
  const { filters, limit, showShared, apply, setShowShared } = useTransactionsFilters()

  // Hydrate the persisted "show shared" preference once on mount. Default is ON
  // (shared shown); only restore when the user previously turned it OFF, so a
  // brand-new user incurs no extra fetch. Reading localStorage in an effect
  // (browser-only) avoids any SSR hydration mismatch.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.localStorage.getItem(SHOW_SHARED_KEY) === 'false') setShowShared(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleShared = () => {
    const next = !showShared
    setShowShared(next)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SHOW_SHARED_KEY, String(next))
    }
  }

  // Which category the OPTIONS catalog is fetched for: the panel's draft while
  // it is open (so a picked category shows its subcategories at once), the
  // applied one otherwise. Each category fetches its own option set. The movement page query is also read here — TanStack dedupes
  // it with the list container by queryKey, so this is a free lookup that lets
  // the toolbar buttons reflect the list's loading state without adding I/O.
  const [optionsCategoryId, setOptionsCategoryId] = useState(filters.categoryId)
  const adapted = useMemo(
    () => adaptFiltersForQuery(filters, { showShared }),
    [filters, showShared],
  )
  const [filterOptionsQ, pageQ, householdQ] = useQueries({
    queries: [
      {
        queryKey: QUERY_KEYS.transactionsFilterOptions(optionsCategoryId),
        queryFn: () =>
          getMovementFilterOptions(createClient(), { categoryId: optionsCategoryId ?? undefined }),
      },
      {
        queryKey: QUERY_KEYS.transactionsPage(limit, adapted),
        queryFn: () =>
          getGlobalMovementsPage(createClient(), { limit, filters: adapted }),
      },
      // Same key as the movement drawer's loader, so it is already cached.
      { queryKey: QUERY_KEYS.householdDetail, queryFn: () => getHousehold(createClient()) },
    ],
  })
  const filterOptions = filterOptionsQ.data
  const listLoading = pageQ.isPending
  const household = householdQ.data ?? null
  const otherMember = household?.members[1] ?? null

  // The ids that arrived in the address were only checked by FORM. Once the
  // catalog for the arriving category is loaded, drop the ones this person does
  // not have — silently, as the spec asks. Once per visit: after that, every id
  // in the state was picked from the catalog by the person herself.
  const arrival = useActivityArrival()
  const arrivalChecked = useRef(false)
  useEffect(() => {
    if (arrivalChecked.current || !filterOptions) return
    if (optionsCategoryId !== (arrival.categoryId ?? null)) return
    arrivalChecked.current = true
    const pruned = pruneActivityParams(arrival, filterOptions)
    let next = filters
    if (arrival.categoryId && !pruned.categoryId) next = setCategory(next, null)
    else if (arrival.subcategoryId && !pruned.subcategoryId) next = setSubcategory(next, null)
    if (arrival.accountId && !pruned.accountId) next = { ...next, accountId: null }
    if (next !== filters) apply(next)
  }, [arrival, filterOptions, optionsCategoryId, filters, apply])

  // Until filter options resolve, render the filters with empty option arrays —
  // the search input still works (it doesn't depend on options) and the sheet
  // selectors fall back to empty selects. The first paint cost is well worth
  // not blocking the search affordance behind a skeleton.
  return (
    <MovementFilters
      filters={filters}
      onApply={apply}
      onClearAll={() => apply(clearSheetFilters(filters))}
      onSetQuery={(query) => apply({ ...filters, query })}
      onDraftCategoryChange={setOptionsCategoryId}
      accounts={filterOptions?.accounts ?? []}
      categories={filterOptions?.categories ?? []}
      subcategories={filterOptions?.subcategories ?? []}
      showAccount={(filterOptions?.accounts.length ?? 0) >= 2}
      // No month selector: the period is the Desde/Hasta pair in the panel,
      // seeded with the current month (spec `transactions`).
      showDateRange
      sharedToggle={{ active: showShared, onToggle: toggleShared }}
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
