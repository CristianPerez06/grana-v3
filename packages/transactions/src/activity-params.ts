import { UNCATEGORIZED_ID } from '@grana/dashboard'
import type { MovementFilterOptions } from './filter-options'
import {
  MOVEMENT_TYPE_KEYS,
  SUBCATEGORY_NONE_MARKER,
  type MovementCurrencyFilter,
  type MovementTypeFilter,
} from './filters'

// The one translation between Activity's address and its filters, shared by web
// (`/activity?…` search params) and native (the params the tab is pushed with),
// so the same link opens the same view on both. Spec `transactions`: «Actividad
// abre con los filtros que trae la dirección».
//
// The address only SEEDS the screen's filter state on entry: nothing writes back
// to it after that. Anything that does not parse is dropped silently — a link
// never turns into an error screen.

export const ACTIVITY_PATH = '/activity'

/** Who loaded a shared movement: the caller, or the other household member. */
export type PaidByFilter = 'me' | 'other'

/** Filters that can arrive in the address. All optional; absent = not filtered. */
export type ActivityParams = {
  /** `YYYY-MM`. */
  month?: string
  currency?: MovementCurrencyFilter
  type?: MovementTypeFilter
  categoryId?: string
  /** A subcategory id, or `SUBCATEGORY_NONE_MARKER`. Only with `categoryId`. */
  subcategoryId?: string
  accountId?: string
  /** Only the household's shared movements. */
  shared?: boolean
  /** Only meaningful with `shared`. */
  paidBy?: PaidByFilter
}

/** Param names on the wire. Short, English, stable: links are kept in history. */
const KEYS = {
  month: 'month',
  currency: 'currency',
  type: 'type',
  categoryId: 'category',
  subcategoryId: 'subcategory',
  accountId: 'account',
  shared: 'shared',
  paidBy: 'paidBy',
} as const

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type RawParams = Record<string, string | string[] | null | undefined>

/** First value of a param: Next and Expo Router both hand repeated keys as arrays. */
const first = (raw: RawParams, key: string): string | undefined => {
  const value = raw[key]
  const one = Array.isArray(value) ? value[0] : value
  const trimmed = one?.trim()
  return trimmed ? trimmed : undefined
}

/**
 * Parse an address into filters, by FORM only. Whether a category or account
 * actually exists for this person is checked later against the loaded filter
 * options (`pruneActivityParams`), because only the screen has them.
 */
export function parseActivityParams(raw: RawParams): ActivityParams {
  const out: ActivityParams = {}

  const month = first(raw, KEYS.month)
  if (month && MONTH_RE.test(month)) out.month = month

  const currency = first(raw, KEYS.currency)
  if (currency === 'ARS' || currency === 'USD') out.currency = currency

  const type = first(raw, KEYS.type)
  if (type && (MOVEMENT_TYPE_KEYS as ReadonlyArray<string>).includes(type)) {
    out.type = type as MovementTypeFilter
  }

  const categoryId = first(raw, KEYS.categoryId)
  // «Sin categoría» is a slice of the breakdown too, and the drill knows it.
  if (categoryId && (UUID_RE.test(categoryId) || categoryId === UNCATEGORIZED_ID)) {
    out.categoryId = categoryId
  }

  const subcategoryId = first(raw, KEYS.subcategoryId)
  if (
    out.categoryId &&
    subcategoryId &&
    (subcategoryId === SUBCATEGORY_NONE_MARKER || UUID_RE.test(subcategoryId))
  ) {
    out.subcategoryId = subcategoryId
  }

  const accountId = first(raw, KEYS.accountId)
  if (accountId && UUID_RE.test(accountId)) out.accountId = accountId

  const shared = first(raw, KEYS.shared)
  if (shared === '1' || shared === 'true') out.shared = true

  const paidBy = first(raw, KEYS.paidBy)
  if (out.shared && (paidBy === 'me' || paidBy === 'other')) out.paidBy = paidBy

  return out
}

