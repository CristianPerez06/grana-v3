import { describe, expect, it } from 'vitest'
import { parseActivityParams } from '../src/activity-params'
import { SUBCATEGORY_NONE_MARKER } from '../src/filters'
import { toFinancialMovement } from '../src/movements'
import type { TransactionWithDetails } from '../src/types'
import {
  activeFilterChips,
  activeFilterCount,
  adaptFiltersForQuery,
  clearEmptyState,
  clearFiltersAndSearch,
  clearSheetFilters,
  emptyFilters,
  emptyVariant,
  filtersSkipRows,
  isPureCategoryDrill,
  movementMatchesFilters,
  movesTheQuery,
  normalizeFilters,
  seedFilters,
  setCategory,
  setPaidBy,
  setShared,
  setSubcategory,
  wholeMonth,
  type MovementFiltersState,
} from '../src/movement-filters-state'

// Spec `transactions` — «Web y nativo comparten una sola implementación de los
// filtros de movimientos». Every rule both apps used to write on their own is
// pinned here once.

const CAT = '11111111-1111-4111-8111-111111111111'
const SUB = '22222222-2222-4222-8222-222222222222'
const ACC = '33333333-3333-4333-8333-333333333333'

const state = (over: Partial<MovementFiltersState> = {}): MovementFiltersState => ({
  ...emptyFilters(),
  ...over,
})

describe('seedFilters', () => {
  it('without params opens with no dates (the whole history), no chips and no count', () => {
    const seeded = seedFilters(parseActivityParams({}))
    expect(seeded).toEqual(state())
    expect(activeFilterChips(seeded)).toEqual([])
    expect(activeFilterCount(seeded)).toBe(0)
  })

  it('a link with the current month shows it as a filter: month chip and count 1', () => {
    const seeded = seedFilters(parseActivityParams({ month: '2026-12' }))
    expect(seeded).toEqual(state({ dateFrom: '2026-12-01', dateTo: '2026-12-31' }))
    expect(activeFilterChips(seeded).map((c) => c.key)).toEqual(['dateRange'])
    expect(activeFilterCount(seeded)).toBe(1)
  })

  it('seeds the dashboard breakdown entry: month, category, subcategory and currency', () => {
    const seeded = seedFilters(
      parseActivityParams({ month: '2026-11', category: CAT, subcategory: SUB, currency: 'USD' }),
    )
    expect(seeded).toMatchObject({
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      categoryId: CAT,
      subcategoryId: SUB,
      currency: 'USD',
    })
  })

  it('seeds the Hogar entry with Compartido and Pagó', () => {
    const seeded = seedFilters(parseActivityParams({ shared: '1', paidBy: 'other' }))
    expect(seeded.shared).toBe(true)
    expect(seeded.paidBy).toBe('other')
  })

  it('drops Pagó without Compartido and a subcategory without a category', () => {
    const seeded = seedFilters(parseActivityParams({ paidBy: 'me', subcategory: SUB }))
    expect(seeded.paidBy).toBeNull()
    expect(seeded.subcategoryId).toBeNull()
  })
})

describe('transitions', () => {
  it('changing the category drops the subcategory', () => {
    const next = setCategory(state({ categoryId: CAT, subcategoryId: SUB }), 'other-cat')
    expect(next).toMatchObject({ categoryId: 'other-cat', subcategoryId: null })
  })

  it('a subcategory without a category changes nothing', () => {
    const s = state()
    expect(setSubcategory(s, SUB)).toBe(s)
    expect(setSubcategory(state({ categoryId: CAT }), SUB).subcategoryId).toBe(SUB)
  })

  it('turning Compartido off takes Pagó with it; Pagó without Compartido changes nothing', () => {
    const on = state({ shared: true, paidBy: 'me' })
    expect(setShared(on, false)).toMatchObject({ shared: false, paidBy: null })
    const off = state()
    expect(setPaidBy(off, 'me')).toBe(off)
    expect(setPaidBy(state({ shared: true }), 'other').paidBy).toBe('other')
  })

  it('normalizeFilters enforces both dependencies on a whole draft', () => {
    expect(normalizeFilters(state({ subcategoryId: SUB, paidBy: 'me' }))).toMatchObject({
      subcategoryId: null,
      paidBy: null,
    })
    const ok = state({ categoryId: CAT, subcategoryId: SUB })
    expect(normalizeFilters(ok)).toBe(ok)
  })

  it('«Limpiar todo» clears every filter, dates included, and keeps the search', () => {
    const full = state({
      query: 'coto',
      type: 'expense',
      categoryId: CAT,
      currency: 'USD',
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      shared: true,
    })
    expect(clearSheetFilters(full)).toEqual(state({ query: 'coto' }))
    expect(clearFiltersAndSearch(full)).toEqual(state())
  })

  it('the currency lens survives both clearings', () => {
    const s = state({ currency: 'USD', type: 'income', query: 'x' })
    expect(clearSheetFilters(s, { currencyIsLens: true })).toEqual(state({ currency: 'USD', query: 'x' }))
    expect(clearFiltersAndSearch(s, { currencyIsLens: true })).toEqual(state({ currency: 'USD' }))
  })
})

