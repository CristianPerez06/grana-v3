import { describe, expect, it } from 'vitest'
import {
  isInitialBalanceMovement,
  toFinancialMovement,
  toInitialBalanceMovement,
} from '../movements'
import type { TransactionWithDetails } from '../types'

const baseTx = (overrides: Partial<TransactionWithDetails>): TransactionWithDetails => ({
  id: '11111111-1111-1111-1111-111111111111',
  user_id: '22222222-2222-2222-2222-222222222222',
  account_id: '33333333-3333-3333-3333-333333333333',
  category_id: null,
  subcategory_id: null,
  transfer_destination_account_id: null,
  type: 'expense',
  amount: 100,
  currency_code: 'ARS',
  destination_amount: null,
  destination_currency: null,
  date: '2026-05-18',
  description: null,
  created_at: '2026-05-18T15:00:00.000Z',
  status: null,
  due_date: null,
  is_parent: false,
  parent_id: null,
  installment_n: null,
  installments_total: null,
  card_period_id: null,
  fx_rate_to_ars: null,
  linked_transaction_id: null,
  reimbursement_target: null,
  estimated_amount: null,
  received_at: null,
  cancelled_at: null,
  settlement_direction: null,
  is_shared: false,
  household_id: null,
  category: null,
  subcategory: null,
  source_account: {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'Galicia',
    type: 'bank',
  },
  destination_account: null,
  period_payments: null,
  ...overrides,
})

describe('toFinancialMovement', () => {
  it('maps transfer rows as one functional movement with source and destination', () => {
    const movement = toFinancialMovement(baseTx({
      type: 'transfer',
      transfer_destination_account_id: '44444444-4444-4444-4444-444444444444',
      destination_account: {
        id: '44444444-4444-4444-4444-444444444444',
        name: 'Efectivo',
        type: 'cash',
      },
    }))

    expect(movement).toMatchObject({
      kind: 'transfer',
      title: 'Transferencia',
      account_name: 'Galicia',
      destination_account_name: 'Efectivo',
      detail_href: '/activity/11111111-1111-1111-1111-111111111111',
      sign: null,
    })
  })

  it('preserves adjustment sign as functional meaning', () => {
    const movement = toFinancialMovement(baseTx({
      type: 'adjustment',
      amount: -25,
    }))

    expect(movement).toMatchObject({
      kind: 'adjustment',
      sign: '-',
      amount: 25,
    })
  })

  it('marks income or expense without category for review', () => {
    const movement = toFinancialMovement(baseTx({
      type: 'income',
      category: null,
    }))

    expect(movement.review_flags).toContain('missing_category')
  })

  it('maps card period payment without category review', () => {
    const movement = toFinancialMovement(baseTx({
      type: 'expense',
      category: null,
      description: 'Pago de tarjeta Visa',
      period_payments: [{
        id: '55555555-5555-5555-5555-555555555555',
        period_id: '66666666-6666-6666-6666-666666666666',
      }],
    }))

    expect(movement).toMatchObject({
      kind: 'card_payment',
      title: 'Pago de resumen',
      sign: '-',
      period_id: '66666666-6666-6666-6666-666666666666',
      review_flags: [],
      isShared: false,
    })
  })

  it('maps installment parents as one purchase on the purchase date', () => {
    const movement = toFinancialMovement(baseTx({
      account_id: null,
      is_parent: true,
      amount: 300,
      installments_total: 3,
      source_account: null,
    }))

    expect(movement).toMatchObject({
      kind: 'installment_purchase',
      installments_total: 3,
      date: '2026-05-18',
      amount: 300,
      detail_href: '/activity/11111111-1111-1111-1111-111111111111',
    })
  })

  it('carries subcategory id and name when assigned', () => {
    const movement = toFinancialMovement(baseTx({
      type: 'expense',
      category_id: 'cat-1',
      subcategory_id: 'subcat-1',
      category: {
        id: 'cat-1',
        name: 'Comida',
        canonical_name: 'comida',
        icon: '🍔',
        color: '#B56A5A',
        user_id: null,
      },
      subcategory: {
        id: 'subcat-1',
        name: 'Almuerzo',
        canonical_name: 'almuerzo',
        category_id: 'cat-1',
        user_id: null,
      },
    }))

    expect(movement).toMatchObject({
      subcategory_id: 'subcat-1',
      subcategory_name: 'Almuerzo',
    })
  })

  it('leaves subcategory null when not assigned', () => {
    const movement = toFinancialMovement(baseTx({ type: 'expense' }))

    expect(movement.subcategory_id).toBeNull()
    expect(movement.subcategory_name).toBeNull()
  })

  it('derives category AND subcategory from the linked expense on a reimbursement', () => {
    const movement = toFinancialMovement(baseTx({
      type: 'reimbursement',
      reimbursement_target: 'account',
      received_at: '2026-05-20T12:00:00.000Z',
      linked_transaction_id: '77777777-7777-7777-7777-777777777777',
      // The reimbursement stores no taxonomy of its own…
      category: null,
      subcategory: null,
      // …it inherits the linked expense's category and subcategory.
      linked_expense: {
        id: '77777777-7777-7777-7777-777777777777',
        description: 'Carga YPF',
        amount: 50,
        currency_code: 'ARS',
        date: '2026-05-18',
        category: {
          id: 'cat-transporte',
          name: 'Transporte',
          canonical_name: 'transporte',
          icon: '🚗',
          color: '#5A7DB5',
          user_id: null,
        },
        subcategory: {
          id: 'subcat-nafta',
          name: 'Combustible',
          canonical_name: 'nafta',
          category_id: 'cat-transporte',
          user_id: null,
        },
      },
    }))

    expect(movement).toMatchObject({
      kind: 'reimbursement',
      category_id: 'cat-transporte',
      category_name: 'Transporte',
      subcategory_id: 'subcat-nafta',
      subcategory_name: 'Combustible',
      subcategory_canonical_name: 'nafta',
      subcategory_is_system: true,
    })
  })
})

