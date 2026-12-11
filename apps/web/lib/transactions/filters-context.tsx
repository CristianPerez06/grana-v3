'use client'

import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react'
import type { MovementFiltersState } from '@grana/transactions'
import {
  createInitialView,
  transactionsViewReducer,
  type TransactionsView,
} from './filters-state'

type FiltersContextValue = TransactionsView & {
  /** Replace the filters (built with the shared transitions of `@grana/transactions`). */
  apply: (filters: MovementFiltersState) => void
  setShowShared: (value: boolean) => void
  loadMore: () => void
}

const FiltersContext = createContext<FiltersContextValue | null>(null)

type Props = {
  children: ReactNode
  /** The state the screen opens with (Actividad seeds it from the address). */
  initialState?: TransactionsView
}

export function FiltersProvider({ children, initialState }: Props) {
  const [view, dispatch] = useReducer(
    transactionsViewReducer,
    initialState,
    (seed) => seed ?? createInitialView(),
  )
  const value = useMemo<FiltersContextValue>(
    () => ({
      ...view,
      apply: (filters) => dispatch({ type: 'apply', filters }),
      setShowShared: (value) => dispatch({ type: 'setShowShared', value }),
      loadMore: () => dispatch({ type: 'incrementLimit' }),
    }),
    [view],
  )
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>
}

/**
 * Consume the movement filters, the page size and the show-shared preference.
 * Throws when used outside the provider so misuse is loud (instead of silently
 * rendering with stale or empty defaults).
 */
export function useTransactionsFilters(): FiltersContextValue {
  const ctx = useContext(FiltersContext)
  if (!ctx) {
    throw new Error('useTransactionsFilters must be used within <FiltersProvider>')
  }
  return ctx
}
