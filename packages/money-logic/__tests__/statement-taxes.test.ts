import { describe, expect, it } from 'vitest'
import {
  computePesosStampBase,
  computeStatementPaymentDraft,
  stampTaxChipAmounts,
  suggestStampTaxAmount,
  suggestStatementTaxes,
  sumStatementCharges,
} from '../src'

const NO_RATES = {
  stamp_usd: null,
  perception_gross_income: null,
  vat_digital_services: null,
  perception_income_tax: null,
}

describe('suggestStatementTaxes', () => {
  it('suggests each learned tax on the statement base, rounded to centavos', () => {
    const suggested = suggestStatementTaxes({
      base: 10932.09,
      rates: { ...NO_RATES, perception_income_tax: 0.3 },
    })
    expect(suggested.perception_income_tax).toBe(3279.63)
  })

  it('suggests nothing for a tax the card has not learned yet', () => {
    expect(suggestStatementTaxes({ base: 10932.09, rates: NO_RATES })).toEqual(NO_RATES)
  })

  it('suggests nothing without a base', () => {
    const suggested = suggestStatementTaxes({
      base: null,
      rates: { ...NO_RATES, vat_digital_services: 0.21 },
    })
    expect(suggested.vat_digital_services).toBeNull()
  })

  it('reproduces the learned month exactly', () => {
    // Rate learned from the BBVA statement: $327,96 over $10.932,09.
    const rate = 327.96 / 10932.09
    const suggested = suggestStatementTaxes({
      base: 10932.09,
      rates: { ...NO_RATES, perception_gross_income: rate },
    })
    expect(suggested.perception_gross_income).toBe(327.96)
  })
})

describe('computePesosStampBase', () => {
  it('adds the percepciones to the pending pesos, as the bank does', () => {
    const base = computePesosStampBase(27856.2, {
      stamp_ars: 33.76,
      stamp_usd: 15.6,
      perception_income_tax: 3279.62,
      vat_digital_services: 2295.73,
      perception_gross_income: 327.96,
    })
    expect(base).toBe(33759.51)
    expect(suggestStampTaxAmount(base, 0.001)).toBe(33.76)
  })

  it('is the pending pesos alone when no percepcion is registered', () => {
    expect(computePesosStampBase(27856.2, { stamp_ars: 27.86 })).toBe(27856.2)
  })
})

describe('sumStatementCharges', () => {
  it('adds every tax of the payment', () => {
    expect(
      sumStatementCharges({
        stamp_ars: 33.76,
        stamp_usd: 15.6,
        perception_income_tax: 3279.62,
        vat_digital_services: 2295.73,
        perception_gross_income: 327.96,
      }),
    ).toBe(5952.67)
  })
})

describe('computeStatementPaymentDraft', () => {
  const BBVA_USD_TAXES = {
    stamp_usd: 15.6,
    perception_gross_income: 327.96,
    vat_digital_services: 2295.73,
    perception_income_tax: 3279.62,
  }

  it('pesifying the BBVA statement: one pesos debit of $45.368,36', () => {
    const draft = computeStatementPaymentDraft({
      pendingARS: 27856.2,
      pendingUSD: 7.01,
      pesifyUsd: true,
      fxRate: 1649,
      stampARS: 33.76,
      usdTaxes: BBVA_USD_TAXES,
    })
    expect(draft.stampBase).toBe(33759.51)
    expect(draft.usdConvertedARS).toBe(11559.49)
    expect(draft.usdTaxesTotal).toBe(5918.91)
    expect(draft.arsToSettle).toBe(33808.87)
    expect(draft.arsDebit).toBe(45368.36)
    expect(draft.charges.map((c) => c.kind)).toEqual([
      'stamp_ars',
      'stamp_usd',
      'perception_gross_income',
      'vat_digital_services',
      'perception_income_tax',
    ])
  })

  it('paying dollars with dollars ignores the dollar taxes: only the pesos stamp', () => {
    const draft = computeStatementPaymentDraft({
      pendingARS: 27856.2,
      pendingUSD: 7.01,
      pesifyUsd: false,
      fxRate: null,
      stampARS: 27.86,
      usdTaxes: BBVA_USD_TAXES,
    })
    expect(draft.stampBase).toBe(27856.2)
    expect(draft.charges).toEqual([{ kind: 'stamp_ars', amount: 27.86 }])
    expect(draft.arsDebit).toBe(27884.06)
    expect(draft.usdConvertedARS).toBeNull()
  })

  it('has no pesos debit yet while a pesified payment lacks the rate', () => {
    const draft = computeStatementPaymentDraft({
      pendingARS: 27856.2,
      pendingUSD: 7.01,
      pesifyUsd: true,
      fxRate: null,
      stampARS: 0,
      usdTaxes: {},
    })
    expect(draft.arsDebit).toBeNull()
    expect(draft.charges).toEqual([])
  })
})

describe('stampTaxChipAmounts', () => {
  it('offers the learned amount and the common rates, largest first, without repeats', () => {
    expect(stampTaxChipAmounts(33759.51, 0.001)).toEqual([405.11, 337.6, 33.76])
  })
})
