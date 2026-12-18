import { describe, expect, it } from 'vitest'
import {
  detectRecurrenceSuggestions,
  type ExistingRuleStream,
  type SuggestionMovement,
} from '../suggestions'

const ACCOUNT_A = '11111111-1111-1111-1111-111111111111'
const ACCOUNT_B = '22222222-2222-2222-2222-222222222222'
const CATEGORY_X = '33333333-3333-3333-3333-333333333333'
const CATEGORY_Y = '44444444-4444-4444-4444-444444444444'

function makeMovement(
  overrides: Partial<SuggestionMovement> & { date: string },
): SuggestionMovement {
  return {
    id: overrides.date + Math.random(),
    type: 'expense',
    account_id: ACCOUNT_A,
    destination_account_id: null,
    category_id: CATEGORY_X,
    currency_code: 'ARS',
    amount: 10000,
    description: 'Netflix',
    ...overrides,
  }
}

function makeRule(overrides: Partial<ExistingRuleStream> = {}): ExistingRuleStream {
  return {
    movement_type: 'expense',
    account_id: ACCOUNT_A,
    destination_account_id: null,
    category_id: CATEGORY_X,
    currency_code: 'ARS',
    description: 'Netflix',
    amount: 10000,
    ...overrides,
  }
}

function makeTransfer(date: string, destination: string | null): SuggestionMovement {
  return {
    id: date,
    type: 'transfer',
    account_id: ACCOUNT_A,
    destination_account_id: destination,
    category_id: null,
    currency_code: 'ARS',
    amount: 50000,
    date,
    description: 'Ahorro',
  }
}

