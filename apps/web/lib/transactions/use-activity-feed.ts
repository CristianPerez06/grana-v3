'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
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
 * Actividad's list as an infinite query (spec `transactions`: «El listado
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
