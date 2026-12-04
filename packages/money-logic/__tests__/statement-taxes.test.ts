import { describe, expect, it } from 'vitest'
import {
  computePesosStampBase,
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
