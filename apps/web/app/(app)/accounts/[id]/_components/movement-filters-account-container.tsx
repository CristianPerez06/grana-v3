'use client'

import { useState, type ReactNode } from 'react'
import { useQueries } from '@tanstack/react-query'
import { clearSheetFilters } from '@grana/transactions'
import { MovementFilters } from '@/lib/transactions/components/movement-filters'
import {
  getAccountMovementsAscending,
  getMovementFilterOptions,
} from '@/lib/transactions/queries'
import { createClient } from '@/lib/backend/client'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { useTransactionsFilters } from '@/lib/transactions/filters-context'
import { useAccountCurrencyLens } from './use-account-currency-lens'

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
 *   the list container uses, so TanStack dedupes — zero extra fetch).
 */
export function MovementFiltersAccountContainer({ accountId, leading, trailing }: Props) {
  const { filters, apply } = useTransactionsFilters()
  const currencyLens = useAccountCurrencyLens(accountId)
  // The panel's draft category while it is open; the applied one otherwise.
  const [optionsCategoryId, setOptionsCategoryId] = useState(filters.categoryId)

  const [filterOptionsQ, ascendingQ] = useQueries({
    queries: [
      {
        queryKey: QUERY_KEYS.transactionsFilterOptions(optionsCategoryId),
        queryFn: () =>
          getMovementFilterOptions(createClient(), {
            categoryId: optionsCategoryId ?? undefined,
          }),
      },
      {
        queryKey: QUERY_KEYS.accountMovementsAscending(accountId),
        queryFn: () => getAccountMovementsAscending(createClient(), accountId),
      },
    ],
  })
  const filterOptions = filterOptionsQ.data
  const listLoading = ascendingQ.isPending

  return (
    <MovementFilters
      filters={filters}
      onApply={apply}
      onClearAll={() => apply(clearSheetFilters(filters, { currencyIsLens: currencyLens.show }))}
      onSetQuery={(query) => apply({ ...filters, query })}
      onDraftCategoryChange={setOptionsCategoryId}
      accounts={filterOptions?.accounts ?? []}
      categories={filterOptions?.categories ?? []}
      subcategories={filterOptions?.subcategories ?? []}
      showAccount={false}
      showAccountFilter={false}
      currencyIsLens={currencyLens.show}
      showDateRange
      showRecurrencesLink={false}
      leading={leading}
      trailing={trailing}
      disabled={listLoading}
    />
  )
}
