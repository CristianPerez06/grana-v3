import type { BalanceCurrency } from '@grana/money-logic'

/** One of the rows of the account that unfold their movements. */
export type AccountList = 'you' | 'they' | 'reimb'

/**
 * What «Las cuentas entre ustedes» (or «Meses anteriores») looked like when a
 * line of an unfolded list was opened: the screen comes back from the movement
 * detail in that same currency, month and list (spec `shared`).
 */
export type AccountReturn = {
  screen: 'current' | 'months'
  currency: BalanceCurrency
  month: string
  list: AccountList
}

// Kept in memory, not in the URL: it only has to survive the trip to the detail
// and back inside the running app, and a fresh visit must open folded.
let pending: AccountReturn | null = null

/** Called right before opening a line of an unfolded list. */
export const rememberAccountReturn = (r: AccountReturn): void => {
  pending = r
}

/** What the given screen should restore, if it is the one the person left. */
export const peekAccountReturn = (screen: AccountReturn['screen']): AccountReturn | null =>
  pending?.screen === screen ? pending : null

/** Called once the screen restored it, so the next visit opens folded. */
export const clearAccountReturn = (): void => {
  pending = null
}
