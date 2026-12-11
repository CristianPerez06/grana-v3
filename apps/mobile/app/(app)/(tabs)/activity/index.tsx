import { useEffect, useMemo, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import {
  KEYBOARD_BOTTOM_OFFSET,
  KeyboardAwareScrollView,
} from '../../../../components/layout/keyboard-aware-scroll-view'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Repeat, Search, SlidersHorizontal, Users, X } from 'lucide-react-native'
import { getTodayAR, formatDateISO } from '@grana/money-logic'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import {
  activityQuery,
  DEFAULT_MOVEMENTS_LIMIT,
  monthOf,
  parseActivityParams,
  pruneActivityParams,
  type ActivityParams,
} from '@grana/transactions'
import { PageHeader } from '../../../../components/ui/PageHeader'
import { MovementList } from '../../../../components/movements/MovementList'
import { MovementListSkeleton } from '../../../../components/movements/MovementListSkeleton'
import {
  ActiveFilterChips,
  type ActiveFilterChip,
} from '../../../../components/movements/ActiveFilterChips'
import { MovementFiltersSheet } from '../../../../components/movements/MovementFiltersSheet'
import { ToolbarIconButton } from '../../../../components/movements/ToolbarIconButton'
import { QuickAddFab } from '../../../../components/transactions/QuickAddFab'
import { ReviewPendingAlert } from '../../../../components/recurrences/ReviewPendingAlert'
import { PendingReimbursementsBlock } from '../../../../components/transactions/PendingReimbursementsBlock'
import { RecurrenceSuggestionBanner } from '../../../../components/recurrences/RecurrenceSuggestionBanner'
import {
  getMonthCategoryLinesFeed,
  getMovementFilterOptions,
  getMovementsFeedPage,
  hasAnyTransaction,
} from '../../../../lib/transactions/queries'
import {
  activeFilterCount,
  adaptFiltersForQuery,
  clearFiltersAndSearch,
  hasActiveContentFilters,
  hasActiveSearch,
  drillMonth,
  isPureCategoryDrill,
  seedFeedFilters,
  setShared,
  type MovementFiltersState,
} from '../../../../lib/transactions/feed-filters'
import { getHousehold } from '../../../../lib/shared/queries'
import { useLocale, useT } from '../../../../lib/locale-context'
import { usePreferences, useShowCents } from '../../../../lib/preferences-context'
import { colors } from '../../../../lib/colors'
import type { Locale } from '../../../../lib/locale'

// Hermes has no full `Intl`, so the month-year label (date chip, empty-state
// copy) is composed from a hand-rolled table (same approach as MovementList /
// the accounts rows).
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
const monthName = (month: string, locale: Locale): string => {
  const [y, n] = month.split('-').map(Number)
  return `${MONTHS[locale][n - 1]} ${y}`
}

/** Same debounce web uses; without it every keystroke is a round-trip to the DB. */
const SEARCH_DEBOUNCE_MS = 300

// Global Movimientos feed: month-navigable, filterable list + load more, reusing
// the shared read (`getMovementsFeedPage`) and the native MovementList. The
// QuickAddFab opens the create form; tapping a row opens the movement detail
// (`/activity/[txId]`).
//
// Filters are resolved BY THE DATABASE, never over the page already received:
// the feed paginates, so filtering the loaded rows would answer "which of these
// 50 match" instead of "which rows of the month match". The account detail is
// the surface that filters in memory, and only because it loads its account's
// full history for the running balance.
// Actividad reads its params ONCE, as the seed of its filter state (spec
// `transactions`: «Actividad abre con los filtros que trae la dirección»); it
// never writes them back. The feed is keyed by them, so arriving again with
// other filters — or clean, from the tab, which passes empty params — mounts a
// fresh state instead of keeping the previous visit's.
export default function ActivityScreen() {
  const raw = useLocalSearchParams<Record<string, string | string[]>>()
  const arrival = useMemo(() => parseActivityParams(raw), [raw])
  return <ActivityFeed key={activityQuery(arrival)} arrival={arrival} />
}

