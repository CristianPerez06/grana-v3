import { describe, expect, it } from 'vitest'
import { draftToPrefill } from '../src/draft-to-prefill'
import { categories, ok } from './fixtures'

const context = { categories, accountCurrencies: ['ARS', 'USD'] as const }

describe('draftToPrefill', () => {
  it('loads a legible receipt into the form fields', () => {
    expect(draftToPrefill(ok(), context)).toEqual({
      kind: 'draft',
      prefill: {
        amount: '9299.05',
        currencyCode: 'ARS',
        date: '2026-11-06',
        description: 'COTO',
        categoryId: 'cat-comida',
        subcategoryId: 'sub-super',
        reimbursementAmount: null,
      },
      highlighted: [],
      note: null,
    })
  })

  it('loads a refund as the reimbursement and keeps the total charged', () => {
    const outcome = draftToPrefill(ok({ reimbursement: { amount: 1500, label: 'REINTEGRO' } }), context)
    expect(outcome.kind === 'draft' && outcome.prefill).toMatchObject({
      amount: '9299.05',
      reimbursementAmount: '1500',
    })
  })

  it('loads a dollar receipt when the account holds dollars', () => {
    const outcome = draftToPrefill(ok({ total: 25, currency: 'USD' }), context)
    expect(outcome.kind === 'draft' && outcome.prefill).toMatchObject({ amount: '25', currencyCode: 'USD' })
  })

  it('leaves amount, currency and reimbursement empty when the account lacks the currency', () => {
    const outcome = draftToPrefill(
      ok({ total: 25, currency: 'USD', reimbursement: { amount: 5, label: 'R' } }),
      { categories, accountCurrencies: ['ARS'] },
    )
    expect(outcome.kind).toBe('draft')
    if (outcome.kind !== 'draft') return
    expect(outcome.prefill).toMatchObject({ amount: '', currencyCode: null, reimbursementAmount: null })
    expect(outcome.highlighted).toEqual(expect.arrayContaining(['currency', 'reimbursement']))
  })

  it('leaves a category the user does not have empty', () => {
    const outcome = draftToPrefill(ok({ category: 'mascotas', subcategory: null }), context)
    expect(outcome.kind === 'draft' && outcome.prefill).toMatchObject({ categoryId: '', subcategoryId: '' })
    expect(outcome.kind === 'draft' && outcome.highlighted).toContain('category')
  })

  it('uses the parent of a subcategory sent without its category', () => {
    const outcome = draftToPrefill(ok({ category: null, subcategory: 'rappi' }), context)
    expect(outcome.kind === 'draft' && outcome.prefill).toMatchObject({
      categoryId: 'cat-comida',
      subcategoryId: 'sub-rappi',
    })
  })

  it('drops a subcategory outside the named category but keeps the category, highlighted', () => {
    const outcome = draftToPrefill(
      ok({ category: 'transporte', subcategory: 'supermercado' }, [
        { field: 'subcategory', severity: 'error', message: 'mismatch' },
      ]),
      context,
    )
    expect(outcome.kind === 'draft' && outcome.prefill).toMatchObject({
      categoryId: 'cat-transporte',
      subcategoryId: '',
    })
    expect(outcome.kind === 'draft' && outcome.highlighted).toContain('category')
  })

  it('leaves an unreadable total empty and highlighted, filling the rest', () => {
    const outcome = draftToPrefill(ok({ total: null, unreadable_fields: ['total'] }), context)
    expect(outcome.kind === 'draft' && outcome.prefill).toMatchObject({ amount: '', description: 'COTO' })
    expect(outcome.kind === 'draft' && outcome.highlighted).toEqual(['amount'])
  })

  it('keeps today for an unreadable date, highlighted', () => {
    const outcome = draftToPrefill(ok({ date: null, unreadable_fields: ['date'] }), context)
    expect(outcome.kind === 'draft' && outcome.prefill.date).toBeNull()
    expect(outcome.kind === 'draft' && outcome.highlighted).toEqual(['date'])
  })

  it('fills a field with a warning and highlights it', () => {
    const outcome = draftToPrefill(
      ok({ date: '2026-08-01' }, [{ field: 'date', severity: 'warning', message: 'old' }]),
      context,
    )
    expect(outcome.kind === 'draft' && outcome.prefill.date).toBe('2026-08-01')
    expect(outcome.kind === 'draft' && outcome.highlighted).toEqual(['date'])
  })

  it('empties a field with an error and highlights it', () => {
    const outcome = draftToPrefill(
      ok({ total: -10 }, [{ field: 'total', severity: 'error', message: 'negative' }]),
      context,
    )
    expect(outcome.kind === 'draft' && outcome.prefill.amount).toBe('')
    expect(outcome.kind === 'draft' && outcome.highlighted).toEqual(['amount'])
  })

  it('loads a reimbursement not below the total, highlighted', () => {
    const outcome = draftToPrefill(
      ok({ reimbursement: { amount: 10000, label: 'R' } }, [
        { field: 'reimbursement', severity: 'warning', message: 'not less' },
      ]),
      context,
    )
    expect(outcome.kind === 'draft' && outcome.prefill.reimbursementAmount).toBe('10000')
    expect(outcome.kind === 'draft' && outcome.highlighted).toEqual(['reimbursement'])
  })

  it('ignores warnings on fields the form does not have', () => {
    const outcome = draftToPrefill(
      ok({}, [{ field: 'cuit', severity: 'warning', message: 'check digit' }]),
      context,
    )
    expect(outcome.kind === 'draft' && outcome.highlighted).toEqual([])
  })

  it('passes the service note through', () => {
    const outcome = draftToPrefill(ok({ notes: '  El año está borroso, revisalo ' }), context)
    expect(outcome.kind === 'draft' && outcome.note).toBe('El año está borroso, revisalo')
  })

  it('reports not_receipt and failed without a draft', () => {
    expect(draftToPrefill({ status: 'not_receipt' }, context)).toEqual({ kind: 'not_receipt' })
    expect(draftToPrefill(ok({ is_receipt: false }), context)).toEqual({ kind: 'not_receipt' })
    expect(draftToPrefill({ status: 'failed' }, context)).toEqual({ kind: 'failed' })
    expect(draftToPrefill({ status: 'limit_reached' }, context)).toEqual({ kind: 'limit_reached' })
  })
})
