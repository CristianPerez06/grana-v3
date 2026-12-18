'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  clearSheetFilters,
  movementMatchesFilters,
  type MovementFiltersState,
} from '@grana/transactions'
import { MovementFilters } from '@/lib/transactions/components/movement-filters'
import { getMovementFilterOptions } from '@/lib/transactions/queries'
import { createClient } from '@/lib/backend/client'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { useTransactionsFilters } from '@/lib/transactions/filters-context'
import { useAccountCurrencyLens } from './use-account-currency-lens'
import { useAccountDisplayMovements } from './use-account-display-movements'

type Props = {
  accountId: string
  /** Title + ARS | USD lens, drawn on the toolbar row (left). */
  leading?: ReactNode
  /** «+ Agregar», drawn after the icons. */
  trailing?: ReactNode
}

/**
 * /accounts/[id] variant of the MovementFilters container. Same panel and rules
 * as Actividad (`@grana/transactions`), but:
 * - hides the account filter (`showAccountFilter={false}` — already scoped),
 * - in a two-currency account the currency is the ARS | USD lens, not a filter
 *   (`currencyIsLens`): no chip, no count, and «Limpiar todo» keeps it,
 * - reads the list's loading state from the ascending-history query (same key
 *   the list container uses, so TanStack dedupes — zero extra fetch),
 * - counts the panel's draft in memory over that same history: the whole
 *   history is already loaded for the running balance.
 */
export function MovementFiltersAccountContainer({ accountId, leading, trailing }: Props) {
  const { filters, apply } = useTransactionsFilters()
  const currencyLens = useAccountCurrencyLens(accountId)
  const filterOptionsQ = useQuery({
    queryKey: QUERY_KEYS.transactionsFilterOptions,
    queryFn: () => getMovementFilterOptions(createClient()),
  })
  const { ascendingQ, allDisplayMovements } = useAccountDisplayMovements(accountId)
  const filterOptions = filterOptionsQ.data
  const listLoading = ascendingQ.isPending

  // «Ver N movimientos»: the same match the list runs, over the draft.
  const [draft, setDraft] = useState<MovementFiltersState | null>(null)
  const draftCount = useMemo(() => {
    if (!draft || !ascendingQ.data) return null
    const ctx = { accountId, lens: currencyLens.lens }
    return allDisplayMovements.filter((m) => movementMatchesFilters(m, draft, ctx)).length
  }, [draft, ascendingQ.data, allDisplayMovements, accountId, currencyLens.lens])

  return (
    <MovementFilters
      filters={filters}
      onApply={apply}
      onClearAll={() => apply(clearSheetFilters(filters, { currencyIsLens: currencyLens.show }))}
      onSetQuery={(query) => apply({ ...filters, query })}
      accounts={filterOptions?.accounts ?? []}
      categories={filterOptions?.categories ?? []}
      subcategories={filterOptions?.subcategories ?? []}
      showAccountFilter={false}
      currencyIsLens={currencyLens.show}
      showDateRange
      onDraftChange={setDraft}
      draftCount={draftCount}
      leading={leading}
      trailing={trailing}
      disabled={listLoading}
    />
  )
}
