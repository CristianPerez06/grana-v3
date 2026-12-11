import { legInCurrency, resolveMovementView, type BalanceCurrency } from '@grana/money-logic'
import {
  movementMatchesText,
  resolveMonthRange,
  SUBCATEGORY_NONE_MARKER,
  wholeMonthOf,
  type MovementCurrencyFilter,
  type MovementFilters,
  type MovementTypeFilter,
} from './filters'
import { toMovementViewInput, type FinancialMovement } from './movements'
import type { ActivityParams, PaidByFilter } from './activity-params'

// THE movement-filter rules, written once for web and native, for Actividad and
// for the account detail (spec `transactions`: «Web y nativo comparten una sola
// implementación de los filtros de movimientos»). Everything here is pure: each
// app only decides WHERE it keeps the state (web: a reducer behind a context;
// native: screen state) and HOW it draws the panel and the chips.
//
// Two things are deliberately NOT part of the state:
//   - the page size (`limit`): pagination, not a filter. `movesTheQuery` says
//     when a change has to send the list back to its first page;
//   - «Mostrar/ocultar compartidos»: a persisted VIEW PREFERENCE. It reaches the
//     query as `adaptFiltersForQuery`'s second argument, never as a chip.

export type MovementFiltersState = {
  /** Free-text search. Trimmed when projected; only spaces means no search. */
  query: string
  /**
   * Movement kind — the DERIVED axis (`FinancialMovement['kind']`), not the
   * `transaction_type` column. It is what `MovementFilters.type` declares and
   * what the RPC compares.
   */
  type: MovementTypeFilter | null
  accountId: string | null
  categoryId: string | null
  /**
   * A subcategory of `categoryId`, or `SUBCATEGORY_NONE_MARKER` («Sin
   * subcategoría»). Never set without a category: the transitions enforce it.
   */
  subcategoryId: string | null
  /**
   * The currency filter. On the account detail of a two-currency account it is
   * the ARS | USD LENS instead (see `FilterSurfaceOptions.currencyIsLens`).
   */
  currency: MovementCurrencyFilter | null
  amountMin: number | null
  amountMax: number | null
  /**
   * «Desde / Hasta» (`YYYY-MM-DD`). The period of both surfaces: neither has a
   * month selector. Actividad seeds them with a whole month; without them the
   * list reads the whole history.
   */
  dateFrom: string | null
  dateTo: string | null
  /** «Compartido»: only the household's shared movements, loaded by either member. */
  shared: boolean
  /** «Pagó»: only meaningful with `shared`; the transitions drop it otherwise. */
  paidBy: PaidByFilter | null
}

/** What changes from one surface to another. */
export type FilterSurfaceOptions = {
  /**
   * The currency is the account's ARS | USD lens (the account detail of a
   * two-currency account): it is not a filter, so it has no chip, does not
   * count, and no clearing touches it.
   */
  currencyIsLens?: boolean
  /** The account detail hides the account filter (it is scoped to one). Default true. */
  showAccountFilter?: boolean
}

export function emptyFilters(): MovementFiltersState {
  return {
    query: '',
    type: null,
    accountId: null,
    categoryId: null,
    subcategoryId: null,
    currency: null,
    amountMin: null,
    amountMax: null,
    dateFrom: null,
    dateTo: null,
    shared: false,
    paidBy: null,
  }
}

/**
 * The state an Actividad visit opens with (spec `transactions`: «Actividad abre
 * con los filtros que trae la dirección»). Read ONCE; nothing writes back to the
 * address afterwards. `params` must already be parsed by `parseActivityParams`.
 * There is no month selector: the month that arrived — or `currentMonth`
 * (`YYYY-MM`) — becomes Desde/Hasta, from its first to its last day.
 */
