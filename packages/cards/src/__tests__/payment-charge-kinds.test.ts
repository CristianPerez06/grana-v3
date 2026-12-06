import { describe, expect, it } from 'vitest'
import { chargeKindsOf, toStatementTaxRates } from '../detail-queries'

describe('chargeKindsOf', () => {
  it('lists the taxes linked by 0079', () => {
    expect(
      chargeKindsOf([{ kind: 'stamp_ars' }, { kind: 'perception_income_tax' }], false),
    ).toEqual(['stamp_ars', 'perception_income_tax'])
  })

  it('counts the stamp of a payment made before 0079, linked by the old column', () => {
    expect(chargeKindsOf([], true)).toEqual(['stamp_ars'])
  })

  it('never counts the pesos stamp twice', () => {
    expect(chargeKindsOf([{ kind: 'stamp_ars' }], true)).toEqual(['stamp_ars'])
  })

  it('is empty when the payment registered no tax', () => {
    expect(chargeKindsOf([], false)).toEqual([])
  })
})

describe('toStatementTaxRates', () => {
  it('maps the card columns to the four dollar taxes', () => {
    expect(
      toStatementTaxRates({
        usd_stamp_tax_rate: 0.0012,
        income_tax_perception_rate: 0.3,
        digital_services_vat_rate: null,
        gross_income_perception_rate: 0.03,
      }),
    ).toEqual({
      stamp_usd: 0.0012,
      perception_income_tax: 0.3,
      vat_digital_services: null,
      perception_gross_income: 0.03,
    })
  })

  it('knows nothing when the card is missing', () => {
    expect(toStatementTaxRates(null)).toEqual({
      stamp_usd: null,
      perception_income_tax: null,
      vat_digital_services: null,
      perception_gross_income: null,
    })
  })
})
