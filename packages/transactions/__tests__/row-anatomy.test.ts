import { describe, expect, it } from 'vitest'
import {
  rowHasCardBadge,
  rowIsCardPending,
  rowIsFuture,
  rowTitleAndTaxonomy,
  rowTone,
} from '../src/row-anatomy'
import type { FinancialMovement } from '../src/movements'

const base = {
  description: null,
  adjustmentTitle: null,
  isCategorized: true,
  categoryLabel: 'Comida',
  subcategoryLabel: 'Supermercado',
  typeLabel: 'Gasto',
}

const movement = (over: Partial<FinancialMovement>): FinancialMovement =>
  ({ kind: 'expense', date: '2026-12-10', account_type: 'bank', card_status: null, ...over }) as FinancialMovement

describe('rowTitleAndTaxonomy', () => {
  it('uses the description as title and the subcategory as taxonomy', () => {
    expect(rowTitleAndTaxonomy({ ...base, description: 'Coto' })).toEqual({
      title: 'Coto',
      taxonomy: 'Supermercado',
    })
  })
  it('falls back to the category when there is no subcategory', () => {
    expect(
      rowTitleAndTaxonomy({ ...base, description: 'Coto', subcategoryLabel: null }),
    ).toEqual({ title: 'Coto', taxonomy: 'Comida' })
  })
  it('without description the subcategory is the title and the category the subtitle', () => {
    expect(rowTitleAndTaxonomy(base)).toEqual({ title: 'Supermercado', taxonomy: 'Comida' })
    expect(rowTitleAndTaxonomy({ ...base, subcategoryLabel: null })).toEqual({
      title: 'Comida',
      taxonomy: null,
    })
  })
  it('structure movements fall back to the type name', () => {
    expect(rowTitleAndTaxonomy({ ...base, isCategorized: false })).toEqual({
      title: 'Gasto',
      taxonomy: null,
    })
  })
  it('an adjustment keeps its own title', () => {
    expect(
      rowTitleAndTaxonomy({ ...base, isCategorized: false, adjustmentTitle: 'Saldar deuda' }).title,
    ).toBe('Saldar deuda')
  })
})

describe('row marks', () => {
  it('a credit-card charge carries the card badge; a statement payment does not', () => {
    expect(rowHasCardBadge(movement({ account_type: 'credit' }))).toBe(true)
    expect(rowHasCardBadge(movement({ kind: 'installment_purchase', account_type: null }))).toBe(true)
    expect(rowHasCardBadge(movement({ kind: 'card_payment', account_type: 'credit' }))).toBe(false)
    expect(rowHasCardBadge(movement({ account_type: 'bank' }))).toBe(false)
  })
  it('future is strictly after today', () => {
    expect(rowIsFuture(movement({ date: '2026-12-19' }), '2026-12-18')).toBe(true)
    expect(rowIsFuture(movement({ date: '2026-12-18' }), '2026-12-18')).toBe(false)
    expect(rowIsFuture(movement({ date: '2026-12-19' }), null)).toBe(false)
  })
  it('a pending card charge is marked', () => {
    expect(rowIsCardPending(movement({ card_status: 'pending' }))).toBe(true)
    expect(rowIsCardPending(movement({ card_status: 'paid' }))).toBe(false)
  })
})

describe('rowTone', () => {
  it('a future expense reads neutral', () => {
    expect(rowTone('expense', '-', false, true)).toBe('neutral')
    expect(rowTone('expense', '-', false, false)).toBe('expense')
  })
  it('a pending reimbursement stays pending even in the future', () => {
    expect(rowTone('reimbursement', '+', true, true)).toBe('pending')
  })
})
