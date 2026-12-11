import type { BalanceCurrency } from '@grana/money-logic'

/** What the payer owes, per currency. A currency is absent when nothing is owed in it. */
export type OwedByCurrency = Partial<Record<BalanceCurrency, number>>

/**
 * The amount field's text for a currency: the whole debt in THAT currency.
 *
 * Used when the user switches currency. ARS and USD never mix in one amount,
 * so the number left from the other currency is never kept — and an empty
 * field is not kept either: the design handoff decided «Total precarga la
 * deuda», the same thing web does.
 */
export function settleAmountFor(owed: OwedByCurrency, currency: BalanceCurrency): string {
  const value = owed[currency]
  return value == null ? '' : String(value)
}

/**
 * The value the amount field takes the one time it is seeded, or `null` when
 * it cannot be seeded YET.
 *
 * The debt arrives asynchronously, so a plain `useState(initial)` would read it
 * while it is still missing and leave the field empty for good. This answers
 * `null` until a currency with debt exists, so the caller waits instead of
 * seeding a zero — note that the screen's own `activeCurrency` falls back to
 * 'ARS' while the debt is in flight, which is exactly the value NOT to seed
 * from: someone who owes only dollars would get «0» in pesos.
 *
 * Once the debt is there it answers the debt of the chosen currency (or of the
 * first one owed), unless the user already typed something: what they wrote is
 * never overwritten by the seed. The caller seeds once; refetches don't reseed.
 */
export function initialSettleAmount(
  owed: OwedByCurrency,
  chosen: BalanceCurrency | null,
  current: string,
): string | null {
  const currency = chosen ?? (Object.keys(owed) as BalanceCurrency[])[0]
  if (!currency || owed[currency] == null) return null
  return current === '' ? settleAmountFor(owed, currency) : current
}
