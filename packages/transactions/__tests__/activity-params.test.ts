import { describe, expect, it } from 'vitest'
import {
  activityBackHref,
  activityFrom,
  activityHref,
  activityParamsRecord,
  parseActivityParams,
  pruneActivityParams,
} from '../src/activity-params'
import { SUBCATEGORY_NONE_MARKER } from '../src/filters'

// Spec `transactions` — «Actividad abre con los filtros que trae la dirección».
// The codec is what makes the same link open the same view on web and native.

const CAT = '11111111-1111-4111-8111-111111111111'
const SUB = '22222222-2222-4222-8222-222222222222'
const ACC = '33333333-3333-4333-8333-333333333333'

describe('parseActivityParams', () => {
  it('reads every supported filter', () => {
    expect(
      parseActivityParams({
        month: '2026-11',
        currency: 'USD',
        type: 'income',
        category: CAT,
        subcategory: SUB,
        account: ACC,
        shared: '1',
        paidBy: 'other',
      }),
    ).toEqual({
      month: '2026-11',
      currency: 'USD',
      type: 'income',
      categoryId: CAT,
      subcategoryId: SUB,
      accountId: ACC,
      shared: true,
      paidBy: 'other',
    })
  })

  it('drops values that do not parse instead of failing', () => {
    expect(
      parseActivityParams({
        month: '2026-13',
        currency: 'EUR',
        type: 'gasto',
        category: 'not-a-uuid',
        account: '',
        shared: 'yes',
      }),
    ).toEqual({})
  })

  it('drops a subcategory without its category and paidBy without shared', () => {
    expect(parseActivityParams({ subcategory: SUB, paidBy: 'me' })).toEqual({})
  })

  it('accepts the "no subcategory" marker under a category', () => {
    expect(
      parseActivityParams({ category: CAT, subcategory: SUBCATEGORY_NONE_MARKER }),
    ).toEqual({ categoryId: CAT, subcategoryId: SUBCATEGORY_NONE_MARKER })
  })

  it('takes the first value of a repeated key', () => {
    expect(parseActivityParams({ month: ['2026-10', '2026-11'] })).toEqual({ month: '2026-10' })
  })

  it('ignores a paging limit', () => {
    expect(parseActivityParams({ limit: '500' })).toEqual({})
  })
})

describe('activityHref', () => {
  it('is the bare path with no filters', () => {
    expect(activityHref()).toBe('/activity')
    expect(activityHref({})).toBe('/activity')
  })

  it('writes keys in a fixed order regardless of input order', () => {
    expect(activityHref({ shared: true, month: '2026-11' })).toBe('/activity?month=2026-11&shared=1')
  })

  it('round-trips through the parser', () => {
    const params = {
      month: '2026-11',
      currency: 'ARS' as const,
      categoryId: CAT,
      shared: true,
      paidBy: 'me' as const,
    }
    const query = activityHref(params).split('?')[1]
    const raw = Object.fromEntries(new URLSearchParams(query))
    expect(parseActivityParams(raw)).toEqual(params)
  })

  it('never writes an invalid combination', () => {
    expect(activityHref({ paidBy: 'me' })).toBe('/activity')
  })
})

describe('activityParamsRecord', () => {
  it('is the same filters as an object', () => {
    expect(activityParamsRecord({ month: '2026-11', shared: true })).toEqual({
      month: '2026-11',
      shared: '1',
    })
  })
})

describe('activityFrom / activityBackHref', () => {
  it('a detail opened from a filtered Activity goes back to the same filters', () => {
    const from = activityFrom({ month: '2026-11', shared: true })
    expect(from).toBe('activity:month=2026-11&shared=1')
    expect(activityBackHref(from)).toBe('/activity?month=2026-11&shared=1')
  })

  it('without filters goes back to the bare list', () => {
    expect(activityBackHref(activityFrom({}))).toBe('/activity')
  })
})

describe('pruneActivityParams', () => {
  const options = {
    accounts: [{ id: ACC }],
    categories: [{ id: CAT }],
    subcategories: [{ id: SUB }],
  } as unknown as Parameters<typeof pruneActivityParams>[1]

  it('keeps ids that are in the catalog', () => {
    const params = { categoryId: CAT, subcategoryId: SUB, accountId: ACC }
    expect(pruneActivityParams(params, options)).toEqual(params)
  })

  it('drops an unknown category together with its subcategory', () => {
    const other = '44444444-4444-4444-8444-444444444444'
    expect(
      pruneActivityParams({ categoryId: other, subcategoryId: SUB, month: '2026-11' }, options),
    ).toEqual({ month: '2026-11' })
  })

  it('drops an unknown subcategory and account but keeps the rest', () => {
    const other = '44444444-4444-4444-8444-444444444444'
    expect(
      pruneActivityParams({ categoryId: CAT, subcategoryId: other, accountId: other }, options),
    ).toEqual({ categoryId: CAT })
  })
})

describe('uncategorized slice', () => {
  it('accepts the uncategorized sentinel as a category and keeps it through pruning', () => {
    const parsed = parseActivityParams({ category: 'uncategorized', month: '2026-11' })
    expect(parsed.categoryId).toBe('uncategorized')
    expect(
      pruneActivityParams(parsed, { accounts: [], categories: [], subcategories: [] }).categoryId,
    ).toBe('uncategorized')
  })
})
