import { Money } from '@grana/validation'
import type { CardPeriodPaymentDebit } from './detail-queries'

export type PesifiedUsd = {
  /** Dólares del resumen que este débito en pesos canceló. */
  usd: number
  /** Cotización usada para pasarlos a pesos. */
  rate: number
  /** Lo que esos dólares costaron en pesos, dentro del débito. */
  ars: number
}

/**
 * When a pesos debit also cancelled the statement's dollars, says how many and at
 * what rate. That is what reconciles the debit with the statement: a statement of
 * $ 33.808,87 + US$ 7,01 paid with a single debit of $ 45.368,36 only adds up once
 * the US$ 7,01 are shown at $ 1.649. Null when the debit pesified nothing.
 *
 * The pesos amount is rounded to centavos the same way `pay_card_period_legs`
 * computes the allocation (migration 0079), so the line matches what was debited.
 */
export const pesifiedUsdOf = (debit: CardPeriodPaymentDebit): PesifiedUsd | null => {
  if (debit.currencyCode !== 'ARS') return null
  const usdLegs = debit.allocations.filter(
    (a) => a.settlesCurrency === 'USD' && a.fxRateToArs != null,
  )
  if (usdLegs.length === 0) return null
  // A debit carries one rate: the payment-day quote.
  const rate = usdLegs[0].fxRateToArs as number
  const usd = usdLegs.reduce((acc, a) => Money.add(acc, Money.from(a.settlesAmount)), Money.from(0))
  const ars = usdLegs.reduce(
    (acc, a) => Money.add(acc, Money.multiply(Money.from(a.settlesAmount), a.fxRateToArs as number)),
    Money.from(0),
  )
  return { usd: Money.toNumber(usd), rate, ars: Money.toNumber(ars) }
}
