import { describe, expect, it } from 'vitest'
import { sharedRowInfo, toFinancialMovement } from '../src/movements'
import type { TransactionWithDetails } from '../src/types'

// Spec `shared` — a shared row in Activity shows the TOTAL as its amount, «Tu
// parte» below only when there was a real split, and who paid in the subtitle,
// whoever loaded it.

const ME = 'user-me'
const ANA = 'user-ana'

const row = (over: Partial<TransactionWithDetails>): TransactionWithDetails =>
  ({
    id: 'tx-1',
    user_id: ME,
    date: '2026-11-10',
    created_at: '2026-11-10T12:00:00Z',
    type: 'expense',
    amount: 10000,
    currency_code: 'ARS',
    description: 'Súper',
    account_id: 'acc-1',
    category_id: null,
    subcategory_id: null,
    is_parent: false,
    is_shared: true,
    household_id: 'hh-1',
    own_share: 5000,
    category: null,
    subcategory: null,
    destination_account: null,
    source_account: null,
    period_payments: [],
    ...over,
  }) as unknown as TransactionWithDetails

describe('sharedRowInfo', () => {
  it('an expense I paid, split in half', () => {
    const m = toFinancialMovement(row({}))
    expect(m.amount).toBe(10000)
    expect(sharedRowInfo(m, ME)).toEqual({ payer: 'me', ownShare: 5000 })
  })

  it('an expense the other member paid reads the same, only the payer changes', () => {
    const m = toFinancialMovement(row({ user_id: ANA }))
    expect(m.amount).toBe(10000)
    expect(sharedRowInfo(m, ME)).toEqual({ payer: 'other', ownShare: 5000 })
  })

  it('a received shared reimbursement shows the total and my part', () => {
    const m = toFinancialMovement(
      row({ type: 'reimbursement', amount: 4000, own_share: 2000, received_at: '2026-11-12' } as Partial<TransactionWithDetails>),
    )
    expect(sharedRowInfo(m, ME)).toEqual({ payer: 'me', ownShare: 2000 })
  })

  it('hides «Tu parte» when my part is the whole amount', () => {
    const m = toFinancialMovement(row({ own_share: 10000 }))
    expect(sharedRowInfo(m, ME)).toEqual({ payer: 'me', ownShare: null })
  })

  it('a non-shared row says nothing', () => {
    const m = toFinancialMovement(row({ is_shared: false, own_share: null }))
    expect(sharedRowInfo(m, ME)).toBeNull()
  })

  it('points the detail at /activity', () => {
    expect(toFinancialMovement(row({})).detail_href).toBe('/activity/tx-1')
  })
})
