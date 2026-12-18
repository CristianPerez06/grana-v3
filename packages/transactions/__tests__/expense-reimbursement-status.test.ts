import { describe, expect, it } from 'vitest'
import { expenseReimbursementStatus } from '../src'

/**
 * The «Estado» row of an expense with reimbursements (#301, finding 2): a
 * cancelled reimbursement is not one still expected.
 */
const r = (state: 'pending' | 'received' | 'cancelled') => ({ state })

describe('expenseReimbursementStatus', () => {
  it('only a cancelled one: the expense says cancelled, not expected', () => {
    expect(expenseReimbursementStatus([r('cancelled')])).toBe('cancelled')
  })

  it('one still expected', () => {
    expect(expenseReimbursementStatus([r('pending')])).toBe('pending')
  })

  it('money that came back wins over everything else', () => {
    expect(expenseReimbursementStatus([r('cancelled'), r('pending'), r('received')])).toBe(
      'received',
    )
  })

  it('one cancelled and one still expected: it is still expected', () => {
    expect(expenseReimbursementStatus([r('cancelled'), r('pending')])).toBe('pending')
  })
})
