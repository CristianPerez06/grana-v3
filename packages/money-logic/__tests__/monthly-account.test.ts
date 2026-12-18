import { describe, expect, it } from 'vitest'
import {
  deriveCurrentAccount,
  deriveMonthlyAccounts,
  householdDebtAt,
  householdDebtRollforward,
  type DebtSettlement,
  type LedgerSettlement,
  type PairwiseDebt,
  type ProjectableSplit,
} from '../src/shared'

const A = 'user-a'
const B = 'user-b'
const MONTH = '2026-12'
const TODAY = '2026-12-16'

const forA = (d: PairwiseDebt): number => (d.kind === 'settled' ? 0 : d.to === A ? d.amount : -d.amount)

let seq = 0
/** A shared expense: `payer` paid it and the other member owes `share`. */
const expense = (payer: string, share: number, date: string, o: Partial<ProjectableSplit> = {}): ProjectableSplit => ({
  currencyCode: 'ARS',
  memberId: payer === A ? B : A,
  movementOwnerId: payer,
  movementKind: 'expense',
  amountAssigned: share,
  gateDueDate: null,
  receivedAt: null,
  cancelledAt: null,
  transactionId: `tx-${++seq}`,
  label: 'gasto compartido',
  date,
  ...o,
})

const payment = (o: Partial<LedgerSettlement> & { id: string }): LedgerSettlement => ({
  currencyCode: 'ARS',
  date: '2026-12-05T15:00:00Z',
  payerId: B,
  receiverId: A,
  amount: 0,
  status: 'completed',
  ...o,
})

const toDebt = (s: LedgerSettlement[]): DebtSettlement[] =>
  s.map((t) => ({
    currencyCode: t.currencyCode,
    payerId: t.payerId,
    receiverId: t.receiverId,
    amount: t.amount,
    counts: true,
    date: t.date,
  }))

const months = (splits: ProjectableSplit[], settlements: LedgerSettlement[]) =>
  deriveMonthlyAccounts(deriveCurrentAccount(splits, settlements, 'ARS', TODAY, A, B).entries, A, MONTH)

/** The sketch's main screen: Ana te debe $57.400. */
const sketch = () => {
  const splits = [
    expense(A, 43_000, '2026-11-20'), // November: Ana owed $43.000 at the close
    ...[30_000, 20_000, 41_900].map((v) => expense(A, v, '2026-12-03')), // the other's shares, 3 expenses
    ...[17_500, 20_000].map((v) => expense(B, v, '2026-12-04')), // A's shares, 2 expenses
  ]
  const settlements = [payment({ id: 'p1', amount: 40_000, date: '2026-12-05T15:00:00Z' })]
  return { splits, settlements }
}

