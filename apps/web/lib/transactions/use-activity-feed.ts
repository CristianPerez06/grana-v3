'use client'

import { useEffect, useState } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  adaptFiltersForQuery,
  countMovements,
  DEFAULT_MOVEMENTS_LIMIT,
  isPureCategoryDrill,
  wholeMonth,
  type MovementFilters,
  type MovementFiltersState,
} from '@grana/transactions'
import { createClient } from '@/lib/backend/client'
import { getGlobalMovementsPage, getMonthCategoryLines } from './queries'
import { QUERY_KEYS } from './query-keys'

/**
 * Actividad's list as an infinite query (spec `activity`: «El listado
 * global está paginado»): pages of 50 asked once each, at `offset` = rows
 * already loaded, with no ceiling. Keyed by the projected filters alone, so a
 * change that moves the query starts a new list on its first page, and the
 * `['transactions']` invalidations refetch the loaded pages in order.
 *
 * Both the list and the filters toolbar read it; TanStack dedupes them by key.
 */
export function useActivityFeed(filters: MovementFilters, options: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.transactionsPage(filters),
    queryFn: ({ pageParam }) =>
      getGlobalMovementsPage(createClient(), {
        limit: DEFAULT_MOVEMENTS_LIMIT,
        offset: pageParam,
        filters,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.nextOffset : undefined),
    enabled: options.enabled ?? true,
  })
}

/**
 * The drilled reconciliation list: in the PURE drill state (a category with no
 * other content filter or search, over one whole month) Actividad shows the
 * movements that compose that category's donut weight instead of the feed.
 * Per-currency, like the donut. Enabled only in that state, so the feed and
 * this list are never both asked for.
 *
 * Both the list and the filters toolbar read it; TanStack dedupes them by key.
 */
export function useActivityDrillLines(filters: MovementFiltersState) {
  const drilling = isPureCategoryDrill(filters)
  const month = wholeMonth(filters)
  const currency: 'ARS' | 'USD' = filters.currency === 'USD' ? 'USD' : 'ARS'
  return useQuery({
    queryKey: QUERY_KEYS.categoryLines(
      month ?? '',
      filters.categoryId ?? '',
      currency,
      filters.subcategoryId,
    ),
    queryFn: () =>
      getMonthCategoryLines(
        createClient(),
        month as string,
        filters.categoryId as string,
        currency,
        filters.subcategoryId ?? undefined,
      ),
    enabled: drilling,
  })
}

/** How long the draft has to stay still before it is counted. */
const COUNT_DEBOUNCE_MS = 250

/**
 * «Ver N movimientos» on Actividad (spec `activity`): how many movements the
 * panel's draft leaves, counted by the database with the same projection the
 * list uses. `null` while the draft is settling or the count is on its way, so
 * the button says «Ver movimientos» instead of a stale number. `draft` null
 * (panel closed) asks nothing.
 */
export function useActivityDraftCount(draft: MovementFiltersState | null): number | null {
  const [settled, setSettled] = useState<MovementFilters | null>(null)
  const projected = draft ? adaptFiltersForQuery(draft) : null
  const projectedKey = projected ? JSON.stringify(projected) : null

  useEffect(() => {
    // Nothing to count while the panel is closed; the last answer stays cached.
    if (!projectedKey) return
    const id = setTimeout(() => setSettled(JSON.parse(projectedKey) as MovementFilters), COUNT_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [projectedKey])

  const settledKey = settled ? JSON.stringify(settled) : null
  const countQ = useQuery({
    queryKey: QUERY_KEYS.transactionsCount(settled ?? {}),
    queryFn: () => countMovements(createClient(), settled ?? {}),
    enabled: settled != null,
  })

  if (!projectedKey || settledKey !== projectedKey) return null
  return countQ.isFetching || countQ.data == null ? null : countQ.data
}
