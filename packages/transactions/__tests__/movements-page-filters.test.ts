import { describe, expect, it } from 'vitest'
import { toMovementsPageFilters } from '../src/filters'

// Spec `transactions` — «El filtro «Compartido» acota la lista a los movimientos
// del hogar» and the «Compartido» precedence over the hide-shared preference.

describe('toMovementsPageFilters', () => {
  it('resolves the month into its date range', () => {
    const p = toMovementsPageFilters({ month: '2026-11' })
    expect(p.from).toBe('2026-11-01')
    expect(p.to).toBe('2026-11-30')
  })

  it('sends onlyShared and paidBy together', () => {
    const p = toMovementsPageFilters({ month: '2026-11', onlyShared: true, paidBy: 'other' })
    expect(p.onlyShared).toBe(true)
    expect(p.paidBy).toBe('other')
  })

  it('never sends paidBy without onlyShared', () => {
    expect(toMovementsPageFilters({ paidBy: 'me' }).paidBy).toBeUndefined()
  })

  it('drops the hide-shared preference while «Compartido» is on', () => {
    const p = toMovementsPageFilters({ excludeShared: true, onlyShared: true })
    expect(p.excludeShared).toBeUndefined()
    expect(p.onlyShared).toBe(true)
  })

  it('keeps the hide-shared preference otherwise', () => {
    expect(toMovementsPageFilters({ excludeShared: true }).excludeShared).toBe(true)
  })
})

describe('toMovementsPageFilters — «Pagado con» and Recurrencia', () => {
  it('sends accountIds, and reads the legacy accountId as an array of one', () => {
    expect(toMovementsPageFilters({ accountIds: ['a', 'b'] }).accountIds).toEqual(['a', 'b'])
    expect(toMovementsPageFilters({ accountId: 'a' }).accountIds).toEqual(['a'])
    expect(toMovementsPageFilters({}).accountIds).toBeUndefined()
    expect(toMovementsPageFilters({ accountId: 'a' })).not.toHaveProperty('accountId')
  })

  it('sends recurringOnly only when on', () => {
    expect(toMovementsPageFilters({ recurringOnly: true }).recurringOnly).toBe(true)
    expect(toMovementsPageFilters({ recurringOnly: false }).recurringOnly).toBeUndefined()
  })
})
