'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { DEFAULT_MOVEMENTS_LIMIT, type MovementFilters } from '@grana/transactions'
import { createClient } from '@/lib/backend/client'
import { getGlobalMovementsPage } from './queries'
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
