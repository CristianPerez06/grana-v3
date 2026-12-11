import { describe, expect, it } from 'vitest'
import { wholeMonthOf } from '../src/filters'

// Spec `transactions` — Actividad's dates name the month when they cover one
// whole; spec `spending-by-category` — the drill reconciles only over one.

describe('wholeMonthOf', () => {
  it('names the month when the dates run from its first to its last day', () => {
    expect(wholeMonthOf('2026-11-01', '2026-11-30')).toBe('2026-11')
    expect(wholeMonthOf('2028-02-01', '2028-02-29')).toBe('2028-02')
  })

  it('is null for a partial month', () => {
    expect(wholeMonthOf('2026-11-01', '2026-11-15')).toBeNull()
    expect(wholeMonthOf('2026-11-02', '2026-11-30')).toBeNull()
  })

  it('is null across months or with a bound missing', () => {
    expect(wholeMonthOf('2026-11-01', '2026-12-31')).toBeNull()
    expect(wholeMonthOf('2026-11-01', null)).toBeNull()
    expect(wholeMonthOf(undefined, '2026-11-30')).toBeNull()
  })
})