export function seedFilters(params: ActivityParams, currentMonth: string): MovementFiltersState {
  const range = resolveMonthRange(params.month ?? currentMonth)
  return normalizeFilters({
    ...emptyFilters(),
    dateFrom: range.from,
    dateTo: range.to,
    type: params.type ?? null,
    accountId: params.accountId ?? null,
    categoryId: params.categoryId ?? null,
    subcategoryId: params.subcategoryId ?? null,
    currency: params.currency ?? null,
    shared: params.shared === true,
    paidBy: params.paidBy ?? null,
  })
}

/**
 * Enforce the dependencies between filters on a whole state — what a panel
 * draft goes through before it is applied: no subcategory without a category,
 * no «Pagó» without «Compartido».
 */
export function normalizeFilters(state: MovementFiltersState): MovementFiltersState {
  const subcategoryId = state.categoryId ? state.subcategoryId : null
  const paidBy = state.shared ? state.paidBy : null
  if (subcategoryId === state.subcategoryId && paidBy === state.paidBy) return state
  return { ...state, subcategoryId, paidBy }
}

/** Changing the category drops the subcategory: it belonged to the old one. */
export function setCategory(state: MovementFiltersState, categoryId: string | null): MovementFiltersState {
  return { ...state, categoryId, subcategoryId: null }
}

/** A subcategory without a category is meaningless: no change. */
export function setSubcategory(
  state: MovementFiltersState,
  subcategoryId: string | null,
): MovementFiltersState {
  if (!state.categoryId) return state
  return { ...state, subcategoryId }
}

/** Turn «Compartido» on or off; off takes «Pagó» with it. */
export function setShared(state: MovementFiltersState, shared: boolean): MovementFiltersState {
  return { ...state, shared, paidBy: shared ? state.paidBy : null }
}

/** «Pagó» only narrows the shared list: without «Compartido», no change. */
export function setPaidBy(state: MovementFiltersState, paidBy: PaidByFilter | null): MovementFiltersState {
  if (!state.shared) return state
  return { ...state, paidBy }
}

/**
 * «Limpiar todo» of the panel and of the chips row: every filter goes, the
 * dates included, and the search stays (it has its own control). The currency
 * stays too where it is the account's lens.
 */
export function clearSheetFilters(
  state: MovementFiltersState,
  options: FilterSurfaceOptions = {},
): MovementFiltersState {
  return {
    ...emptyFilters(),
    query: state.query,
    currency: options.currencyIsLens ? state.currency : null,
  }
}

/** The empty state's clearing: the filters AND the search (the lens stays). */
export function clearFiltersAndSearch(
  state: MovementFiltersState,
  options: FilterSurfaceOptions = {},
): MovementFiltersState {
  return { ...clearSheetFilters(state, options), query: '' }
}

export function hasActiveSearch(state: MovementFiltersState): boolean {
  return state.query.trim().length > 0
}

/**
 * Project the state onto the `MovementFilters` contract the reads take. Empty
 * fields stay ABSENT, matching the read's "absent ⇒ no constraint" contract.
 * `month` is never sent: the period is Desde/Hasta only, and without them the
 * list has no date limit.
 *
 * Pure and deterministic on purpose: the projection is the list's cache
 * identity, so two equal states produce equal objects, key order included.
 */
export function adaptFiltersForQuery(
  state: MovementFiltersState,
  view: { showShared?: boolean } = {},
): MovementFilters {
  const out: MovementFilters = {}
  if (state.dateFrom) out.from = state.dateFrom
  if (state.dateTo) out.to = state.dateTo
  const query = state.query.trim()
  if (query) out.query = query
  if (state.type) out.type = state.type
  if (state.accountId) out.accountId = state.accountId
  if (state.categoryId) out.categoryId = state.categoryId
  if (state.categoryId && state.subcategoryId) out.subcategoryId = state.subcategoryId
  if (state.currency) out.currency = state.currency
  if (state.amountMin != null) out.amountMin = state.amountMin
  if (state.amountMax != null) out.amountMax = state.amountMax
  if (state.shared) {
    out.onlyShared = true
    if (state.paidBy) out.paidBy = state.paidBy
  }
  // Only projected when shared movements are hidden; shown (the default), the
  // field stays absent. «Compartido» wins over it in the RPC payload.
  if (view.showShared === false) out.excludeShared = true
  return out
}