/**
 * Drop the ids that are not in the person's catalog. `options` must have been
 * loaded with the arriving `categoryId`, so its `subcategories` are that
 * category's. A dropped category takes its subcategory with it.
 */
export function pruneActivityParams(
  params: ActivityParams,
  options: Pick<MovementFilterOptions, 'accounts' | 'categories' | 'subcategories'>,
): ActivityParams {
  const out = { ...params }
  if (
    out.categoryId &&
    out.categoryId !== UNCATEGORIZED_ID &&
    !options.categories.some((c) => c.id === out.categoryId)
  ) {
    delete out.categoryId
    delete out.subcategoryId
  }
  if (
    out.subcategoryId &&
    out.subcategoryId !== SUBCATEGORY_NONE_MARKER &&
    !options.subcategories.some((s) => s.id === out.subcategoryId)
  ) {
    delete out.subcategoryId
  }
  if (out.accountId && !options.accounts.some((a) => a.id === out.accountId)) {
    delete out.accountId
  }
  return out
}

/** True when the params carry at least one filter. */
export const hasActivityParams = (params: ActivityParams): boolean =>
  Object.values(params).some((v) => v !== undefined)

/**
 * The query string for a set of filters, without the leading `?`, in a fixed
 * key order so the same filters always produce the same string (it is used as a
 * React key and inside the detail's `from`). Invalid combinations are dropped
 * the same way `parseActivityParams` drops them.
 */
export function activityQuery(params: ActivityParams): string {
  const parsedBack = parseActivityParams({
    [KEYS.month]: params.month,
    [KEYS.currency]: params.currency,
    [KEYS.type]: params.type,
    [KEYS.categoryId]: params.categoryId,
    [KEYS.subcategoryId]: params.subcategoryId,
    [KEYS.accountId]: params.accountId,
    [KEYS.shared]: params.shared ? '1' : undefined,
    [KEYS.paidBy]: params.paidBy,
  })
  const pairs: Array<[string, string]> = []
  if (parsedBack.month) pairs.push([KEYS.month, parsedBack.month])
  if (parsedBack.currency) pairs.push([KEYS.currency, parsedBack.currency])
  if (parsedBack.type) pairs.push([KEYS.type, parsedBack.type])
  if (parsedBack.categoryId) pairs.push([KEYS.categoryId, parsedBack.categoryId])
  if (parsedBack.subcategoryId) pairs.push([KEYS.subcategoryId, parsedBack.subcategoryId])
  if (parsedBack.accountId) pairs.push([KEYS.accountId, parsedBack.accountId])
  if (parsedBack.shared) pairs.push([KEYS.shared, '1'])
  if (parsedBack.paidBy) pairs.push([KEYS.paidBy, parsedBack.paidBy])
  return pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
}

/** `/activity` with the given filters already applied on arrival. */
export function activityHref(params: ActivityParams = {}): string {
  const query = activityQuery(params)
  return query ? `${ACTIVITY_PATH}?${query}` : ACTIVITY_PATH
}

/**
 * The same filters as a plain record, for routers that take params as an
 * object (Expo Router's `router.push({ pathname, params })`).
 */
export function activityParamsRecord(params: ActivityParams): Record<string, string> {
  const record: Record<string, string> = {}
  for (const pair of activityQuery(params).split('&')) {
    if (!pair) continue
    const [k, v] = pair.split('=')
    record[k] = decodeURIComponent(v)
  }
  return record
}

/**
 * The `from` value of a detail opened from Activity: `activity` plus the
 * filters the list was entered with, so «Volver» lands on the same view.
 */
export const activityFrom = (params: ActivityParams): string => {
  const query = activityQuery(params)
  return query ? `activity:${query}` : 'activity'
}

/** Inverse of `activityFrom`: the list address a detail goes back to. */
export const activityBackHref = (from: string): string => {
  const query = from.startsWith('activity:') ? from.slice('activity:'.length) : ''
  return query ? `${ACTIVITY_PATH}?${query}` : ACTIVITY_PATH
}
