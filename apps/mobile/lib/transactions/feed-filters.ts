import {
  DEFAULT_MOVEMENTS_LIMIT,
  resolveMonthRange,
  wholeMonthOf,
  type ActivityParams,
  type PaidByFilter,
  type MovementCurrencyFilter,
  type MovementFilters,
  type MovementTypeFilter,
} from '@grana/transactions'

// Movement filters state for the native surfaces. Native analogue of web's
// `TransactionsFilters` (`apps/web/lib/transactions/filters-state.ts`), trimmed
// to what mobile ships:
//
//   - the period is `dateFrom` / `dateTo`, on both surfaces. Actividad has no
//     month selector (change `movements-become-activity`): the feed seeds the
//     pair with the current month and, without them, reads the whole history.
//     `month` is still carried — only as the anchor `emptyFilters` takes.
//   - no `showShared` field: it is a persisted VIEW PREFERENCE, not a chip
//     filter, so it lives in the preferences context (device storage) and
//     reaches the query as `adaptFiltersForQuery`'s second argument.
//   - `overviewMode` IS here (it was not, while the category breakdown was
//     web-only). It drives the Egresos / Ingresos selector of the "En qué se
//     fue" card and, in Ingresos, what a tap on a row filters — so it belongs to
//     the same state the card and the feed read. It is deliberately NOT counted
//     as a content filter; see `activeFilterCount`.
//
// Both native surfaces share this SHAPE, not the way they apply it: the global
// feed projects it to `MovementFilters` and lets the RPC filter (it paginates,
// so filtering a partial page would be wrong); the account detail filters its
// fully-loaded history in memory. See the `transactions` / `accounts` specs.
export type MovementFiltersState = {
  /** Selected month as `YYYY-MM`. */
  month: string
  /**
   * Which side of the month the spending overview reads: expenses ("En qué se
   * fue") or income ("De dónde vino"). Not a content filter — it has its own
   * control on the card and no removable chip.
   */
  overviewMode: 'egresos' | 'ingresos'
  /** Free-text search. */
  query: string
  /**
   * Movement kind — the DERIVED axis (`FinancialMovement['kind']`), not the
   * `transaction_type` DB column. It is what `MovementFilters.type` declares and
   * what the RPC compares, and it carries the three distinctions the user
   * already sees on the row badges: installments, statement payment, refund.
   */
  type: MovementTypeFilter | null
  accountId: string | null
  categoryId: string | null
  /** Only meaningful with a category selected; the filters sheet enforces it. */
  subcategoryId: string | null
  currency: MovementCurrencyFilter | null
  amountMin: number | null
  amountMax: number | null
  /**
   * «Desde / Hasta» (`YYYY-MM-DD`). The period of both surfaces: neither has a
   * month navigator. Actividad seeds them with the current month (or the one
   * that arrived); removing them shows the whole history.
   */
  dateFrom?: string | null
  dateTo?: string | null
  /**
   * «Compartido»: only the household's shared movements, loaded by either
   * member. Only Actividad offers it (the account detail lists one account).
   */
  shared?: boolean
  /** «Pagó»: only meaningful with `shared`; `setShared(false)` drops it. */
  paidBy?: PaidByFilter | null
}

export function emptyFilters(month: string): MovementFiltersState {
  return {
    month,
    overviewMode: 'egresos',
    query: '',
    type: null,
    accountId: null,
    categoryId: null,
    subcategoryId: null,
    currency: null,
    amountMin: null,
    amountMax: null,
  }
}

/**
 * The initial state of an Actividad visit that arrived with filters in its
 * params (spec `transactions`: «Actividad abre con los filtros que trae la
 * dirección»). Read ONCE; nothing writes back to the params afterwards.
 * `params` must already be parsed by `parseActivityParams`.
 */
export function seedFeedFilters(params: ActivityParams, currentMonth: string): MovementFiltersState {
  return {
    ...emptyFilters(params.month ?? currentMonth),
    // No month selector: the month becomes Desde/Hasta, first to last day.
    dateFrom: resolveMonthRange(params.month ?? currentMonth).from,
    dateTo: resolveMonthRange(params.month ?? currentMonth).to,
    type: params.type ?? null,
    accountId: params.accountId ?? null,
    categoryId: params.categoryId ?? null,
    subcategoryId: params.categoryId ? (params.subcategoryId ?? null) : null,
    currency: params.currency ?? null,
    shared: params.shared === true,
    paidBy: params.shared ? (params.paidBy ?? null) : null,
  }
}

/** Turn «Compartido» on or off; off takes «Pagó» with it. */
export function setShared(filters: MovementFiltersState, value: boolean): MovementFiltersState {
  return { ...filters, shared: value, paidBy: value ? (filters.paidBy ?? null) : null }
}

/**
 * Active CONTENT-filter count for the "Filtros" badge. Excludes `month`,
 * `query` and `overviewMode`: the three have their own controls (or none, for
 * `month`), so counting
 * them would make the badge describe something other than what the sheet holds.
 * Mirror of web's `hasActiveContentFilters`.
 */