/**
 * Whether going from `prev` to `next` changes what the list asks for. Only then
 * does the list go back to its first page: a change that leaves the query equal
 * must not shrink a list the person expanded with «Cargar más».
 */
export function movesTheQuery(
  prev: MovementFiltersState,
  next: MovementFiltersState,
  view: { showShared?: boolean } = {},
): boolean {
  return (
    JSON.stringify(adaptFiltersForQuery(prev, view)) !==
    JSON.stringify(adaptFiltersForQuery(next, view))
  )
}

// ── Chips and the «Filtros» count ────────────────────────────────────────────

export type FilterChipKey =
  | 'dateRange'
  | 'type'
  | 'account'
  | 'category'
  | 'subcategory'
  | 'currency'
  | 'shared'
  | 'paidBy'
  | 'amountMin'
  | 'amountMax'

/**
 * One active filter, as a removable chip. Which chips exist, in which order and
 * what removing each one does is decided here; the TEXT is each app's, with its
 * own translator and catalog.
 */
export type FilterChip = {
  key: FilterChipKey
  /** The transition that removes this filter. */
  clear: (state: MovementFiltersState) => MovementFiltersState
}

/**
 * The active filters, in a fixed order. The search is not among them: it has
 * its own control, and the «Filtros» count describes what the panel holds.
 */
export function activeFilterChips(
  state: MovementFiltersState,
  options: FilterSurfaceOptions = {},
): FilterChip[] {
  const showAccountFilter = options.showAccountFilter ?? true
  const chips: FilterChip[] = []
  if (state.dateFrom || state.dateTo) {
    chips.push({ key: 'dateRange', clear: (s) => ({ ...s, dateFrom: null, dateTo: null }) })
  }
  if (state.type) chips.push({ key: 'type', clear: (s) => ({ ...s, type: null }) })
  if (showAccountFilter && state.accountId) {
    chips.push({ key: 'account', clear: (s) => ({ ...s, accountId: null }) })
  }
  if (state.categoryId) chips.push({ key: 'category', clear: (s) => setCategory(s, null) })
  if (state.categoryId && state.subcategoryId) {
    chips.push({ key: 'subcategory', clear: (s) => ({ ...s, subcategoryId: null }) })
  }
  if (!options.currencyIsLens && state.currency) {
    chips.push({ key: 'currency', clear: (s) => ({ ...s, currency: null }) })
  }
  if (state.shared) chips.push({ key: 'shared', clear: (s) => setShared(s, false) })
  if (state.shared && state.paidBy) chips.push({ key: 'paidBy', clear: (s) => ({ ...s, paidBy: null }) })
  if (state.amountMin != null) chips.push({ key: 'amountMin', clear: (s) => ({ ...s, amountMin: null }) })
  if (state.amountMax != null) chips.push({ key: 'amountMax', clear: (s) => ({ ...s, amountMax: null }) })
  return chips
}

/** The number on the «Filtros» button: one per active chip. */
export function activeFilterCount(state: MovementFiltersState, options: FilterSurfaceOptions = {}): number {
  return activeFilterChips(state, options).length
}

// ── Derived reads ────────────────────────────────────────────────────────────

/**
 * The month Desde/Hasta cover exactly, or `null` for any other stretch. It is
 * the month the drilled list reads, the one the date chip names, and the one
 * the empty-month copy names.
 */
export function wholeMonth(state: MovementFiltersState): string | null {
  return wholeMonthOf(state.dateFrom, state.dateTo)
}

/**
 * Whether Actividad is in a PURE CATEGORY DRILL — the one state in which the
 * list swaps the CAJA feed for the devengado list that reconciles with «¿En qué
 * se fue?». The category is the only thing narrowing it: a subcategory is the
 * in-category drill and the currency is the card's own lens, so both are
 * allowed; anything else asks a different question. The dates must cover one
 * whole month, the card's unit. See the `spending-by-category` spec.
 */
