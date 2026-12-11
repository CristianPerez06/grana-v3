import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatARS, formatUSD } from '@grana/i18n-messages'

// Hermes on iOS rounds a trailing .5 to even inside Intl, while V8 (web, and
// this test runner) rounds it away from zero. The formatter must hand Intl a
// number with nothing left to round, so both engines print the same amount.
// Spying on `format` checks what Intl receives, whatever engine runs the test.
describe('money formatting hands Intl an already-rounded number', () => {
  afterEach(() => vi.restoreAllMocks())

  const RealNumberFormat = Intl.NumberFormat
  const received = (run: () => void): number[] => {
    const calls: number[] = []
    vi.spyOn(Intl, 'NumberFormat').mockImplementation(((
      ...args: ConstructorParameters<typeof Intl.NumberFormat>
    ) => {
      const real = new RealNumberFormat(...args)
      return {
        format: (n: number) => {
          calls.push(n)
          return real.format(n)
        },
      }
    }) as unknown as typeof Intl.NumberFormat)
    run()
    return calls
  }

  it('half of an odd peso debt rounds up, as on web (15996.5 → 15997)', () => {
    expect(received(() => formatARS(15996.5))).toEqual([15997])
    expect(formatARS(15996.5)).toBe(formatARS(15997))
  })

  it('rounds half away from zero on negatives too', () => {
    expect(received(() => formatARS(-2.5))).toEqual([-3])
  })

  it('cents round half up without float error (1.005 → 1.01)', () => {
    expect(received(() => formatUSD(1.005))).toEqual([1.01])
    expect(received(() => formatARS(2.345, true))).toEqual([2.35])
  })

  it('keeps tiny values that print in exponent form', () => {
    expect(received(() => formatUSD(1e-7))).toEqual([0])
  })
})
