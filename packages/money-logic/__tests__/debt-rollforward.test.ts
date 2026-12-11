import { describe, expect, it } from 'vitest'
import {
  householdDebtRollforward,
  type DebtSettlement,
  type PairwiseDebt,
  type ProjectableSplit,
} from '../src/shared'

const A = 'user-a'
const B = 'user-b'

/** December 2026 is the month under test; the 10th is "today". */
const MONTH = '2026-12'
const ASOF = '2026-12-10'

/** A's share of a shared movement, signed: positive = A is owed. */
const forA = (d: PairwiseDebt): number =>
  d.kind === 'settled' ? 0 : d.to === A ? d.amount : -d.amount

/** A split of an expense A paid and B owes a share of. */
const paidByA = (o: Partial<ProjectableSplit>): ProjectableSplit => ({
  currencyCode: 'ARS',
  memberId: B,
  movementOwnerId: A,
  movementKind: 'expense',
  amountAssigned: 0,
  gateDueDate: null,
  receivedAt: null,
  cancelledAt: null,
  transactionId: 'tx',
  label: 'gasto compartido',
  date: '2026-11-15',
  ...o,
})

const settlement = (o: Partial<DebtSettlement>): DebtSettlement => ({
  currencyCode: 'ARS',
  payerId: B,
  receiverId: A,
  amount: 0,
  counts: true,
  date: '2026-12-05',
  ...o,
})

const roll = (
  splits: ProjectableSplit[],
  settlements: DebtSettlement[],
  currency: 'ARS' | 'USD' = 'ARS',
) => householdDebtRollforward(splits, settlements, currency, MONTH, ASOF, A, B)

describe('householdDebtRollforward', () => {
  it('splits the balance into what was already owed and what the month moved', () => {
    const r = roll(
      [
        paidByA({ amountAssigned: 100, date: '2026-11-15' }),
        paidByA({ amountAssigned: 40, date: '2026-12-05' }),
      ],
      [],
    )

    expect(r.opening).toEqual({ kind: 'owes', from: B, to: A, amount: 100 })
    expect(r.month).toEqual({ kind: 'owes', from: B, to: A, amount: 40 })
    expect(r.closing).toEqual({ kind: 'owes', from: B, to: A, amount: 140 })
  })

  // The scenario the naive path gets wrong: asking for the debt at a past date
  // would subtract December's payment from November's balance and report that
  // they had been square all along.
  it('a payment made this month does not erase the debt that stood last month', () => {
    const r = roll(
      [paidByA({ amountAssigned: 100, date: '2026-11-15' })],
      [settlement({ amount: 100, date: '2026-12-05' })],
    )

    expect(r.opening).toEqual({ kind: 'owes', from: B, to: A, amount: 100 })
    expect(r.closing).toEqual({ kind: 'settled' })
    // The month moved the needle the OTHER way — which is why each line carries
    // its own direction.
    expect(r.month).toEqual({ kind: 'owes', from: A, to: B, amount: 100 })
  })

  it('the month is the difference, so the three figures always close', () => {
    const r = roll(
      [
        paidByA({ amountAssigned: 250, date: '2026-09-02' }),
        paidByA({ amountAssigned: 80, date: '2026-11-28' }),
        paidByA({ amountAssigned: 33.33, date: '2026-12-01' }),
        paidByA({ amountAssigned: 70, movementOwnerId: B, memberId: A, date: '2026-12-07' }),
      ],
      [settlement({ amount: 120, date: '2026-10-11' }), settlement({ amount: 45, date: '2026-12-03' })],
    )

    expect(forA(r.opening) + forA(r.month)).toBeCloseTo(forA(r.closing), 10)
  })

  it('decomposes each currency on its own', () => {
    const splits = [
      paidByA({ amountAssigned: 100, date: '2026-11-15' }),
      paidByA({ amountAssigned: 30, date: '2026-12-02', currencyCode: 'USD' }),
    ]

    expect(roll(splits, []).month).toEqual({ kind: 'settled' })
    expect(roll(splits, [], 'USD').opening).toEqual({ kind: 'settled' })
    expect(roll(splits, [], 'USD').month).toEqual({ kind: 'owes', from: B, to: A, amount: 30 })
  })

  it('a card instalment lands in the month its statement falls due', () => {
    // Bought in October, due in December: it is not in the opening balance even
    // though the purchase is older than the month.
    const r = roll([paidByA({ amountAssigned: 60, date: '2026-10-05', gateDueDate: '2026-12-10' })], [])

    expect(r.opening).toEqual({ kind: 'settled' })
    expect(r.month).toEqual({ kind: 'owes', from: B, to: A, amount: 60 })
  })

  it('a cash expense lands in the month of its own date', () => {
    const r = roll([paidByA({ amountAssigned: 90, date: '2026-11-20' })], [])

    expect(r.opening).toEqual({ kind: 'owes', from: B, to: A, amount: 90 })
    expect(r.month).toEqual({ kind: 'settled' })
  })

  it('a reimbursement lands in the month it was received, not the month it was recorded', () => {
    const r = roll(
      [
        paidByA({ amountAssigned: 100, date: '2026-11-10' }),
        paidByA({
          amountAssigned: 100,
          movementKind: 'reimbursement',
          date: '2026-11-10',
          receivedAt: '2026-12-03',
        }),
      ],
      [],
    )

    expect(r.opening).toEqual({ kind: 'owes', from: B, to: A, amount: 100 })
    expect(r.month).toEqual({ kind: 'owes', from: A, to: B, amount: 100 })
    expect(r.closing).toEqual({ kind: 'settled' })
  })
})
