import { describe, expect, it } from 'vitest'
import type { CurrentAccount, PairwiseDebt } from '@grana/money-logic'
import { nextChangeFrom, pickInitialCurrency } from '../src/queries'

const acc = (debt: PairwiseDebt): CurrentAccount => ({
  currency: 'ARS',
  entries: [],
  equation: { otherSharesYouPaid: 0, yourSharesTheyPaid: 0, reimbursementsAndSettlements: 0, balanceForA: 0 },
  debt,
})
const owes: PairwiseDebt = { kind: 'owes', from: 'b', to: 'a', amount: 10 }
const settled: PairwiseDebt = { kind: 'settled' }

describe('pickInitialCurrency', () => {
  it('opens on dollars when pesos are settled and dollars are not', () => {
    expect(pickInitialCurrency({ ARS: acc(settled), USD: acc(owes) })).toBe('USD')
  })
  it('opens on pesos otherwise', () => {
    expect(pickInitialCurrency({ ARS: acc(owes), USD: acc(owes) })).toBe('ARS')
    expect(pickInitialCurrency({ ARS: acc(settled), USD: acc(settled) })).toBe('ARS')
    expect(pickInitialCurrency({ ARS: acc(owes), USD: acc(settled) })).toBe('ARS')
  })
})

describe('nextChangeFrom', () => {
  it('takes next month when it moves the balance', () => {
    expect(
      nextChangeFrom([
        { month: '2027-01', cumulativeForA: 67_400, deltaForA: 10_000, items: [{ transactionId: 't', label: 'heladera (4/6)', amountForA: 10_000 }] },
      ]),
    ).toEqual({ month: '2027-01', labels: ['heladera (4/6)'], cumulativeForA: 67_400 })
  })
  it('is null when next month moves nothing', () => {
    expect(nextChangeFrom([{ month: '2027-01', cumulativeForA: 5, deltaForA: 0, items: [] }])).toBeNull()
    expect(nextChangeFrom(undefined)).toBeNull()
  })
})
