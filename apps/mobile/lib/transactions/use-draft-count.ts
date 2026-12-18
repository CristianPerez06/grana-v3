import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adaptFiltersForQuery, type MovementFilters, type MovementFiltersState } from '@grana/transactions'
import { countMovements } from './queries'

/** How long the draft has to stay still before it is counted. Same as web. */
const COUNT_DEBOUNCE_MS = 250

/**
 * «Ver N movimientos» on Actividad (spec `activity`): how many movements the
 * filter sheet's draft leaves, counted by the database with the same projection
 * the feed uses. `null` while the draft is settling or the count is on its way,
 * so the button says «Ver movimientos» instead of a stale number. `draft` null
 * (sheet closed) asks nothing. Mirror of web's `useActivityDraftCount`.
 */
export function useActivityDraftCount(draft: MovementFiltersState | null): number | null {
  const [settled, setSettled] = useState<MovementFilters | null>(null)
  const projectedKey = draft ? JSON.stringify(adaptFiltersForQuery(draft)) : null

  useEffect(() => {
    // Nothing to count while the panel is closed; the last answer stays cached.
    if (!projectedKey) return
    const id = setTimeout(() => setSettled(JSON.parse(projectedKey) as MovementFilters), COUNT_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [projectedKey])

  const settledKey = settled ? JSON.stringify(settled) : null
  const countQuery = useQuery({
    queryKey: ['transactions', 'count', settled ?? {}] as const,
    queryFn: () => countMovements(settled ?? {}),
    enabled: settled != null,
  })

  if (!projectedKey || settledKey !== projectedKey) return null
  return countQuery.isFetching || countQuery.data == null ? null : countQuery.data
}
