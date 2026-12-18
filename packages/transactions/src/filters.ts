import { resolveMonthRange } from '@grana/dashboard'
import type { FinancialMovement } from './movements'

export { resolveMonthRange }

export type MovementTypeFilter = FinancialMovement['kind']
export type MovementCurrencyFilter = 'ARS' | 'USD'

/**
 * Sentinel for the "no subcategory assigned" filter. Distinct from `null` so
 * the query layer can disambiguate "no filter" (absent) from "rows whose
 * `subcategory_id IS NULL`" (this marker). Used by both the filter UI sheet
 * and the server-side queries that translate it into the right SQL.
 */
export const SUBCATEGORY_NONE_MARKER = '__none__'

/**
 * Shape the queries expect — the projection of the React-state filters onto
 * the underlying server contract. `adaptFiltersForQuery` in web's
 * `filters-state.ts` is the canonical translator.
 */
export type MovementFilters = {
  query?: string
  /** Selected month as `YYYY-MM` (period navigation). Absent when a custom range is used. */
  month?: string
  /** Custom date range (takes priority over `month`). */
  from?: string
  to?: string
  type?: MovementTypeFilter
  /** Legacy single account. Read as `accountIds: [accountId]` when those are absent. */
  accountId?: string
  /** «Pagado con»: a movement matches when ANY of these accounts takes part in it. */
  accountIds?: string[]
  categoryId?: string
  /**
   * Subcategory id, or `SUBCATEGORY_NONE_MARKER` for "no subcategory assigned".
   * Only set when `categoryId` is also set — the filter UI enforces this.
   */
  subcategoryId?: string
  currency?: MovementCurrencyFilter
  amountMin?: number
  amountMax?: number
  /**
   * «Actividad = Solo mía»: the query excludes shared movements
   * (`is_shared = true`). Absent/false ⇒ shared movements are included.
   */
  excludeShared?: boolean
  /**
   * The «Compartido» filter: only the household's shared movements, loaded by
   * either member. Wins over `excludeShared` — asking for both never empties
   * the list (spec `activity`).
   */
  onlyShared?: boolean
  /** «Pagó»: who loaded the shared movement. Ignored without `onlyShared`. */
  paidBy?: 'me' | 'other'
  /** «Recurrencia = Solo recurrentes»: movements confirmed from a recurrence. */
  recurringOnly?: boolean
}

/**
 * The `p_filters` payload of `get_movements_page` AND `count_movements` for a
 * set of filters — one payload, so «Ver N movimientos» counts exactly what the
 * list shows. Pure, so the precedence rules (`onlyShared` over
 * `excludeShared`, `paidBy` only with `onlyShared`, `accountIds` over the
 * legacy `accountId`) are pinned by a test instead of by reading the RPC.
 */
export function toMovementsPageFilters(filters: MovementFilters): Record<string, unknown> {
  const monthRange =
    !filters.from && !filters.to && filters.month ? resolveMonthRange(filters.month) : null
  return {
    from: filters.from ?? monthRange?.from,
    to: filters.to ?? monthRange?.to,
    categoryId: filters.categoryId,
    subcategoryId: filters.subcategoryId,
    currency: filters.currency,
    accountIds:
      filters.accountIds && filters.accountIds.length > 0
        ? filters.accountIds
        : filters.accountId
          ? [filters.accountId]
          : undefined,
    type: filters.type,
    query: filters.query,
    amountMin: filters.amountMin,
    amountMax: filters.amountMax,
    excludeShared: filters.excludeShared && !filters.onlyShared ? true : undefined,
    onlyShared: filters.onlyShared ? true : undefined,
    paidBy: filters.onlyShared ? filters.paidBy : undefined,
    recurringOnly: filters.recurringOnly ? true : undefined,
  }
}

export const DEFAULT_MOVEMENTS_LIMIT = 50
export const MOVEMENTS_LIMIT_STEP = 50
export const MAX_MOVEMENTS_LIMIT = 500

