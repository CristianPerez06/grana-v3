import { describe, expect, it } from 'vitest'
import { pesifiedUsdOf } from '../payment-debit-vm'
import type { CardPeriodPaymentDebit } from '../detail-queries'

const debit = (over: Partial<CardPeriodPaymentDebit>): CardPeriodPaymentDebit => ({
  transactionId: 't',
  date: '2026-12-06',
  amount: 45368.36,
  currencyCode: 'ARS',
  accountName: 'CA/CC',
  fxRateToArs: null,
  allocations: [],
  ...over,
})

describe('pesifiedUsdOf', () => {
  it('reconciles the BBVA debit: US$ 7,01 at $ 1.649 are $ 11.559,49 of it', () => {
    expect(
      pesifiedUsdOf(
        debit({
          allocations: [
            { settlesCurrency: 'ARS', settlesAmount: 33808.87, fxRateToArs: null },
            { settlesCurrency: 'USD', settlesAmount: 7.01, fxRateToArs: 1649 },
          ],
        }),
      ),
    ).toEqual({ usd: 7.01, rate: 1649, ars: 11559.49 })
  })

  it('says nothing for a debit that only cancelled pesos', () => {
    expect(
      pesifiedUsdOf(debit({ allocations: [{ settlesCurrency: 'ARS', settlesAmount: 100, fxRateToArs: null }] })),
    ).toBeNull()
  })

  it('says nothing for a dollars debit: nothing was converted', () => {
    expect(
      pesifiedUsdOf(
        debit({
          currencyCode: 'USD',
          amount: 7.01,
          allocations: [{ settlesCurrency: 'USD', settlesAmount: 7.01, fxRateToArs: null }],
        }),
      ),
    ).toBeNull()
  })
})