function ActivityFeed({ arrival }: { arrival: ActivityParams }) {
  const t = useT()
  const locale = useLocale()
  const router = useRouter()
  const showCents = useShowCents()
  // «Mostrar/ocultar compartidos»: a view preference kept on the device, not a
  // chip filter. `null` while it loads — the feed waits for it.
  const { showShared, setShowShared } = usePreferences()

  const todayISO = formatDateISO(getTodayAR())
  const currentMonth = monthOf(getTodayAR())

  const [filters, setFilters] = useState<MovementFiltersState>(() =>
    seedFeedFilters(arrival, currentMonth),
  )
  const [limit, setLimit] = useState(DEFAULT_MOVEMENTS_LIMIT)
  const [searchMode, setSearchMode] = useState(false)
  const [searchDraft, setSearchDraft] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  // Which category the OPTIONS catalog is fetched for. Tracks the sheet's draft
  // (not the committed filter) so picking a category surfaces its subcategories
  // without a second pass through the sheet.
  const [optionsCategoryId, setOptionsCategoryId] = useState<string | null>(
    arrival.categoryId ?? null,
  )

  // Single mutation point: a filter change that MOVES THE QUERY resets the page
  // limit in the SAME state update. Doing it in two setStates would fire an
  // intermediate fetch with the new filter and the old limit — `limit` is part
  // of the query key.
  //
  // The reset is keyed on the projected query, not on "some field changed":
  // `overviewMode` lives in this state but never reaches the feed (it selects
  // which breakdown the card reads), so flipping Egresos / Ingresos must not
  // collapse a list the user had already expanded.
  const applyFilters = (next: MovementFiltersState) => {
    const movesTheQuery =
      JSON.stringify(adaptFiltersForQuery(next)) !== JSON.stringify(adaptFiltersForQuery(filters))
    setFilters(next)
    if (movesTheQuery) setLimit(DEFAULT_MOVEMENTS_LIMIT)
  }
  const patchFilters = (patch: Partial<MovementFiltersState>) =>
    applyFilters({ ...filters, ...patch })

  // Debounced search: the draft drives the input, the committed value drives the
  // query key.
  useEffect(() => {
    if (searchDraft === filters.query) return
    const handle = setTimeout(() => {
      applyFilters({ ...filters, query: searchDraft })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft])

  // The month Desde/Hasta cover exactly (null for any other stretch): the one
  // the drilled list reads and the one the chip and the empty copy name.
  const wholeMonth = drillMonth(filters)

  const adapted = useMemo(
    () => adaptFiltersForQuery(filters, { showShared: showShared ?? true }),
    [filters, showShared],
  )

  // ── Which lens the list below reads ────────────────────────────────────────
  // In a PURE CATEGORY DRILL (the category is the only content filter) the list
  // switches to the DEVENGADO lens, so the amounts it shows add up to the weight
  // the donut gave that category: the cuota of the month instead of the parent,
  // the user's part of a shared movement, the reimbursement as its own
  // subtracting row. Any other filter on top and we are answering a different
  // question — back to the general CAJA feed, which honours all filters combined
  // and promises no reconciliation. See the `spending-by-category` spec.
  const drilling = isPureCategoryDrill(filters)
  const drillCurrency: 'ARS' | 'USD' = filters.currency === 'USD' ? 'USD' : 'ARS'

  const feedQuery = useQuery({
    queryKey: ['transactions', 'feed', { filters: adapted, limit }] as const,
    queryFn: () => getMovementsFeedPage(adapted, limit),
    enabled: !drilling && showShared !== null,
  })

  const drillQuery = useQuery({
    queryKey: [
      'transactions',
      'category-lines',
      wholeMonth,
      filters.categoryId,
      drillCurrency,
      filters.subcategoryId,
    ] as const,
    queryFn: () =>
      getMonthCategoryLinesFeed(
        wholeMonth as string,
        filters.categoryId as string,
        drillCurrency,
        filters.subcategoryId ?? undefined,
      ),
    enabled: drilling,
  })

  // One list, two sources. The drilled read returns a whole month of one
  // category, so it does not paginate and never offers "cargar más".
  const listQuery = drilling ? drillQuery : feedQuery
  // Plain derivation: the React Compiler memoizes it (a manual `useMemo` here
  // tripped its "memoization could not be preserved" check).
  let installmentChips: Map<string, string> | undefined
  if (drilling && drillQuery.data) {
    installmentChips = new Map<string, string>()
    for (const [id, { n, total }] of drillQuery.data.installments) {
      installmentChips.set(id, t('cards.detail.installment_chip', { n, total }))
    }
  }

  const optionsQuery = useQuery({
    queryKey: ['transactions', 'filter-options', optionsCategoryId] as const,
    queryFn: () => getMovementFilterOptions(optionsCategoryId),
  })
  const options = optionsQuery.data

  // The ids that arrived were only checked by FORM. Once the catalog for the
  // arriving category is in, drop the ones this person does not have — silently,
  // once per visit.
  const [arrivalChecked, setArrivalChecked] = useState(false)
  useEffect(() => {
    if (arrivalChecked || !options || optionsCategoryId !== (arrival.categoryId ?? null)) return
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- one-time check of the arrival */
    setArrivalChecked(true)
    const pruned = pruneActivityParams(arrival, options)
    const patch: Partial<MovementFiltersState> = {}
    if (arrival.categoryId && !pruned.categoryId) Object.assign(patch, { categoryId: null, subcategoryId: null })
    else if (arrival.subcategoryId && !pruned.subcategoryId) patch.subcategoryId = null
    if (arrival.accountId && !pruned.accountId) patch.accountId = null
    if (Object.keys(patch).length > 0) setFilters((prev) => ({ ...prev, ...patch }))
  }, [arrivalChecked, options, optionsCategoryId, arrival])

  // Who is looking, for the «Compartido» filter and the shared rows. Members are
  // ordered caller-first.
  const householdQuery = useQuery({ queryKey: ['shared', 'household'] as const, queryFn: getHousehold })
  const household = householdQuery.data ?? null
  const otherName = household?.members[1]?.fullName || null
  const sharedViewer = {
    currentUserId: household?.members[0]?.userId ?? null,
    otherName,
  }

  const movements = (drilling ? drillQuery.data?.movements : feedQuery.data?.movements) ?? []
  const isEmpty = listQuery.isSuccess && movements.length === 0
  // Dates covering one whole month are the screen's period, not a narrowing to
  // undo: an empty month keeps «No hay movimientos en {mes}».
  const hasFilters = hasActiveContentFilters(
    wholeMonth ? { ...filters, dateFrom: null, dateTo: null } : filters,
  )
  const hasSearch = hasActiveSearch(filters)
  const narrowed = hasFilters || hasSearch

  // Only needed to pick between the welcome and month-empty copies. Skipped when
  // the list was narrowed by the user: in that case the cause is already known,
  // so the query would be I/O spent on an answer nobody reads.
  const hasAnyQuery = useQuery({
    queryKey: ['transactions', 'has-any'] as const,
    queryFn: hasAnyTransaction,
    enabled: isEmpty && !narrowed,
  })

  const clearAll = () => {
    setSearchDraft('')
    setSearchMode(false)
    applyFilters(clearFiltersAndSearch(filters))
  }

  const emptyState = !isEmpty
    ? undefined
    : narrowed
      ? {
          title: hasFilters
            ? t('transactions.empty.filter_title')
            : t('transactions.empty.search_title'),
          body: hasFilters
            ? t('transactions.empty.filter_description')
            : t('transactions.empty.search_description', { query: filters.query }),
          action: {
            label: hasFilters
              ? t('transactions.empty.clear_filters')
              : t('transactions.empty.clear_search'),
            onPress: clearAll,
          },
        }
      : hasAnyQuery.data === false || !wholeMonth
        ? {
            title: t('transactions.empty.welcome.title'),
            body: t('transactions.empty.welcome.body'),
          }
        : {
            title: t('transactions.empty.month.title', { month: monthName(wholeMonth, locale) }),
            body: t('transactions.empty.month.body'),
          }

  const activeCount = activeFilterCount(filters)
  const formatAmount = (amount: number) =>
    filters.currency === 'USD' ? formatUSD(amount, showCents) : formatARS(amount, showCents)

  // Active-filter chips (removable). The query has its own control.
  const chips: ActiveFilterChip[] = []
  if (filters.dateFrom || filters.dateTo) {
    const fmt = (iso: string) => {
      const [y, m, d] = iso.split('-')
      return `${d}/${m}/${y.slice(2)}`
    }
    const label = wholeMonth
      ? monthName(wholeMonth, locale).replace(/^./, (c) => c.toUpperCase())
      : filters.dateFrom && filters.dateTo
        ? `${fmt(filters.dateFrom)} – ${fmt(filters.dateTo)}`
        : filters.dateFrom
          ? `${t('transactions.filters.from')} ${fmt(filters.dateFrom)}`
          : `${t('transactions.filters.to')} ${fmt(filters.dateTo!)}`
    chips.push({
      key: 'dateRange',
      label,
      // Without dates the feed reads the whole history.
      onRemove: () => patchFilters({ dateFrom: null, dateTo: null }),
    })
  }
  if (filters.type) {
    chips.push({
      key: 'type',
      label: t(`transactions.movement_kinds.${filters.type}`),
      onRemove: () => patchFilters({ type: null }),
    })
  }
  if (filters.accountId) {
    chips.push({
      key: 'account',
      label:
        options?.accounts.find((a) => a.id === filters.accountId)?.name ??
        t('transactions.filters.account'),
      onRemove: () => patchFilters({ accountId: null }),
    })
  }
  if (filters.categoryId) {
    const category = options?.categories.find((c) => c.id === filters.categoryId)
    chips.push({
      key: 'category',
      label: category
        ? category.user_id === null
          ? t(`categories.${category.canonical_name}`)
          : category.name
        : t('transactions.filters.category'),
      onRemove: () => patchFilters({ categoryId: null, subcategoryId: null }),
    })
  }
  if (filters.categoryId && filters.subcategoryId) {
    const sub = options?.subcategories.find((s) => s.id === filters.subcategoryId)
    chips.push({
      key: 'subcategory',
      label: sub
        ? sub.user_id === null
          ? t(`subcategories.${sub.canonical_name}`)
          : sub.name
        : t('transactions.filters.subcategory'),
      onRemove: () => patchFilters({ subcategoryId: null }),
    })
  }
  if (filters.currency) {
    chips.push({
      key: 'currency',
      label: filters.currency,
      onRemove: () => patchFilters({ currency: null }),
    })
  }
  if (filters.shared) {
    chips.push({
      key: 'shared',
      label: t('transactions.filters.shared'),
      // Removing Compartido takes Pagó with it.
      onRemove: () => applyFilters(setShared(filters, false)),
    })
  }
  if (filters.shared && filters.paidBy) {
    chips.push({
      key: 'paidBy',
      label: t('transactions.filters.active_chip_paid_by', {
        who:
          filters.paidBy === 'me'
            ? t('transactions.filters.paid_by_me')
            : otherName || t('transactions.filters.paid_by_other_fallback'),
      }),
      onRemove: () => patchFilters({ paidBy: null }),
    })
  }
  if (filters.amountMin != null) {
    chips.push({
      key: 'amountMin',
      label: `≥ ${formatAmount(filters.amountMin)}`,
      onRemove: () => patchFilters({ amountMin: null }),
    })
  }
  if (filters.amountMax != null) {
    chips.push({
      key: 'amountMax',
      label: `≤ ${formatAmount(filters.amountMax)}`,
      onRemove: () => patchFilters({ amountMax: null }),
    })
  }

  // Pagination restarts when the visible set changes, like web's reducer.
  const toggleShared = () => {
    setLimit(DEFAULT_MOVEMENTS_LIMIT)
    void setShowShared(!(showShared ?? true))
  }

  const toggleSearch = () => {
    setSearchMode((prev) => {
      const next = !prev
      if (!next) {
        setSearchDraft('')
        applyFilters({ ...filters, query: '' })
      }
      return next
    })
  }

  // The rows/skeleton sit on a `bg-card` surface (mirror of the card pane and
  // the account detail), which the pale skeleton blocks need for contrast. The
  // empty state renders bare — MovementList draws its own dashed-border card, so
  // wrapping it here would nest a card in a card.
  const list = (
    <MovementList
      movements={movements}
      perspective={{ kind: 'global' }}
      todayISO={todayISO}
      emptyState={emptyState}
      showAccount
      showFeedBadges
      // Only set while drilled: the "Cuota n de N" chip is what tells the user
      // the row is the cuota of THIS month and not the whole purchase — which is
      // exactly why the amounts add up to the donut.
      installmentChips={installmentChips}
      // Not in the drilled list: it shows the caller's part of a shared
      // movement already, as the amount the donut counted.
      sharedViewer={drilling ? null : sharedViewer}
      onPressMovement={(m) => router.push(`/activity/${m.id}`)}
    />
  )

  return (
    <View className="flex-1 bg-page">
      <PageHeader title={t('nav.movements')} />
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 px-6 py-6 pb-28"
      >
        {/* Notices first, above the filters — same order as web's Actividad. */}
        <RecurrenceSuggestionBanner />
        <ReviewPendingAlert origin="transactions" />
        <PendingReimbursementsBlock todayISO={todayISO} />

        {/* Toolbar, right-aligned: Buscar · Recurrencias · Compartidos ·
            Filtros — the same buttons, in the same order, as web's Actividad. */}
        <View className="flex-row items-center justify-end gap-1.5">
          <ToolbarIconButton
            icon={<Search size={16} color={searchMode ? colors.emeraldDeep : colors.textMuted} />}
            label={t('transactions.filters.search')}
            active={searchMode}
            onPress={toggleSearch}
          />
          <ToolbarIconButton
            icon={<Repeat size={16} color={colors.textMuted} />}
            label={t('transactions.header.see_recurrences')}
            onPress={() => router.push('/activity/recurring')}
          />
          <ToolbarIconButton
            icon={
              <Users
                size={16}
                color={showShared === false ? colors.emeraldDeep : colors.textMuted}
              />
            }
            label={
              showShared === false
                ? t('transactions.filters.show_shared')
                : t('transactions.filters.hide_shared')
            }
            // Highlighted while shared movements are HIDDEN: the narrowing is
            // what needs noticing, as on web.
            active={showShared === false}
            onPress={toggleShared}
          />
          <ToolbarIconButton
            icon={
              <SlidersHorizontal
                size={16}
                color={activeCount > 0 ? colors.emeraldDeep : colors.textMuted}
              />
            }
            label={t('transactions.filters.filters_button')}
            active={activeCount > 0}
            badge={activeCount > 0 ? activeCount : undefined}
            onPress={() => setFiltersOpen(true)}
          />
        </View>

        {searchMode && (
          <View className="flex-row items-center gap-2">
            <View className="flex-1 flex-row items-center gap-2 rounded-lg border border-border bg-card px-3">
              <Search size={16} color={colors.textSoft} />
              <TextInput
                value={searchDraft}
                onChangeText={setSearchDraft}
                placeholder={t('transactions.filters.search_placeholder')}
                placeholderTextColor={colors.textSoft}
                autoFocus
                autoCorrect={false}
                className="h-11 flex-1 text-sm text-text"
              />
              {searchDraft.length > 0 && (
                <Pressable
                  onPress={() => setSearchDraft('')}
                  accessibilityRole="button"
                  accessibilityLabel={t('transactions.filters.clear_search')}
                  hitSlop={6}
                >
                  <X size={16} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
            <Pressable onPress={toggleSearch} accessibilityRole="button" hitSlop={6}>
              <Text className="text-sm font-medium text-emerald">
                {t('transactions.filters.cancel')}
              </Text>
            </Pressable>
          </View>
        )}

        <ActiveFilterChips chips={chips} />

        {listQuery.isPending ? (
          <View className="overflow-hidden rounded-2xl border border-border bg-card">
            <MovementListSkeleton />
          </View>
        ) : listQuery.isError ? (
          <View className="rounded-[20px] border border-dashed border-border p-8">
            <Text className="text-center text-sm text-text-muted">
              {t('transactions.route.feed_error')}
            </Text>
          </View>
        ) : (
          <>
            {movements.length === 0 ? (
              list
            ) : (
              <View className="overflow-hidden rounded-2xl border border-border bg-card">
                {list}
              </View>
            )}
            {/* The drilled list is a whole month of one category: it does not
                paginate, so there is nothing to load more of. */}
            {!drilling && feedQuery.data?.hasMore && (
              <Pressable
                onPress={() => setLimit(feedQuery.data.nextLimit)}
                className="items-center rounded-xl border border-border bg-card py-3"
              >
                <Text className="text-sm font-semibold text-text">
                  {t('common.load_more')}
                </Text>
              </Pressable>
            )}
          </>
        )}
      </KeyboardAwareScrollView>

      <MovementFiltersSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={applyFilters}
        options={options}
        onDraftCategoryChange={setOptionsCategoryId}
        // No month selector: Desde/Hasta are the period (spec `transactions`).
        showDateRange
        sharedFilter={household ? { otherName } : undefined}
      />
      <QuickAddFab />
    </View>
  )
}
