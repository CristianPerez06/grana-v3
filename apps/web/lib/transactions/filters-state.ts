import {
  DEFAULT_MOVEMENTS_LIMIT,
  MAX_MOVEMENTS_LIMIT,
  MOVEMENTS_LIMIT_STEP,
  emptyFilters,
  movesTheQuery,
  type MovementFiltersState,
} from '@grana/transactions'

// The movement-filter RULES (state shape, seed, transitions, chips and count,
// projection, drill, empty state) live once in `@grana/transactions`, shared
// with the native app (spec `transactions`). This is only web's wrapper around
// them: where the state is kept, next to the two things that are NOT filters —
//
//   - `limit`, the page size of the ACCOUNT DETAIL's «Cargar más». It goes back
//     to the first page only when a change moves what the list asks for
//     (`movesTheQuery`), so a change that leaves the query equal never shrinks
//     an expanded list. Actividad does not read it: it scrolls forever with an
//     infinite query keyed by the projected filters (`use-activity-feed.ts`);
//   - `showShared`, «Mostrar/ocultar compartidos»: a persisted view preference.

export type TransactionsView = {
  filters: MovementFiltersState
  limit: number
  showShared: boolean
}

export type TransactionsViewAction =
  /** Replace the filters with `filters` — every filter change goes through here. */
  | { type: 'apply'; filters: MovementFiltersState }
  | { type: 'setShowShared'; value: boolean }
  | { type: 'incrementLimit' }

export function createInitialView(
  options: { filters?: MovementFiltersState; showShared?: boolean } = {},
): TransactionsView {
  return {
    filters: options.filters ?? emptyFilters(),
    limit: DEFAULT_MOVEMENTS_LIMIT,
    showShared: options.showShared ?? true,
  }
}

const clampLimit = (n: number): number =>
  Math.max(DEFAULT_MOVEMENTS_LIMIT, Math.min(n, MAX_MOVEMENTS_LIMIT))

export function transactionsViewReducer(
  state: TransactionsView,
  action: TransactionsViewAction,
): TransactionsView {
  switch (action.type) {
    case 'apply': {
      if (action.filters === state.filters) return state
      const moves = movesTheQuery(state.filters, action.filters, { showShared: state.showShared })
      return {
        ...state,
        filters: action.filters,
        limit: moves ? DEFAULT_MOVEMENTS_LIMIT : state.limit,
      }
    }
    case 'setShowShared':
      if (action.value === state.showShared) return state
      // The visible set changes: pagination restarts.
      return { ...state, showShared: action.value, limit: DEFAULT_MOVEMENTS_LIMIT }
    case 'incrementLimit':
      return { ...state, limit: clampLimit(state.limit + MOVEMENTS_LIMIT_STEP) }
  }
}