export function isPureCategoryDrill(state: MovementFiltersState): boolean {
  if (!state.categoryId) return false
  if (wholeMonth(state) === null) return false
  return (
    state.accountId === null &&
    state.type === null &&
    state.amountMin === null &&
    state.amountMax === null &&
    !state.shared &&
    !hasActiveSearch(state)
  )
}

export type EmptyVariant = 'filter' | 'search' | 'none'

/**
 * Which empty state a list shows when nothing is left. `surface` decides how
 * the dates read: in Actividad, dates covering one whole month are the screen's
 * period, not a narrowing to undo, so an empty month keeps «No hay movimientos
 * en {mes}»; in the account detail any date is a narrowing.
 */
export function emptyVariant(
  state: MovementFiltersState,
  options: FilterSurfaceOptions & { surface: 'activity' | 'account' },
): EmptyVariant {
  const period =
    options.surface === 'activity' && wholeMonth(state) ? { ...state, dateFrom: null, dateTo: null } : state
  if (activeFilterCount(period, options) > 0) return 'filter'
  if (hasActiveSearch(state)) return 'search'
  return 'none'
}

/**
 * What the empty state's action clears: with filters, the filters AND the
 * search (the lens stays); with a search alone, only the search — the period
 * stays, so clearing a search over a month shows that month again.
 */
export function clearEmptyState(
  state: MovementFiltersState,
  options: FilterSurfaceOptions & { surface: 'activity' | 'account' },
): MovementFiltersState {
  const variant = emptyVariant(state, options)
  if (variant === 'filter') return clearFiltersAndSearch(state, options)
  if (variant === 'search') return { ...state, query: '' }
  return state
}

/**
 * Whether the filters skip rows of the account's ledger — which makes a
 * per-row running balance over what is left wrong, so it hides. The currency
 * skips no row of the ledger whose balance is shown, and the dates only choose
 * a stretch of it (each row still shows the account's balance after it).
 */
export function filtersSkipRows(state: MovementFiltersState): boolean {
  return (
    activeFilterCount({ ...state, currency: null, dateFrom: null, dateTo: null }) > 0 ||
    hasActiveSearch(state)
  )
}

// ── In-memory match (the account detail) ─────────────────────────────────────

/**
 * Whether a movement of the account detail passes the filters. The account
 * detail holds the account's full history (it needs it for the running
 * balance), so it filters in memory; Actividad paginates and lets the database
 * filter. Both answer the same question: the searchable field set is
 * `movementMatchesText`, mirrored by the RPC.
 *
 * `lens` is the account's ARS | USD lens: it keeps every movement with a leg in
 * that currency FOR THIS ACCOUNT, so a same-account exchange belongs to both
 * ledgers. It replaces the plain currency match.
 */
export function movementMatchesFilters(
  movement: FinancialMovement,
  state: MovementFiltersState,
  context: { accountId: string; lens: BalanceCurrency | null },
): boolean {
  if (state.dateFrom && movement.date < state.dateFrom) return false
  if (state.dateTo && movement.date > state.dateTo) return false
  if (state.type && movement.kind !== state.type) return false
  if (context.lens) {
    const view = resolveMovementView(toMovementViewInput(movement), {
      kind: 'account',
      accountId: context.accountId,
    })
    if (!legInCurrency(view, context.lens)) return false
  } else if (state.currency && movement.currency_code !== state.currency) {
    return false
  }
  if (state.accountId && movement.account_id !== state.accountId) return false
  if (state.categoryId && movement.category_id !== state.categoryId) return false
  if (state.categoryId && state.subcategoryId) {
    if (state.subcategoryId === SUBCATEGORY_NONE_MARKER) {
      if (movement.subcategory_id) return false
    } else if (movement.subcategory_id !== state.subcategoryId) {
      return false
    }
  }
  if (state.amountMin != null && movement.amount < state.amountMin) return false
  if (state.amountMax != null && movement.amount > state.amountMax) return false
  if (!movementMatchesText(movement, state.query)) return false
  return true
}
