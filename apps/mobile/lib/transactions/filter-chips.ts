import { formatARS, formatUSD } from '@grana/i18n-messages'
import {
  joinNames,
  paidWithSummary,
  SUBCATEGORY_NONE_MARKER,
  wholeMonth,
  type FilterChipKey,
  type MovementFilterOptions,
  type MovementFiltersState,
} from '@grana/transactions'
import type { TFn } from '../locale-context'
import type { Locale } from '../locale'

// The TEXT of the native active-filter chips. Which chips exist, in which order
// and what removing each one does comes from `activeFilterChips` of
// `@grana/transactions`, the same list web reads; only the words are native,
// because they go through this app's translator and its option catalog. Both
// native surfaces (Actividad and the account detail) name their chips here.

// Hermes has no full `Intl`, so the month-year label is composed from a
// hand-rolled table (same approach as MovementList / the accounts rows).
const MONTHS: Record<Locale, readonly string[]> = {
  es: [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
}

/** `YYYY-MM` → «diciembre 2026», from the table above. */
export const monthName = (month: string, locale: Locale): string => {
  const [y, n] = month.split('-').map(Number)
  return `${MONTHS[locale][n - 1]} ${y}`
}

type ChipContext = {
  t: TFn
  locale: Locale
  options: MovementFilterOptions | undefined
  /** The other household member's name, for «Pagó: {nombre}». */
  otherName?: string | null
  showCents: boolean
}

/**
 * «Pagado con»'s text — the closed field and its chip: the shared summary
 * (`paidWithSummary`), in this app's words, with the badge count for names.
 */
export function paidWithText(
  filters: MovementFiltersState,
  accounts: MovementFilterOptions['accounts'],
  t: TFn,
): { text: string; badge?: number } {
  const summary = paidWithSummary(filters, accounts)
  switch (summary.kind) {
    case 'all':
      return { text: t('transactions.filters.paid_with_all') }
    case 'everything':
      return { text: t('transactions.filters.paid_with_everything') }
    case 'allCards':
      return { text: t('transactions.filters.paid_with_all_cards') }
    case 'allAccounts':
      return { text: t('transactions.filters.paid_with_all_accounts') }
    case 'names': {
      // A complete section is named once, first: «Todas las cuentas, Visa y Amex».
      const whole =
        summary.whole === 'accounts'
          ? [t('transactions.filters.paid_with_all_accounts')]
          : summary.whole === 'cards'
            ? [t('transactions.filters.paid_with_all_cards')]
            : []
      return { text: joinNames([...whole, ...summary.names], t('transactions.filters.and')), badge: summary.count }
    }
  }
}

export function filterChipLabel(
  key: FilterChipKey,
  filters: MovementFiltersState,
  { t, locale, options, otherName, showCents }: ChipContext,
): string {
  const formatAmount = (amount: number) =>
    filters.currency === 'USD' ? formatUSD(amount, showCents) : formatARS(amount, showCents)
  switch (key) {
    case 'dateRange': {
      const fmt = (iso: string) => {
        const [y, m, d] = iso.split('-')
        return `${d}/${m}/${y.slice(2)}`
      }
      // Dates covering one whole month read as that month («Diciembre 2026»).
      const whole = wholeMonth(filters)
      if (whole) return monthName(whole, locale).replace(/^./, (c) => c.toUpperCase())
      if (filters.dateFrom && filters.dateTo) return `${fmt(filters.dateFrom)} – ${fmt(filters.dateTo)}`
      return filters.dateFrom
        ? `${t('transactions.filters.from')} ${fmt(filters.dateFrom)}`
        : `${t('transactions.filters.to')} ${fmt(filters.dateTo!)}`
    }
    case 'type':
      return t(`transactions.movement_kinds.${filters.type}`)
    case 'account':
      return paidWithText(filters, options?.accounts ?? [], t).text
    case 'category': {
      const category = options?.categories.find((c) => c.id === filters.categoryId)
      if (!category) return t('transactions.filters.category')
      return category.user_id === null ? t(`categories.${category.canonical_name}`) : category.name
    }
    case 'subcategory': {
      if (filters.subcategoryId === SUBCATEGORY_NONE_MARKER) return t('transactions.filters.no_subcategory')
      const sub = options?.subcategories.find((s) => s.id === filters.subcategoryId)
      if (!sub) return t('transactions.filters.subcategory')
      return sub.user_id === null ? t(`subcategories.${sub.canonical_name}`) : sub.name
    }
    case 'currency':
      return filters.currency ?? ''
    case 'recurring':
      return t('transactions.filters.recurrence_only')
    case 'sharedScope':
      return filters.sharedScope === 'mine'
        ? t('transactions.filters.activity_mine')
        : t('transactions.filters.activity_shared')
    case 'paidBy':
      return t('transactions.filters.active_chip_paid_by', {
        who:
          filters.paidBy === 'me'
            ? t('transactions.filters.paid_by_me')
            : otherName || t('transactions.filters.paid_by_other_fallback'),
      })
    case 'amountMin':
      return `≥ ${formatAmount(filters.amountMin ?? 0)}`
    case 'amountMax':
      return `≤ ${formatAmount(filters.amountMax ?? 0)}`
  }
}