export function activeFilterCount(filters: MovementFiltersState): number {
  let n = 0
  if (filters.type) n++
  if (filters.accountId) n++
  if (filters.categoryId) n++
  if (filters.subcategoryId) n++
  if (filters.currency) n++
  if (filters.amountMin != null) n++
  if (filters.amountMax != null) n++
  if (filters.dateFrom || filters.dateTo) n++
  if (filters.shared) n++
  if (filters.shared && filters.paidBy) n++
  return n
}

export function hasActiveContentFilters(filters: MovementFiltersState): boolean {
  return activeFilterCount(filters) > 0
}

export function hasActiveSearch(filters: MovementFiltersState): boolean {
  return filters.query.trim().length > 0
}

/**
 * Clear the content filters, keeping month, search and overview mode (each has
 * its own control, so clearing the sheet must not reach them).
 */
export function clearContentFilters(filters: MovementFiltersState): MovementFiltersState {
  return {
    ...emptyFilters(filters.month),
    query: filters.query,
    overviewMode: filters.overviewMode,
  }
}

/**
 * Clear the content filters AND the search. Drives the no-results empty state.
 * The overview mode survives: it is a reading lens on the card, not a narrowing
 * of the list, so "limpiar filtros" flipping the card back to Egresos would
 * undo something the user never asked to undo.
 */
export function clearFiltersAndSearch(filters: MovementFiltersState): MovementFiltersState {
  return { ...emptyFilters(filters.month), overviewMode: filters.overviewMode }
}

/**
 * Project the React-state filters onto the `MovementFilters` contract the shared
 * read expects. Empty fields stay ABSENT (undefined) rather than explicit null,
 * matching the query's "absent ⇒ no constraint" contract.
 *
 * Pure and deterministic on purpose: this projection is the TanStack cache
 * identity of the feed, so two equal filter states must produce the same object.
 * Mirror of web's `adaptFiltersForQuery`.
 */
export function adaptFiltersForQuery(
  filters: MovementFiltersState,
  view: { showShared?: boolean } = {},
): MovementFilters {
  // The period is Desde/Hasta only: without them the feed has no date limit.
  // `month` is never sent, or the read would fall back to it.
  const out: MovementFilters = {}
  if (filters.dateFrom) out.from = filters.dateFrom
  if (filters.dateTo) out.to = filters.dateTo
  const query = filters.query.trim()
  if (query) out.query = query
  if (filters.type) out.type = filters.type
  if (filters.accountId) out.accountId = filters.accountId
  if (filters.categoryId) out.categoryId = filters.categoryId
  if (filters.subcategoryId) out.subcategoryId = filters.subcategoryId
  if (filters.currency) out.currency = filters.currency
  if (filters.amountMin != null) out.amountMin = filters.amountMin
  if (filters.amountMax != null) out.amountMax = filters.amountMax
  if (filters.shared) {
    out.onlyShared = true
    if (filters.paidBy) out.paidBy = filters.paidBy
  }
  // Only projected when shared movements are hidden: shown (the default), the
  // field stays absent, like web. «Compartido» wins over it in the RPC payload.
  if (view.showShared === false) out.excludeShared = true
  // `overviewMode` is never projected either: it selects which breakdown the
  // card reads, not which rows the feed returns.
  return out
}

/**
 * Whether the screen is in a PURE CATEGORY DRILL — the one state in which the
 * feed swaps the CAJA lens (`get_movements_page`) for the devengado list that
 * reconciles with the donut (`getMonthCategoryLines`).
 *
 * "Pure" means the category is the ONLY content filter narrowing the list. A
 * subcategory is allowed (it is the in-category drill) and so is the currency
 * (the card and the list read the same one, so it is the VIEW, not an extra
 * narrowing). Anything else — account, type, amount bounds, free text — means
 * the user asked a different question, and the reconciliation is no longer
 * promised: the feed goes back to the general read, which honours every filter
 * combined. See the `spending-by-category` spec.
 */
export function isPureCategoryDrill(filters: MovementFiltersState): boolean {
  if (!filters.categoryId) return false
  // The donut is one month: the dates must cover exactly one.
  if (drillMonth(filters) === null) return false
  return (
    filters.accountId === null &&
    filters.type === null &&
    filters.amountMin === null &&
    filters.amountMax === null &&
    !filters.shared &&
    filters.query.trim().length === 0
  )
}

export { DEFAULT_MOVEMENTS_LIMIT }

/**
 * The month Desde/Hasta cover exactly, or `null` for any other stretch. It is
 * the month the drilled (devengado) list reads, and the one the empty-state
 * copy names. Mirror of web's `rangeMonth`.
 */
export function drillMonth(filters: MovementFiltersState): string | null {
  return wholeMonthOf(filters.dateFrom, filters.dateTo)
}
