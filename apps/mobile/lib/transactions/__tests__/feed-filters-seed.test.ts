import { describe, expect, it } from 'vitest'
import { parseActivityParams } from '@grana/transactions'
import {
  activeFilterCount,
  adaptFiltersForQuery,
  isPureCategoryDrill,
  seedFeedFilters,
  setShared,
} from '../feed-filters'

const CAT = '11111111-1111-4111-8111-111111111111'

describe('seedFeedFilters', () => {
  it('starts on the current month with nothing narrowed when no params arrive', () => {
    const seeded = seedFeedFilters(parseActivityParams({}), '2026-12')
    expect(seeded.month).toBe('2026-12')
    expect(activeFilterCount(seeded)).toBe(0)
  })

  it('seeds the dashboard breakdown entry: month, category and currency', () => {
    const seeded = seedFeedFilters(
      parseActivityParams({ month: '2026-11', category: CAT, currency: 'USD' }),
      '2026-12',
    )
    expect(seeded).toMatchObject({ month: '2026-11', categoryId: CAT, currency: 'USD' })
    expect(isPureCategoryDrill(seeded)).toBe(true)
  })

  it('seeds the Hogar entry: Compartido on, projected as onlyShared', () => {
    const seeded = seedFeedFilters(parseActivityParams({ month: '2026-11', shared: '1' }), '2026-12')
    expect(seeded.shared).toBe(true)
    expect(adaptFiltersForQuery(seeded)).toMatchObject({ month: '2026-11', onlyShared: true })
    expect(activeFilterCount(seeded)).toBe(1)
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
