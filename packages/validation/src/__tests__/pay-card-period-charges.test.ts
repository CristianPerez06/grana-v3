import { describe, expect, it } from 'vitest'
import { payCardPeriodSchema } from '../credit-cards'

const PERIOD = '11111111-1111-4111-8111-111111111111'
const ARS_ACCOUNT = '22222222-2222-4222-8222-222222222222'
const USD_ACCOUNT = '33333333-3333-4333-8333-333333333333'

const pesified = [
  {
    payment_account_id: ARS_ACCOUNT,
    payment_date: '2026-12-03',
    allocations: [
      { settles_currency: 'ARS', settles_amount: 33808.87 },
      { settles_currency: 'USD', settles_amount: 7.01, fx_rate_to_ars: 1649 },
    ],
  },
]

const dollarsWithDollars = [
  {
    payment_account_id: ARS_ACCOUNT,
    payment_date: '2026-12-03',
    allocations: [{ settles_currency: 'ARS', settles_amount: 27884.06 }],
  },
  {
    payment_account_id: USD_ACCOUNT,
    payment_date: '2026-12-03',
    allocations: [{ settles_currency: 'USD', settles_amount: 7.01 }],
  },
]

function input(overrides: Record<string, unknown>) {
  return {
    period_id: PERIOD,
    payments: pesified,
    next_end_date: '2026-12-23',
    next_due_date: '2027-01-04',
    ...overrides,
  }
}

async function errorOf(value: unknown): Promise<string | null> {
  try {
    await payCardPeriodSchema.validate(value)
    return null
  } catch (e) {
    return (e as Error).message
  }
}

describe('payCardPeriodSchema · statement taxes', () => {
  it('accepts the five taxes of the BBVA case with their base', async () => {
    expect(
      await errorOf(
        input({
          usd_tax_base: 10932.09,
          charges: [
            { kind: 'stamp_ars', amount: 33.76 },
            { kind: 'stamp_usd', amount: 15.6 },
            { kind: 'perception_income_tax', amount: 3279.62 },
            { kind: 'vat_digital_services', amount: 2295.73 },
            { kind: 'perception_gross_income', amount: 327.96 },
          ],
        }),
      ),
    ).toBeNull()
  })

  it('rejects a repeated kind', async () => {
    expect(
      await errorOf(
        input({
          charges: [
            { kind: 'stamp_ars', amount: 10 },
            { kind: 'stamp_ars', amount: 20 },
          ],
        }),
      ),
    ).toBe('duplicate_charge')
  })

  it('rejects an amount of zero or less', async () => {
    expect(await errorOf(input({ charges: [{ kind: 'stamp_ars', amount: 0 }] }))).not.toBeNull()
  })

  it('requires the base when a dollar tax is registered', async () => {
    expect(
      await errorOf(input({ charges: [{ kind: 'perception_income_tax', amount: 3279.62 }] })),
    ).toBe('usd_tax_base_required')
  })

  it('does not require the base for the pesos stamp alone', async () => {
    expect(await errorOf(input({ charges: [{ kind: 'stamp_ars', amount: 27.86 }] }))).toBeNull()
  })

  it('rejects dollar taxes when the dollars are paid with dollars', async () => {
    expect(
      await errorOf(
        input({
          payments: dollarsWithDollars,
          usd_tax_base: 10932.09,
          charges: [{ kind: 'vat_digital_services', amount: 2295.73 }],
        }),
      ),
    ).toBe('usd_charges_with_usd_payment')
  })

  it('accepts the pesos stamp when the dollars are paid with dollars', async () => {
    expect(
      await errorOf(
        input({ payments: dollarsWithDollars, charges: [{ kind: 'stamp_ars', amount: 27.86 }] }),
      ),
    ).toBeNull()
  })
})