describe('adaptFiltersForQuery', () => {
  it('trims the search', () => {
    expect(adaptFiltersForQuery(state({ query: '  coto  ' })).query).toBe('coto')
  })

  it('a search of only spaces is no search', () => {
    expect(adaptFiltersForQuery(state({ query: '   ' }))).toEqual({})
  })

  it('never sends month: without dates there is no date limit', () => {
    const q = adaptFiltersForQuery(state())
    expect(q.month).toBeUndefined()
    expect(q.from).toBeUndefined()
    expect(q.to).toBeUndefined()
  })

  it('Compartido is projected next to the hide-shared preference, which stays out of the state', () => {
    const q = adaptFiltersForQuery(state({ shared: true, paidBy: 'me' }), { showShared: false })
    expect(q).toEqual({ onlyShared: true, paidBy: 'me', excludeShared: true })
    expect(adaptFiltersForQuery(state(), { showShared: true }).excludeShared).toBeUndefined()
  })
})

describe('movesTheQuery', () => {
  it('a real change moves it', () => {
    expect(movesTheQuery(state(), state({ type: 'expense' }))).toBe(true)
  })

  it('a change that leaves the query equal does not', () => {
    // Trailing spaces in the search, and Pagó without Compartido, ask the same.
    expect(movesTheQuery(state({ query: 'coto' }), state({ query: 'coto  ' }))).toBe(false)
    expect(movesTheQuery(state(), state({ paidBy: 'me' }))).toBe(false)
  })
})

describe('chips and count', () => {
  const full = state({
    query: 'coto',
    type: 'expense',
    accountId: ACC,
    categoryId: CAT,
    subcategoryId: SUB,
    currency: 'ARS',
    amountMin: 10,
    amountMax: 100,
    dateFrom: '2026-12-01',
    dateTo: '2026-12-31',
    shared: true,
    paidBy: 'other',
  })

  it('come in a fixed order, without the search', () => {
    expect(activeFilterChips(full).map((c) => c.key)).toEqual([
      'dateRange',
      'type',
      'account',
      'category',
      'subcategory',
      'currency',
      'shared',
      'paidBy',
      'amountMin',
      'amountMax',
    ])
  })

  it('each chip removes its own filter', () => {
    const byKey = Object.fromEntries(activeFilterChips(full).map((c) => [c.key, c.clear(full)]))
    expect(byKey.dateRange).toMatchObject({ dateFrom: null, dateTo: null })
    expect(byKey.type.type).toBeNull()
    expect(byKey.account.accountId).toBeNull()
    // The category takes the subcategory with it; Compartido takes Pagó.
    expect(byKey.category).toMatchObject({ categoryId: null, subcategoryId: null })
    expect(byKey.subcategory).toMatchObject({ categoryId: CAT, subcategoryId: null })
    expect(byKey.currency.currency).toBeNull()
    expect(byKey.shared).toMatchObject({ shared: false, paidBy: null })
    expect(byKey.paidBy).toMatchObject({ shared: true, paidBy: null })
    expect(byKey.amountMin.amountMin).toBeNull()
    expect(byKey.amountMax.amountMax).toBeNull()
  })

  it('the count includes the dates, Compartido and Pagó', () => {
    expect(activeFilterCount(state({ dateFrom: '2026-12-01' }))).toBe(1)
    expect(activeFilterCount(state({ shared: true, paidBy: 'me' }))).toBe(2)
    expect(activeFilterCount(full)).toBe(10)
  })

  it('the currency lens has no chip and does not count; nor does a hidden account filter', () => {
    const s = state({ currency: 'USD', accountId: ACC })
    expect(activeFilterCount(s, { currencyIsLens: true, showAccountFilter: false })).toBe(0)
    expect(activeFilterCount(s)).toBe(2)
  })
})