describe('deriveMonthlyAccounts', () => {
  it('adds up to today: 43.000 + 91.900 − 37.500 − 40.000 = 57.400', () => {
    const { splits, settlements } = sketch()
    const [dec] = months(splits, settlements)

    expect(dec.month).toBe(MONTH)
    expect(dec.openingForA).toBe(43_000)
    expect(dec.youPaid).toMatchObject({ amountForA: 91_900, count: 3 })
    expect(dec.theyPaid).toMatchObject({ amountForA: -37_500, count: 2 })
    expect(dec.reimbursements).toMatchObject({ amountForA: 0, count: 0 })
    expect(dec.payments.map((p) => [p.id, p.amountForA])).toEqual([['p1', -40_000]])
    expect(dec.closingForA).toBe(57_400)
  })

  it('matches the hub card: the opening is the rollforward opening and the close is the debt', () => {
    const { splits, settlements } = sketch()
    const [dec] = months(splits, settlements)
    const roll = householdDebtRollforward(splits, toDebt(settlements), 'ARS', MONTH, TODAY, A, B)

    expect(dec.openingForA).toBe(forA(roll.opening))
    expect(dec.closingForA).toBe(forA(householdDebtAt(splits, toDebt(settlements), 'ARS', TODAY, A, B)))
  })

  it('chains the months: each one opens with the previous close', () => {
    const splits = [expense(A, 18_500, '2026-09-10'), expense(B, 4_000, '2026-11-02'), expense(A, 1_000, '2026-12-01')]
    const list = months(splits, [])

    expect(list.map((m) => m.month)).toEqual(['2026-12', '2026-11', '2026-09'])
    for (let i = 0; i < list.length - 1; i++) expect(list[i].openingForA).toBe(list[i + 1].closingForA)
    expect(list.at(-1)?.openingForA).toBe(0)
  })

  it('does not list a month without movements', () => {
    const list = months([expense(A, 100, '2026-09-10'), expense(A, 50, '2026-12-01')], [])
    expect(list.map((m) => m.month)).not.toContain('2026-10')
    expect(list.map((m) => m.month)).not.toContain('2026-11')
  })

  it('always lists the current month, even when empty', () => {
    const list = months([expense(A, 100, '2026-09-10')], [])
    expect(list[0]).toMatchObject({ month: MONTH, openingForA: 100, closingForA: 100, payments: [] })
  })

  it('counts a pending payment', () => {
    const [dec] = months([expense(B, 30_000, '2026-12-02')], [
      payment({ id: 'p1', payerId: A, receiverId: B, amount: 30_000, status: 'pending' }),
    ])
    expect(dec.payments[0]).toMatchObject({ id: 'p1', state: 'pending', amountForA: 30_000 })
    expect(dec.closingForA).toBe(0)
  })

  it('pairs a reversal of the same month with its original, and the pair adds nothing', () => {
    const [dec] = months([expense(A, 1_000, '2026-12-01')], [
      payment({ id: 'p1', amount: 400, status: 'reversed', date: '2026-12-05T15:00:00Z' }),
      payment({ id: 'c1', payerId: A, receiverId: B, amount: 400, status: 'contra', date: '2026-12-09T15:00:00Z', reversesId: 'p1' }),
    ])
    expect(dec.payments).toHaveLength(1)
    expect(dec.payments[0]).toMatchObject({
      id: 'p1',
      state: 'reversed',
      amountForA: -400,
      reversal: { id: 'c1', amountForA: 400 },
      reversedOn: null,
    })
    expect(dec.closingForA).toBe(1_000)
  })

  it('shows a reversal of another month as its own row, and notes it on the original', () => {
    const [dec, nov] = months([expense(A, 1_000, '2026-11-01')], [
      payment({ id: 'p1', amount: 400, status: 'reversed', date: '2026-11-20T15:00:00Z' }),
      payment({ id: 'c1', payerId: A, receiverId: B, amount: 400, status: 'contra', date: '2026-12-09T15:00:00Z', reversesId: 'p1' }),
    ])
    expect(nov.payments[0]).toMatchObject({ id: 'p1', reversal: null, reversedOn: '2026-12-09T15:00:00Z' })
    expect(nov.closingForA).toBe(600)
    expect(dec.payments[0]).toMatchObject({ id: 'c1', state: 'contra', amountForA: 400, reversesDate: '2026-11-20T15:00:00Z' })
    expect(dec.closingForA).toBe(1_000)
  })

  it('leaves out an installment whose due month has not come', () => {
    const [dec] = months([expense(A, 500, '2026-10-01', { gateDueDate: '2027-01-10' })], [])
    expect(dec.youPaid.count).toBe(0)
    expect(dec.closingForA).toBe(0)
  })

  it('puts an installment in the month it falls due', () => {
    const [dec] = months([expense(A, 500, '2026-10-01', { gateDueDate: '2026-12-10' })], [])
    expect(dec.openingForA).toBe(0)
    expect(dec.youPaid).toMatchObject({ amountForA: 500, count: 1 })
  })

  it('groups received reimbursements on their own', () => {
    const [dec] = months(
      [
        expense(A, 1_000, '2026-12-01'),
        expense(A, 200, '2026-12-01', { movementKind: 'reimbursement', receivedAt: '2026-12-06T12:00:00Z' }),
      ],
      [],
    )
    expect(dec.reimbursements).toMatchObject({ amountForA: -200, count: 1 })
    expect(dec.closingForA).toBe(800)
  })

  it('lists the movements of each group, adding up to its total', () => {
    const { splits, settlements } = sketch()
    for (const m of months(splits, settlements)) {
      for (const g of [m.youPaid, m.theyPaid, m.reimbursements]) {
        expect(g.items).toHaveLength(g.count)
        expect(g.items.reduce((s, i) => s + i.amountForA, 0)).toBeCloseTo(g.amountForA, 2)
      }
    }
    const [dec] = months(splits, settlements)
    expect(dec.youPaid.items.map((i) => i.amountForA)).toEqual([41_900, 20_000, 30_000])
    expect(dec.theyPaid.items.map((i) => i.amountForA)).toEqual([-20_000, -17_500])
  })

  it('lists an installment as that installment, with its number and due date', () => {
    const [dec] = months(
      [
        expense(A, 15_000, '2026-10-01', {
          transactionId: 'cuota-3',
          label: 'Heladera',
          gateDueDate: '2026-12-10',
          installment: { n: 3, total: 6 },
        }),
        expense(A, 2_000, '2026-12-02'),
      ],
      [],
    )
    expect(dec.youPaid.items).toEqual([
      { id: 'cuota-3', date: '2026-12-10', label: 'Heladera', amountForA: 15_000, installment: { n: 3, total: 6 } },
      expect.objectContaining({ date: '2026-12-02', installment: null }),
    ])
  })

  it('keeps the sign of a reimbursement in its line', () => {
    const [dec] = months(
      [
        expense(A, 1_000, '2026-12-01'),
        expense(A, 200, '2026-12-01', { movementKind: 'reimbursement', receivedAt: '2026-12-06T12:00:00Z' }),
      ],
      [],
    )
    expect(dec.reimbursements.items).toEqual([expect.objectContaining({ date: '2026-12-06', amountForA: -200 })])
  })
})