describe('detectRecurrenceSuggestions', () => {
  it('returns empty when there are fewer than 3 movements', () => {
    const result = detectRecurrenceSuggestions(
      [makeMovement({ date: '2026-04-01' }), makeMovement({ date: '2026-05-01' })],
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })

  it('detects a monthly pattern with 3+ consistent gaps', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-02-15', amount: 10000 }),
        makeMovement({ date: '2026-03-15', amount: 10500 }),
        makeMovement({ date: '2026-04-15', amount: 11000 }),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].frequency).toBe('monthly')
    expect(result[0].account_id).toBe(ACCOUNT_A)
    expect(result[0].category_id).toBe(CATEGORY_X)
    expect(result[0].currency_code).toBe('ARS')
    expect(result[0].amount).toBe(10500) // median
    expect(result[0].occurrence_count).toBe(3)
    expect(result[0].start_date).toBe('2026-04-15')
    expect(result[0].description).toBe('Netflix')
  })

  it('detects a weekly pattern', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-04-01' }),
        makeMovement({ date: '2026-04-08' }),
        makeMovement({ date: '2026-04-15' }),
        makeMovement({ date: '2026-04-22' }),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].frequency).toBe('weekly')
    expect(result[0].occurrence_count).toBe(4)
  })

  it('reads a weekly habit as weekly, not as monthly by skipping weeks', () => {
    const dates = [
      '2026-02-02', '2026-02-09', '2026-02-16', '2026-02-23', '2026-03-02',
      '2026-03-09', '2026-03-16', '2026-03-23', '2026-03-30',
    ]
    const result = detectRecurrenceSuggestions(
      dates.map((date) => makeMovement({ date, description: 'Verdulería' })),
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].frequency).toBe('weekly')
    expect(result[0].occurrence_count).toBe(9)
  })

  it('detects a biweekly pattern', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-03-01' }),
        makeMovement({ date: '2026-03-15' }),
        makeMovement({ date: '2026-03-29' }),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].frequency).toBe('biweekly')
  })

  it('ignores patterns whose gaps do not match any frequency', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-04-01' }),
        makeMovement({ date: '2026-04-04' }),
        makeMovement({ date: '2026-04-10' }),
      ],
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })

  // Spec scenario «Dos apariciones en el mismo período cuentan como una».
  it('counts two appearances in the same period as one', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-04-02', description: 'Verdulería' }),
        makeMovement({ date: '2026-04-04', description: 'Verdulería' }),
        makeMovement({ date: '2026-04-30', description: 'Verdulería' }),
      ],
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })

  // Spec scenario «Un gasto único no se sugiere aunque su categoría tenga movimiento».
  it('never suggests a one-off expense because its category is busy', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-03-01', description: 'Rappi', amount: 15000 }),
        makeMovement({ date: '2026-03-29', description: 'Café', amount: 5000 }),
        makeMovement({ date: '2026-04-27', description: 'Súper', amount: 40000 }),
        makeMovement({ date: '2026-05-25', description: 'Moneda Japonesa', amount: 30000 }),
      ],
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })

  // Spec scenario «La descripción se compara sin mayúsculas, tildes ni espacios».
  it('compares descriptions without case, accents or extra spaces', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-04-01', description: 'Café Martínez' }),
        makeMovement({ date: '2026-04-08', description: 'cafe martinez' }),
        makeMovement({ date: '2026-04-15', description: ' CAFE  MARTINEZ ' }),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].occurrence_count).toBe(3)
    expect(result[0].description).toBe(' CAFE  MARTINEZ ')
  })

  // Spec scenario «Movimientos sin descripción no son evidencia».
  it('does not use movements without a description as evidence', () => {
    const result = detectRecurrenceSuggestions(
      ['2026-01-15', '2026-02-15', '2026-03-15', '2026-04-15', '2026-05-15'].map((date) =>
        makeMovement({ date, description: null }),
      ),
      new Set(),
      [],
    )
    expect(result).toEqual([])

    const tooShort = detectRecurrenceSuggestions(
      ['2026-02-15', '2026-03-15', '2026-04-15'].map((date) =>
        makeMovement({ date, description: ' x ' }),
      ),
      new Set(),
      [],
    )
    expect(tooShort).toEqual([])
  })

  // Spec scenario «Un monto muy distinto no cuenta».
  it('drops an amount far from the usual one, and with it the pattern', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-01-10', description: 'Gimnasio', amount: 20000 }),
        makeMovement({ date: '2026-02-10', description: 'Gimnasio', amount: 21000 }),
        makeMovement({ date: '2026-03-10', description: 'Gimnasio', amount: 60000 }),
      ],
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })

  it('proposes the median of the amounts that count', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-01-15', amount: 10000 }),
        makeMovement({ date: '2026-02-15', amount: 11000 }),
        makeMovement({ date: '2026-03-15', amount: 12000 }),
        makeMovement({ date: '2026-04-15', amount: 999999 }),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].amount).toBe(11000)
    expect(result[0].occurrence_count).toBe(3)
  })

  it('keeps patterns with different descriptions apart within one category', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-02-01', description: 'Netflix' }),
        makeMovement({ date: '2026-03-01', description: 'Netflix' }),
        makeMovement({ date: '2026-04-01', description: 'Netflix' }),
        makeMovement({ date: '2026-02-10', description: 'Spotify', amount: 4000 }),
        makeMovement({ date: '2026-03-10', description: 'Spotify', amount: 4000 }),
        makeMovement({ date: '2026-04-10', description: 'Spotify', amount: 4000 }),
      ],
      new Set(),
      [],
    )
    expect(result.map((s) => s.description).sort()).toEqual(['Netflix', 'Spotify'])
  })

  it('separates patterns by category and by currency', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-02-15', category_id: CATEGORY_X }),
        makeMovement({ date: '2026-03-15', category_id: CATEGORY_X }),
        makeMovement({ date: '2026-04-15', category_id: CATEGORY_Y }),
        makeMovement({ date: '2026-02-15', currency_code: 'USD' }),
        makeMovement({ date: '2026-03-15', currency_code: 'USD' }),
        makeMovement({ date: '2026-04-15', currency_code: 'USD' }),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].currency_code).toBe('USD')
  })

  it('excludes a pattern whose fingerprint was dismissed', () => {
    const movements = [
      makeMovement({ date: '2026-02-15' }),
      makeMovement({ date: '2026-03-15' }),
      makeMovement({ date: '2026-04-15' }),
    ]
    const [first] = detectRecurrenceSuggestions(movements, new Set(), [])
    expect(first.fingerprint.startsWith('v2|')).toBe(true)
    expect(detectRecurrenceSuggestions(movements, new Set([first.fingerprint]), [])).toEqual([])
  })

  // Spec scenario «Un patrón descartado no vuelve con otra frecuencia».
  it('keeps a dismissed pattern silent in any other frequency', () => {
    const weekly = ['2026-03-02', '2026-03-09', '2026-03-16'].map((date) =>
      makeMovement({ date, description: 'Verdulería' }),
    )
    const [first] = detectRecurrenceSuggestions(weekly, new Set(), [])
    expect(first.frequency).toBe('weekly')

    const biweekly = ['2026-04-06', '2026-04-20', '2026-05-04', '2026-05-18'].map((date) =>
      makeMovement({ date, description: 'verduleria' }),
    )
    expect(detectRecurrenceSuggestions(biweekly, new Set(), [])[0].frequency).toBe('biweekly')
    expect(detectRecurrenceSuggestions(biweekly, new Set([first.fingerprint]), [])).toEqual([])
  })

  // Spec scenario «Lo descartado antes de este cambio sigue silenciado».
  it('reads a dismissal from before descriptions as silencing the whole category', () => {
    const legacy = `expense|${ACCOUNT_A}|cat:${CATEGORY_X}|ARS|monthly`
    const result = detectRecurrenceSuggestions(
      [
        ...['2026-02-01', '2026-03-01', '2026-04-01'].map((date) =>
          makeMovement({ date, description: 'Netflix' }),
        ),
        ...['2026-04-01', '2026-04-08', '2026-04-15'].map((date) =>
          makeMovement({ date, description: 'Verdulería' }),
        ),
        ...['2026-02-01', '2026-03-01', '2026-04-01'].map((date) =>
          makeMovement({ date, currency_code: 'USD' }),
        ),
      ],
      new Set([legacy]),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].currency_code).toBe('USD')
  })

  // Spec scenario «Una regla silencia solo su propio pago».
  it('lets a rule silence only its own payment', () => {
    const movements = [
      ...['2026-02-05', '2026-03-05', '2026-04-05'].map((date) =>
        makeMovement({ date, description: 'Netflix', amount: 11000 }),
      ),
      ...['2026-02-10', '2026-03-10', '2026-04-10'].map((date) =>
        makeMovement({ date, description: 'Spotify', amount: 4000 }),
      ),
    ]
    const result = detectRecurrenceSuggestions(movements, new Set(), [
      makeRule({ description: 'Netflix', amount: 11000 }),
    ])
    expect(result.map((s) => s.description)).toEqual(['Spotify'])
  })

  it('lets a rule with another name silence a pattern with a similar amount', () => {
    const result = detectRecurrenceSuggestions(
      ['2026-02-05', '2026-03-05', '2026-04-05'].map((date) =>
        makeMovement({ date, description: 'NETFLIX.COM', amount: 11000 }),
      ),
      new Set(),
      [makeRule({ description: 'Netflix', amount: 10500 })],
    )
    expect(result).toEqual([])
  })

  it('sorts suggestions by occurrence count (more frequent first)', () => {
    const result = detectRecurrenceSuggestions(
      [
        makeMovement({ date: '2026-02-15', category_id: CATEGORY_X }),
        makeMovement({ date: '2026-03-15', category_id: CATEGORY_X }),
        makeMovement({ date: '2026-04-15', category_id: CATEGORY_X }),
        ...['2026-04-01', '2026-04-08', '2026-04-15', '2026-04-22', '2026-04-29'].map((date) =>
          makeMovement({ date, category_id: CATEGORY_Y }),
        ),
      ],
      new Set(),
      [],
    )
    expect(result).toHaveLength(2)
    expect(result[0].category_id).toBe(CATEGORY_Y)
    expect(result[1].category_id).toBe(CATEGORY_X)
  })

  it('detects transfer patterns via destination account, not category', () => {
    const result = detectRecurrenceSuggestions(
      ['2026-02-15', '2026-03-15', '2026-04-15'].map((date) => makeTransfer(date, ACCOUNT_B)),
      new Set(),
      [],
    )
    expect(result).toHaveLength(1)
    expect(result[0].movement_type).toBe('transfer')
    expect(result[0].destination_account_id).toBe(ACCOUNT_B)
    expect(result[0].frequency).toBe('monthly')
  })

  it('skips income/expense movements without category_id', () => {
    const result = detectRecurrenceSuggestions(
      ['2026-02-15', '2026-03-15', '2026-04-15'].map((date) =>
        makeMovement({ date, category_id: null }),
      ),
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })

  it('skips transfers without destination_account_id', () => {
    const result = detectRecurrenceSuggestions(
      ['2026-02-15', '2026-03-15', '2026-04-15'].map((date) => makeTransfer(date, null)),
      new Set(),
      [],
    )
    expect(result).toEqual([])
  })
})
