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
// for the account detail (spec `activity`: «Web y nativo comparten una sola
// implementación de los filtros de movimientos»). Everything here is pure: each
// app only decides WHERE it keeps the state (web: a reducer behind a context;
// native: screen state) and HOW it draws the panel and the chips.
//
// The page size (`limit`) is deliberately NOT part of the state: it is
// pagination, not a filter. `movesTheQuery` says when a change has to send the
// account detail back to its first page (Actividad keys its infinite list by
// the projected filters instead).
//
// There is no persisted «show shared» preference any more: «Solo mía» is a
// filter like any other (change `activity-launch-redesign`).

/**
 * The «Actividad» field: every movement, only the caller's non-shared ones, or
 * only the household's shared ones (loaded by either member).
 */
export type SharedScope = 'all' | 'mine' | 'shared'

export type MovementFiltersState = {
  /** Free-text search. Trimmed when projected; only spaces means no search. */
  query: string
  /**
   * Movement kind — the DERIVED axis (`FinancialMovement['kind']`), not the
   * `transaction_type` column. It is what `MovementFilters.type` declares and
   * what the RPC compares.
   */
  type: MovementTypeFilter | null
  /**
   * «Pagado con»: accounts and cards, several at once. A movement matches when
   * ANY of them takes part in it. Empty = no filter.
   */
  accountIds: string[]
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
   * «Desde / Hasta» (`YYYY-MM-DD`). A filter like any other on both surfaces:
   * neither has a month selector. Without them the list reads the whole
   * history; a link with a month seeds them with that whole month.
   */
  dateFrom: string | null
  dateTo: string | null
  /** «Recurrencia = Solo recurrentes»: movements confirmed from a recurrence. */
  recurringOnly: boolean
  /** «Actividad»: Toda / Solo mía / Compartida. */
  sharedScope: SharedScope
  /** «Pagó»: only meaningful with `sharedScope: 'shared'`; the transitions drop it otherwise. */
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
  /**
   * Actividad's quick chips. When given, a filter that a LIT quick chip already
   * shows has no text chip of its own (it would be the same thing twice). It
   * never changes the count: a filter counts the same from a chip or the panel.
   */
  quickChips?: QuickChipContext
}

export function emptyFilters(): MovementFiltersState {
  return {
    query: '',
    type: null,
    accountIds: [],
    categoryId: null,
    subcategoryId: null,
    currency: null,
    amountMin: null,
    amountMax: null,
    dateFrom: null,
    dateTo: null,
    recurringOnly: false,
    sharedScope: 'all',
    paidBy: null,
  }
}

/**
 * The state an Actividad visit opens with (spec `activity`: «Actividad abre
 * con los filtros que trae la dirección»). Read ONCE; nothing writes back to the
 * address afterwards. `params` must already be parsed by `parseActivityParams`.
 * There is no default month: without one in the address the dates stay empty and
 * the list reads the whole history. A month that arrived — the current one
 * included — becomes Desde/Hasta, from its first to its last day, and shows as a
 * filter like any other.
 */
export function seedFilters(params: ActivityParams): MovementFiltersState {
  const range = params.month ? resolveMonthRange(params.month) : null
  return normalizeFilters({
    ...emptyFilters(),
    dateFrom: range?.from ?? null,
    dateTo: range?.to ?? null,
    type: params.type ?? null,
    accountIds: params.accountId ? [params.accountId] : [],
    categoryId: params.categoryId ?? null,
    subcategoryId: params.subcategoryId ?? null,
    currency: params.currency ?? null,
    sharedScope: params.shared === true ? 'shared' : 'all',
    paidBy: params.paidBy ?? null,
  })
}

/**
 * Enforce the dependencies between filters on a whole state — what a panel
 * draft goes through before it is applied: no subcategory without a category,
 * no «Pagó» without «Actividad = Compartida».
 */