describe('toInitialBalanceMovement', () => {
  const args = {
    accountId: '33333333-3333-3333-3333-333333333333',
    accountName: 'Galicia',
    currencyCode: 'ARS' as const,
    initialBalance: 1500,
    date: '2026-05-18',
    createdAt: '2026-05-18T15:00:00.000Z',
    label: 'Saldo inicial',
  }

  it('builds a non-navigable adjustment-shaped row with a synthetic id', () => {
    const movement = toInitialBalanceMovement(args)

    expect(movement).toMatchObject({
      id: 'initial-balance:ARS',
      kind: 'adjustment',
      title: 'Saldo inicial',
      description: 'Saldo inicial',
      sign: '+',
      amount: 1500,
      currency_code: 'ARS',
      date: '2026-05-18',
      detail_href: null,
      category_id: null,
    })
    expect(isInitialBalanceMovement(movement)).toBe(true)
  })

  it('renders a negative initial balance as an outflow with absolute amount', () => {
    const movement = toInitialBalanceMovement({ ...args, initialBalance: -200 })

    expect(movement.sign).toBe('-')
    expect(movement.amount).toBe(200)
  })

  it('never marks real transactions as synthetic', () => {
    expect(isInitialBalanceMovement(toFinancialMovement(baseTx({})))).toBe(false)
  })
})

// Change `recurrence-mark-from-database`: the ↻ mark travels with the row.
// The RPC sends `is_recurring`; the `.select()` reads embed the confirmed
// occurrence, which the Data API may return as null, an object or an array.
describe('toFinancialMovement — isRecurring', () => {
  const recurring = (overrides: Partial<TransactionWithDetails>) =>
    toFinancialMovement(baseTx(overrides)).isRecurring

  it('reads the RPC flag', () => {
    expect(recurring({ is_recurring: true })).toBe(true)
    expect(recurring({ is_recurring: false })).toBe(false)
  })

  it('reads the embedded occurrence in every shape', () => {
    expect(recurring({ recurrence_instance: null })).toBe(false)
    expect(recurring({ recurrence_instance: { id: 'ri-1' } })).toBe(true)
    expect(recurring({ recurrence_instance: [] })).toBe(false)
    expect(recurring({ recurrence_instance: [{ id: 'ri-1' }] })).toBe(true)
  })

  it('is false when the read brought neither (a database without 0006)', () => {
    expect(recurring({})).toBe(false)
  })

  it('the synthetic opening-balance row is never recurring', () => {
    const row = toInitialBalanceMovement({
      accountId: 'a',
      accountName: 'Galicia',
      currencyCode: 'ARS',
      initialBalance: 1000,
      date: '2026-01-01',
      createdAt: '2026-01-01T00:00:00.000Z',
      label: 'Saldo inicial',
    })
    expect(row.isRecurring).toBe(false)
  })
})
