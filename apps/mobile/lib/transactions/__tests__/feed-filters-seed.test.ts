import { describe, expect, it } from 'vitest'
import { parseActivityParams } from '@grana/transactions'
import {
  activeFilterCount,
  adaptFiltersForQuery,
  clearFiltersAndSearch,
  drillMonth,
  isPureCategoryDrill,
  seedFeedFilters,
  setShared,
} from '../feed-filters'

const CAT = '11111111-1111-4111-8111-111111111111'

describe('seedFeedFilters', () => {
  it('starts with Desde/Hasta on the current month and nothing else when no params arrive', () => {
    const seeded = seedFeedFilters(parseActivityParams({}), '2026-12')
    expect(seeded).toMatchObject({ dateFrom: '2026-12-01', dateTo: '2026-12-31' })
    // The dates are a filter like the rest: they count and show a chip.
    expect(activeFilterCount(seeded)).toBe(1)
    expect(adaptFiltersForQuery(seeded)).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('seeds the dashboard breakdown entry: month, category and currency', () => {
    const seeded = seedFeedFilters(
      parseActivityParams({ month: '2026-11', category: CAT, currency: 'USD' }),
      '2026-12',
    )
    expect(seeded).toMatchObject({
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      categoryId: CAT,
      currency: 'USD',
    })
    expect(isPureCategoryDrill(seeded)).toBe(true)
    expect(drillMonth(seeded)).toBe('2026-11')
  })

  it('seeds the Hogar entry: Compartido on, projected as onlyShared', () => {
    const seeded = seedFeedFilters(parseActivityParams({ month: '2026-11', shared: '1' }), '2026-12')
    expect(seeded.shared).toBe(true)
    expect(adaptFiltersForQuery(seeded)).toMatchObject({ from: '2026-11-01', to: '2026-11-30', onlyShared: true })
    expect(activeFilterCount(seeded)).toBe(2)
  })

  it('drops «Pagó» without «Compartido»', () => {
    const seeded = seedFeedFilters(parseActivityParams({ paidBy: 'me' }), '2026-12')
    expect(seeded.paidBy).toBeNull()
  })
})

describe('setShared', () => {
  it('turning Compartido off takes Pagó with it', () => {
    const on = { ...seedFeedFilters(parseActivityParams({ shared: '1', paidBy: 'other' }), '2026-12') }
    expect(adaptFiltersForQuery(on).paidBy).toBe('other')
    const off = setShared(on, false)
    expect(off.paidBy).toBeNull()
    expect(adaptFiltersForQuery(off).onlyShared).toBeUndefined()
  })

  it('a category with Compartido on is not a pure drill', () => {
    const seeded = seedFeedFilters(parseActivityParams({ category: CAT, shared: '1' }), '2026-12')
    expect(isPureCategoryDrill(seeded)).toBe(false)
  })
})

describe('Actividad dates', () => {
  it('a partial month leaves the drill', () => {
    const seeded = seedFeedFilters(parseActivityParams({ month: '2026-11', category: CAT }), '2026-12')
    const partial = { ...seeded, dateTo: '2026-11-15' }
    expect(isPureCategoryDrill(partial)).toBe(false)
    expect(adaptFiltersForQuery(partial)).toMatchObject({ from: '2026-11-01', to: '2026-11-15' })
  })

  it('without dates the feed has no date limit', () => {
    const cleared = clearFiltersAndSearch(seedFeedFilters(parseActivityParams({}), '2026-12'))
    const q = adaptFiltersForQuery(cleared)
    expect(q.from).toBeUndefined()
    expect(q.to).toBeUndefined()
    expect(q.month).toBeUndefined()
  })
})

// Spec `transactions` — «El listado global permite mostrar u ocultar los
// movimientos compartidos», now on native too (issue #76).
describe('show/hide shared preference', () => {
  const base = seedFeedFilters(parseActivityParams({}), '2026-12')

  it('shown (the default) leaves the field absent', () => {
    expect(adaptFiltersForQuery(base).excludeShared).toBeUndefined()
    expect(adaptFiltersForQuery(base, { showShared: true }).excludeShared).toBeUndefined()
  })

  it('hidden asks the read to exclude them, without counting as a filter', () => {
    expect(adaptFiltersForQuery(base, { showShared: false }).excludeShared).toBe(true)
    expect(activeFilterCount(base)).toBe(1) // only the dates
  })
})