export const MOVEMENT_TYPE_KEYS: ReadonlyArray<MovementTypeFilter> = [
  'income',
  'expense',
  'reimbursement',
  'card_payment',
  'transfer',
  'exchange',
  'adjustment',
  'installment_purchase',
]

/** `YYYY-MM` of a date. */
export const monthOf = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

/**
 * The month that a `Desde`/`Hasta` pair covers EXACTLY — from its first day to
 * its last — or `null` for any other stretch (one bound missing, a partial
 * month, several months). Actividad uses it twice: the chip names the month
 * instead of the dates, and the category drill reconciles with the donut only
 * over a whole month (spec `spending-by-category`).
 */
export function wholeMonthOf(from: string | null | undefined, to: string | null | undefined): string | null {
  if (!from || !to) return null
  const month = from.slice(0, 7)
  const range = resolveMonthRange(month)
  return range.from === from && range.to === to ? month : null
}

/** Shift a `YYYY-MM` month by `delta` months. */
export const shiftMonth = (month: string, delta: number): string => {
  const [year, m] = month.split('-').map(Number)
  return monthOf(new Date(year, m - 1 + delta, 1))
}

/**
 * Free-text match against a movement's visible text. THE canonical declaration
 * of the searchable field set, in code — the `ilike` clause of the
 * `get_movements_page` RPC mirrors this same set in SQL for the paginated feeds
 * (see `database/history/supabase-migrations/0057_get_movements_page_search_fields.sql`). Changing
 * what is searchable means changing BOTH; the two cannot share code, so they
 * point at each other.
 *
 * This function serves the two account-detail surfaces (web and mobile), which
 * filter in memory because they hold the account's full history. The two feed
 * surfaces (`/activity`, the native Movimientos tab) paginate, so their match
 * runs in the database — filtering a partial page would answer a different
 * question than the user asked.
 *
 * IN the set:
 *   1. the derived `title` (the category name on income/expense; the fixed label
 *      on transfer / exchange / card payment / adjustment)
 *   2. the effective `description` (a reimbursement inherits its expense's)
 *   3. the source account name, and 4. its institution name
 *   5. the destination account name, and 6. its institution name — on `transfer`
 *      AND `exchange`, the two kinds that have a second end
 *
 * The institution is in because it is the account's PRIMARY text on the row
 * (`institutionName?.trim() || name`): the user reads "Galicia", not the name
 * they gave the account, and no dedicated filter reaches it.
 *
 * OUT of the set, deliberately:
 *   • Category and subcategory as an explicit axis — both have a dedicated,
 *     precise filter, and the category already comes in through `title` on
 *     income/expense, which is the case that matters (an expense with no
 *     description IS titled by its category). Adding them would only change the
 *     result on the kinds whose title is a fixed label.
 *   • Amount and date — `amountMin`/`amountMax` and the month/range already own
 *     those axes; matching them as text would mean normalizing number formats
 *     for nothing.
 *   • `canonical_name` — an internal translation slug, not text the user sees.
 *
 * Known limit: the match runs over the STORED text, not its rendered label. What
 * the user typed matches in any locale; what Grana generates does not — system
 * categories are stored in Spanish and rendered translated, and the row's type
 * label is translated at render (`t(typeLabelKey[kind])`) rather than read off
 * `title`. Pre-existing; closing it means moving the title derivation out of SQL.
 */
export const movementMatchesText = (movement: FinancialMovement, query: string): boolean => {
  const normalizedQuery = query.trim().toLocaleLowerCase('es-AR')
  if (!normalizedQuery) return true

  // The destination fields live only on the two-ended kinds, so the union needs
  // an `in` narrowing — but no kind check: `transfer` and `exchange` are exactly
  // the kinds that declare them, which is the rule we want.
  const hasDestination = 'destination_account_name' in movement

  const haystack = [
    movement.title,
    movement.description,
    movement.account_name,
    movement.account_institution_name,
    hasDestination ? movement.destination_account_name : null,
    hasDestination ? movement.destination_account_institution_name : null,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('es-AR')

  return haystack.includes(normalizedQuery)
}