export function normalizeFilters(state: MovementFiltersState): MovementFiltersState {
  const subcategoryId = state.categoryId ? state.subcategoryId : null
  const paidBy = state.sharedScope === 'shared' ? state.paidBy : null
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

/** Set «Actividad»; leaving «Compartida» takes «Pagó» with it. */
export function setSharedScope(state: MovementFiltersState, sharedScope: SharedScope): MovementFiltersState {
  return { ...state, sharedScope, paidBy: sharedScope === 'shared' ? state.paidBy : null }
}

/** «Pagó» only narrows the shared list: without «Compartida», no change. */
export function setPaidBy(state: MovementFiltersState, paidBy: PaidByFilter | null): MovementFiltersState {
  if (state.sharedScope !== 'shared') return state
  return { ...state, paidBy }
}

/** «Pagado con»: the marked accounts and cards, without repeats. */
export function setAccountIds(state: MovementFiltersState, accountIds: readonly string[]): MovementFiltersState {
  return { ...state, accountIds: Array.from(new Set(accountIds)) }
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
export function adaptFiltersForQuery(state: MovementFiltersState): MovementFilters {
  const out: MovementFilters = {}
  if (state.dateFrom) out.from = state.dateFrom
  if (state.dateTo) out.to = state.dateTo
  const query = state.query.trim()
  if (query) out.query = query
  if (state.type) out.type = state.type
  // Sorted: the projection is a cache key, and the marking order is not a filter.
  if (state.accountIds.length > 0) out.accountIds = [...state.accountIds].sort()
  if (state.categoryId) out.categoryId = state.categoryId
  if (state.categoryId && state.subcategoryId) out.subcategoryId = state.subcategoryId
  if (state.currency) out.currency = state.currency
  if (state.amountMin != null) out.amountMin = state.amountMin
  if (state.amountMax != null) out.amountMax = state.amountMax
  if (state.recurringOnly) out.recurringOnly = true
  if (state.sharedScope === 'mine') out.excludeShared = true
  if (state.sharedScope === 'shared') {
    out.onlyShared = true
    if (state.paidBy) out.paidBy = state.paidBy
  }
  return out
}

/**
 * Whether going from `prev` to `next` changes what the list asks for. Only then
 * does the list go back to its first page: a change that leaves the query equal
 * must not shrink a list the person expanded with «Cargar más» (account detail).
 */
export function movesTheQuery(prev: MovementFiltersState, next: MovementFiltersState): boolean {
  return JSON.stringify(adaptFiltersForQuery(prev)) !== JSON.stringify(adaptFiltersForQuery(next))
}

// ── Chips and the «Filtros» count ────────────────────────────────────────────

export type FilterChipKey =
  | 'dateRange'
  | 'type'
  | 'account'
  | 'category'
  | 'subcategory'
  | 'currency'
  | 'recurring'
  | 'sharedScope'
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
 * The active filters, in a fixed order, as removable text chips. The search is
 * not among them: it has its own control. With `options.quickChips`, the
 * filters a lit quick chip already shows are left out.
 */
export function activeFilterChips(
  state: MovementFiltersState,
  options: FilterSurfaceOptions = {},
): FilterChip[] {
  const all = activeFilterFields(state, options)
  if (!options.quickChips) return all
  const lit = new Set(quickChips(state, options.quickChips).filter((c) => c.on).map((c) => c.key))
  return all.filter((chip) => {
    switch (chip.key) {
      case 'type':
        return !(lit.has('out') || lit.has('in'))
      case 'account':
        return !lit.has('card')
      case 'currency':
        return !lit.has('usd')
      case 'recurring':
        return !lit.has('recurring')
      case 'sharedScope':
        return !lit.has('shared')
      default:
        return true
    }
  })
}

/** Every active filter, one entry each, whether it shows as a text chip or not. */
function activeFilterFields(state: MovementFiltersState, options: FilterSurfaceOptions): FilterChip[] {
  const showAccountFilter = options.showAccountFilter ?? true
  const chips: FilterChip[] = []
  if (state.dateFrom || state.dateTo) {
    chips.push({ key: 'dateRange', clear: (s) => ({ ...s, dateFrom: null, dateTo: null }) })
  }
  if (state.type) chips.push({ key: 'type', clear: (s) => ({ ...s, type: null }) })
  if (showAccountFilter && state.accountIds.length > 0) {
    chips.push({ key: 'account', clear: (s) => ({ ...s, accountIds: [] }) })
  }
  if (state.categoryId) chips.push({ key: 'category', clear: (s) => setCategory(s, null) })
  if (state.categoryId && state.subcategoryId) {
    chips.push({ key: 'subcategory', clear: (s) => ({ ...s, subcategoryId: null }) })
  }
  if (!options.currencyIsLens && state.currency) {
    chips.push({ key: 'currency', clear: (s) => ({ ...s, currency: null }) })
  }
  if (state.recurringOnly) chips.push({ key: 'recurring', clear: (s) => ({ ...s, recurringOnly: false }) })
  if (state.sharedScope !== 'all') {
    chips.push({ key: 'sharedScope', clear: (s) => setSharedScope(s, 'all') })
  }
  if (state.sharedScope === 'shared' && state.paidBy) {
    chips.push({ key: 'paidBy', clear: (s) => ({ ...s, paidBy: null }) })
  }
  if (state.amountMin != null) chips.push({ key: 'amountMin', clear: (s) => ({ ...s, amountMin: null }) })
  if (state.amountMax != null) chips.push({ key: 'amountMax', clear: (s) => ({ ...s, amountMax: null }) })
  return chips
}

/**
 * The number on the «Filtros» button: one per active filter, whether a quick
 * chip or the panel put it there.
 */
export function activeFilterCount(state: MovementFiltersState, options: FilterSurfaceOptions = {}): number {
  return activeFilterFields(state, options).length
}

// ── Quick chips (Actividad's bar) ────────────────────────────────────────────

/**
 * The wordless chips under (phone) or beside (desktop) the search, in bar
 * order. Each one is a shortcut for ONE value of ONE panel field, so the chip
 * and the panel always show the same thing (spec `activity`: «Los chips de
 * Actividad son atajos de los campos del panel»).
 */
export type QuickChipKey = 'out' | 'in' | 'card' | 'recurring' | 'usd' | 'shared'

export type QuickChipContext = {
  /** The person's active credit cards. Without any, there is no card chip. */
  cardIds: readonly string[]
  /** Whether the person belongs to a household. Without one, no shared chip. */
  hasHousehold: boolean
}

export type QuickChip = { key: QuickChipKey; on: boolean }

const sameSet = (a: readonly string[], b: readonly string[]): boolean => {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every((id) => set.has(id))
}

/** Which quick chips the bar offers, in order, and which are lit. */
export function quickChips(state: MovementFiltersState, ctx: QuickChipContext): QuickChip[] {
  const chips: QuickChip[] = [
    { key: 'out', on: state.type === 'expense' },
    { key: 'in', on: state.type === 'income' },
  ]
  if (ctx.cardIds.length > 0) {
    chips.push({ key: 'card', on: state.accountIds.length > 0 && sameSet(state.accountIds, ctx.cardIds) })
  }
  chips.push({ key: 'recurring', on: state.recurringOnly })
  chips.push({ key: 'usd', on: state.currency === 'USD' })
  if (ctx.hasHousehold) chips.push({ key: 'shared', on: state.sharedScope === 'shared' })
  return chips
}

/**
 * Turn a quick chip on or off. On puts its panel value; off clears that field.
 * «Salió» and «Entró» exclude each other because Tipo holds one value.
 */
export function toggleQuickChip(
  state: MovementFiltersState,
  key: QuickChipKey,
  ctx: QuickChipContext,
): MovementFiltersState {
  const on = quickChips(state, ctx).find((c) => c.key === key)?.on ?? false
  switch (key) {
    case 'out':
      return { ...state, type: on ? null : 'expense' }
    case 'in':
      return { ...state, type: on ? null : 'income' }
    case 'card':
      return { ...state, accountIds: on ? [] : [...ctx.cardIds] }
    case 'recurring':
      return { ...state, recurringOnly: !on }
    case 'usd':
      return { ...state, currency: on ? null : 'USD' }
    case 'shared':
      return setSharedScope(state, on ? 'all' : 'shared')
  }
}

// ── «Pagado con» ─────────────────────────────────────────────────────────────

type PaidWithOption = { id: string; name: string; type: 'cash' | 'bank' | 'credit' }

/**
 * What the closed «Pagado con» field says. The words are each app's; this
 * decides which case applies:
 *   - `all`: nothing marked, or everything marked — both mean no filter
 *     (`collapsePaidWith` turns the second into the first when applying);
 *   - `allCards` / `allAccounts`: one section complete and the other empty;
 *   - `names`: the marked names, in catalog order, and how many. When one
 *     section is complete, `whole` names it and `names` carries only the
 *     other section's marks, so the field reads «Todas las cuentas, Visa y
 *     Amex» instead of listing every account.
 */
export type PaidWithSummary =
  | { kind: 'all' }
  | { kind: 'allCards' }
  | { kind: 'allAccounts' }
  | { kind: 'names'; whole: 'accounts' | 'cards' | null; names: string[]; count: number }

export function paidWithSummary(
  state: Pick<MovementFiltersState, 'accountIds'>,
  options: readonly PaidWithOption[],
): PaidWithSummary {
  const marked = new Set(state.accountIds)
  const picked = options.filter((o) => marked.has(o.id))
  if (picked.length === 0) return { kind: 'all' }
  const cards = options.filter((o) => o.type === 'credit')
  const accounts = options.filter((o) => o.type !== 'credit')
  const pickedCards = picked.filter((o) => o.type === 'credit')
  const pickedAccounts = picked.filter((o) => o.type !== 'credit')
  const allCards = cards.length > 0 && pickedCards.length === cards.length
  const allAccounts = accounts.length > 0 && pickedAccounts.length === accounts.length
  if (picked.length === options.length) return { kind: 'all' }
  if (allCards && pickedAccounts.length === 0) return { kind: 'allCards' }
  if (allAccounts && pickedCards.length === 0) return { kind: 'allAccounts' }
  if (allAccounts) {
    return { kind: 'names', whole: 'accounts', names: pickedCards.map((o) => o.name), count: picked.length }
  }
  if (allCards) {
    return { kind: 'names', whole: 'cards', names: pickedAccounts.map((o) => o.name), count: picked.length }
  }
  return { kind: 'names', whole: null, names: picked.map((o) => o.name), count: picked.length }
}

/**
 * Every account and every card marked asks for nothing: it is the same as no
 * «Pagado con» at all. The panel applies it as an empty choice, so it adds no
 * chip and no count, and the list asks the database for no account filter.
 */
export function collapsePaidWith<S extends Pick<MovementFiltersState, 'accountIds'>>(
  state: S,
  options: readonly Pick<PaidWithOption, 'id'>[],
): S {
  if (options.length === 0 || state.accountIds.length === 0) return state
  const marked = new Set(state.accountIds)
  return options.every((o) => marked.has(o.id)) ? { ...state, accountIds: [] } : state
}

/** «Pagado con» is offered only with two or more accounts and cards in total. */
export const offersPaidWith = (options: readonly PaidWithOption[]): boolean => options.length >= 2

/**
 * A list of names as a sentence: «Billetera», «Billetera y Amex»,
 * «Billetera, Visa Galicia y Amex». `and` is the locale's conjunction.
 */
export function joinNames(names: readonly string[], and: string): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`
}

// ── Derived reads ────────────────────────────────────────────────────────────

/**
 * The month Desde/Hasta cover exactly, or `null` for any other stretch. It is
 * the month the drilled list reads and the one the date chip names.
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
    state.accountIds.length === 0 &&
    state.type === null &&
    state.amountMin === null &&
    state.amountMax === null &&
    !state.recurringOnly &&
    state.sharedScope === 'all' &&
    !hasActiveSearch(state)
  )
}

export type EmptyVariant = 'filter' | 'search' | 'none'

/**
 * Which empty state a list shows when nothing is left. The dates are a filter
 * like any other on every surface — also when they cover one whole month or
 * arrived through a link — so there is no "empty month" variant: without
 * filters or search the list is the whole history, and empty means the person
 * never registered a movement.
 */
export function emptyVariant(state: MovementFiltersState, options: FilterSurfaceOptions = {}): EmptyVariant {
  if (activeFilterCount(state, options) > 0) return 'filter'
  if (hasActiveSearch(state)) return 'search'
  return 'none'
}

/**
 * What the empty state's action clears: with filters, the filters AND the
 * search, dates included (the lens stays); with a search alone, only the search.
 */
export function clearEmptyState(
  state: MovementFiltersState,
  options: FilterSurfaceOptions = {},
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
 *
 * «Solo recurrentes» reads `movement.isRecurring`, the same fact the row's ↻
 * mark shows, so the filter and the mark cannot disagree.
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
  if (state.accountIds.length > 0 && !(movement.account_id && state.accountIds.includes(movement.account_id))) {
    return false
  }
  if (state.recurringOnly && !movement.isRecurring) return false
  if (state.sharedScope === 'mine' && movement.isShared) return false
  if (state.sharedScope === 'shared' && !movement.isShared) return false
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