describe('derived reads', () => {
  it('wholeMonth names a whole month and nothing else', () => {
    expect(wholeMonth(state({ dateFrom: '2026-11-01', dateTo: '2026-11-30' }))).toBe('2026-11')
    expect(wholeMonth(state({ dateFrom: '2026-11-01', dateTo: '2026-11-15' }))).toBeNull()
  })

  it('a category over a whole month is a pure drill; another filter or a partial month is not', () => {
    const drill = state({ categoryId: CAT, dateFrom: '2026-11-01', dateTo: '2026-11-30', currency: 'USD' })
    expect(isPureCategoryDrill(drill)).toBe(true)
    expect(isPureCategoryDrill({ ...drill, subcategoryId: SUB })).toBe(true)
    expect(isPureCategoryDrill({ ...drill, type: 'expense' })).toBe(false)
    expect(isPureCategoryDrill({ ...drill, shared: true })).toBe(false)
    expect(isPureCategoryDrill({ ...drill, query: 'coto' })).toBe(false)
    expect(isPureCategoryDrill({ ...drill, dateTo: '2026-11-15' })).toBe(false)
  })

  it('dates are a filter, also when they cover one whole month: no empty-month variant', () => {
    const month = state({ dateFrom: '2026-11-01', dateTo: '2026-11-30' })
    expect(emptyVariant(month)).toBe('filter')
    expect(emptyVariant({ ...month, dateTo: '2026-11-15' })).toBe('filter')
    expect(emptyVariant(state())).toBe('none')
  })

  it('a search alone is the search variant; the lens is no filter', () => {
    expect(emptyVariant(state({ query: 'coto' }))).toBe('search')
    expect(emptyVariant(state({ currency: 'USD' }), { currencyIsLens: true })).toBe('none')
  })

  it('the empty state clears the dates with the other filters and the search', () => {
    const month = { dateFrom: '2026-11-01', dateTo: '2026-11-30' }
    expect(clearEmptyState(state(month))).toEqual(state())
    expect(clearEmptyState(state({ ...month, query: 'coto' }))).toEqual(state())
    expect(clearEmptyState(state({ query: 'coto' }))).toEqual(state())
    expect(
      clearEmptyState(state({ currency: 'USD', type: 'income' }), { currencyIsLens: true }),
    ).toEqual(state({ currency: 'USD' }))
  })

  it('the running balance survives the currency and the dates, not a filter or a search', () => {
    expect(filtersSkipRows(state({ currency: 'USD', dateFrom: '2026-11-01' }))).toBe(false)
    expect(filtersSkipRows(state({ type: 'expense' }))).toBe(true)
    expect(filtersSkipRows(state({ query: 'coto' }))).toBe(true)
  })
})

describe('movementMatchesFilters', () => {
  const tx = (over: Partial<TransactionWithDetails>): TransactionWithDetails =>
    ({
      id: 'tx-1',
      user_id: 'me',
      date: '2026-11-10',
      created_at: '2026-11-10T12:00:00Z',
      type: 'expense',
      amount: 1000,
      currency_code: 'ARS',
      description: 'Coto',
      account_id: ACC,
      category_id: CAT,
      subcategory_id: null,
      is_parent: false,
      is_shared: false,
      category: null,
      subcategory: null,
      destination_account: null,
      source_account: null,
      period_payments: [],
      ...over,
    }) as unknown as TransactionWithDetails

  const ctx = { accountId: ACC, lens: null }

  it('«Sin subcategoría» keeps only the rows of the category without one', () => {
    const none = state({ categoryId: CAT, subcategoryId: SUBCATEGORY_NONE_MARKER })
    expect(movementMatchesFilters(toFinancialMovement(tx({})), none, ctx)).toBe(true)
    expect(movementMatchesFilters(toFinancialMovement(tx({ subcategory_id: SUB })), none, ctx)).toBe(false)
  })

  it('the lens keeps a same-account exchange in both ledgers', () => {
    const exchange = toFinancialMovement(
      tx({
        type: 'exchange',
        amount: 100000,
        currency_code: 'ARS',
        destination_amount: 100,
        destination_currency: 'USD',
        transfer_destination_account_id: ACC,
        category_id: null,
      } as Partial<TransactionWithDetails>),
    )
    expect(exchange.kind).toBe('exchange')
    expect(movementMatchesFilters(exchange, state(), { accountId: ACC, lens: 'ARS' })).toBe(true)
    expect(movementMatchesFilters(exchange, state(), { accountId: ACC, lens: 'USD' })).toBe(true)
    // A plain ARS expense is only in the ARS ledger.
    const expense = toFinancialMovement(tx({}))
    expect(movementMatchesFilters(expense, state(), { accountId: ACC, lens: 'USD' })).toBe(false)
  })

  it('matches a trimmed search', () => {
    const m = toFinancialMovement(tx({}))
    expect(movementMatchesFilters(m, state({ query: '  coto ' }), ctx)).toBe(true)
    expect(movementMatchesFilters(m, state({ query: 'jumbo' }), ctx)).toBe(false)
  })

  it('honours the dates and the amounts', () => {
    const m = toFinancialMovement(tx({}))
    expect(movementMatchesFilters(m, state({ dateFrom: '2026-11-11' }), ctx)).toBe(false)
    expect(movementMatchesFilters(m, state({ amountMin: 500, amountMax: 1500 }), ctx)).toBe(true)
    expect(movementMatchesFilters(m, state({ amountMax: 500 }), ctx)).toBe(false)
  })
})
