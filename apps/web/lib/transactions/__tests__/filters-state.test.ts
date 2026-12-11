import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MOVEMENTS_LIMIT,
  MAX_MOVEMENTS_LIMIT,
  MOVEMENTS_LIMIT_STEP,
  emptyFilters,
  setCategory,
} from '@grana/transactions'
import { createInitialView, transactionsViewReducer } from '../filters-state'

// The filter rules themselves are pinned in `@grana/transactions`
// (`movement-filters-state.test.ts`). What is web's own is the wrapper: the page
// size and the show-shared preference kept next to the filters.

const expanded = () => ({
  ...createInitialView(),
  limit: DEFAULT_MOVEMENTS_LIMIT + MOVEMENTS_LIMIT_STEP,
})

describe('transactionsViewReducer', () => {
  it('starts on the first page, with shared movements shown and no filters', () => {
    expect(createInitialView()).toEqual({
      filters: emptyFilters(),
      limit: DEFAULT_MOVEMENTS_LIMIT,
      showShared: true,
    })
  })

  it('a change that moves the query goes back to the first page', () => {
    const state = expanded()
    const next = transactionsViewReducer(state, {
      type: 'apply',
      filters: setCategory(state.filters, 'cat-1'),
    })
    expect(next.filters.categoryId).toBe('cat-1')
    expect(next.limit).toBe(DEFAULT_MOVEMENTS_LIMIT)
  })

  it('a change that leaves the query equal keeps the expanded list', () => {
    const state = expanded()
    const next = transactionsViewReducer(state, {
      type: 'apply',
      filters: { ...state.filters, query: '   ' },
    })
    expect(next.limit).toBe(state.limit)
  })

  it('toggling the show-shared preference restarts pagination; the same value is no change', () => {
    const state = expanded()
    expect(transactionsViewReducer(state, { type: 'setShowShared', value: false })).toMatchObject({
      showShared: false,
      limit: DEFAULT_MOVEMENTS_LIMIT,
    })
    expect(transactionsViewReducer(state, { type: 'setShowShared', value: true })).toBe(state)
  })

  it('«Cargar más» grows the page up to the cap', () => {
    const once = transactionsViewReducer(createInitialView(), { type: 'incrementLimit' })
    expect(once.limit).toBe(DEFAULT_MOVEMENTS_LIMIT + MOVEMENTS_LIMIT_STEP)
    const capped = transactionsViewReducer(
      { ...createInitialView(), limit: MAX_MOVEMENTS_LIMIT },
      { type: 'incrementLimit' },
    )
    expect(capped.limit).toBe(MAX_MOVEMENTS_LIMIT)
  })
})
