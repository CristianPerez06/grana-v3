// View-model helpers for «Las cuentas entre ustedes» — pure and UI-free, shared
// by the web view and the native screen so both say the same thing about the
// same numbers. See spec `shared` "La cuenta del mes explica el saldo de hoy".

const AR_TZ = 'America/Argentina/Buenos_Aires'

/** Below this a balance is zero (same tolerance as the debt). */
const ZERO = 0.01

/** Which way a balance seen from the user points. */
export type BalanceDirection = 'owed' | 'owe' | 'settled'

/** `forA` > 0 = the other member owes the user. */
export const directionOf = (forA: number): BalanceDirection =>
  Math.abs(forA) < ZERO ? 'settled' : forA > 0 ? 'owed' : 'owe'

/** Intl locale for the app locale. */
export const intlLocaleOf = (locale: string): string => (locale === 'en' ? 'en-US' : 'es-AR')

/**
 * The accounting day of a ledger date, 'YYYY-MM-DD'. Expense dates are already
 * days; settlement dates are timestamps, read in the financial timezone.
 */
export const accountingDay = (date: string): string =>
  date.length <= 10
    ? date
    : new Date(date).toLocaleDateString('en-CA', { timeZone: AR_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })

const localDate = (day: string): Date => {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d ?? 1)
}

/** "diciembre" / "December" from 'YYYY-MM'. */
export const monthNameOf = (ym: string, locale: string): string =>
  localDate(`${ym}-01`).toLocaleDateString(intlLocaleOf(locale), { month: 'long' })

/** "Diciembre" — capitalised, for headings. */
export const monthTitleOf = (ym: string, locale: string): string => {
  const s = monthNameOf(ym, locale)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "9 dic" / "Dec 9" — the compact form used inside a row. */
export const dayMonthShortOf = (date: string, locale: string): string =>
  localDate(accountingDay(date))
    .toLocaleDateString(intlLocaleOf(locale), { day: 'numeric', month: 'short' })
    .replace('.', '')

/** "30 nov" — the last day of a 'YYYY-MM', for a closed month's "=" row. */
export const monthEndShortOf = (ym: string, locale: string): string => {
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(y, m, 0)
  return last.toLocaleDateString(intlLocaleOf(locale), { day: 'numeric', month: 'short' }).replace('.', '')
}

/** First name only — the household has two people, labels read better short. */
export const firstNameOf = (name: string | null | undefined): string => (name ?? '').trim().split(/\s+/)[0] ?? ''

/** The avatar's letter. */
export const initialOf = (name: string): string => (name.trim()[0] || '?').toUpperCase()
