import { useEffect, useMemo, useState } from 'react'
import {
  Pressable,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import {
  KEYBOARD_BOTTOM_OFFSET,
  KeyboardAwareScrollView,
} from '../../../../components/layout/keyboard-aware-scroll-view'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Repeat, Search, SlidersHorizontal, Users, X } from 'lucide-react-native'
import { getTodayAR, formatDateISO } from '@grana/money-logic'
import {
  activeFilterChips,
  activeFilterCount,
  adaptFiltersForQuery,
  clearEmptyState,
  emptyVariant,
  isPureCategoryDrill,
  parseActivityParams,
  pruneActivityParams,
  seedFilters,
  setCategory,
  setSubcategory,
  wholeMonth as wholeMonthOf,
  type ActivityParams,
  type MovementFiltersState,
} from '@grana/transactions'
import { PageHeader } from '../../../../components/ui/PageHeader'
import { MovementList } from '../../../../components/movements/MovementList'
import {
  MovementListSkeleton,
  MovementListSkeletonRows,
} from '../../../../components/movements/MovementListSkeleton'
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
import { getHousehold } from '../../../../lib/shared/queries'
import { useLocale, useT } from '../../../../lib/locale-context'
import { usePreferences, useShowCents } from '../../../../lib/preferences-context'
import { colors } from '../../../../lib/colors'
import { filterChipLabel } from '../../../../lib/transactions/filter-chips'
import { activityVisitKey } from '../../../../lib/transactions/activity-route'

/** Same debounce web uses; without it every keystroke is a round-trip to the DB. */
const SEARCH_DEBOUNCE_MS = 300

/** How close to the end (in px) the next page is asked for: about one screen. */
const NEXT_PAGE_THRESHOLD_PX = 800

// Global Movimientos feed: the whole history, filterable, with infinite scroll,
// reusing the shared read (`getMovementsFeedPage`) and the native MovementList.
// The QuickAddFab opens the create form; tapping a row opens the movement
// detail (`/activity/[txId]`).
//
// Filters are resolved BY THE DATABASE, never over the page already received:
// the feed paginates, so filtering the loaded rows would answer "which of these
// 50 match" instead of "which rows match". The account detail is
// the surface that filters in memory, and only because it loads its account's
// full history for the running balance.
// Actividad reads its params ONCE, as the seed of its filter state (spec
// `transactions`: «Actividad abre con los filtros que trae la dirección»); it
// never writes them back. The feed is keyed by them plus the entry's visit mark
// (`activityVisitKey`), so every entry — even one with the same filters as the
// last — mounts a fresh state instead of keeping the previous visit's.
export default function ActivityScreen() {
  const raw = useLocalSearchParams<Record<string, string | string[]>>()
  const arrival = useMemo(() => parseActivityParams(raw), [raw])
  return <ActivityFeed key={activityVisitKey(raw, arrival)} arrival={arrival} />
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
  const { height: windowHeight } = useWindowDimensions()

  // Without a month in the address there are no dates: the whole history.
  const [filters, setFilters] = useState<MovementFiltersState>(() => seedFilters(arrival))
  const [searchMode, setSearchMode] = useState(false)
  const [searchDraft, setSearchDraft] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  // Which category the OPTIONS catalog is fetched for. Tracks the sheet's draft
  // (not the committed filter) so picking a category surfaces its subcategories
  // without a second pass through the sheet.
  const [optionsCategoryId, setOptionsCategoryId] = useState<string | null>(
    arrival.categoryId ?? null,
  )

  // Single mutation point for the filters. The feed is keyed by the projected
  // query, so a change that moves it starts a new list on its first page by
  // itself, and one that leaves it equal keeps the pages already loaded.
  const applyFilters = (next: MovementFiltersState) => setFilters(next)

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
  // the drilled list reads and the one the chip names.
  const wholeMonth = wholeMonthOf(filters)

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

  // Infinite scroll (spec `transactions`: «El listado global está paginado»):
  // pages of 50 asked once each by offset, with no ceiling. Keyed by the
  // projected filters alone; the `['transactions']` invalidations refetch the
  // loaded pages in order.
  const feedQuery = useInfiniteQuery({
    queryKey: ['transactions', 'feed', { filters: adapted }] as const,
    queryFn: ({ pageParam }) => getMovementsFeedPage(adapted, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.nextOffset : undefined),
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
  // category, so it does not paginate.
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
    setFilters((prev) => {
      let next = prev
      if (arrival.categoryId && !pruned.categoryId) next = setCategory(next, null)
      else if (arrival.subcategoryId && !pruned.subcategoryId) next = setSubcategory(next, null)
      if (arrival.accountId && !pruned.accountId) next = { ...next, accountId: null }
      return next
    })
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

  const movements =
    (drilling
      ? drillQuery.data?.movements
      : feedQuery.data?.pages.flatMap((page) => page.movements)) ?? []
  const hasData = drilling ? drillQuery.data !== undefined : feedQuery.data !== undefined
  const isEmpty = hasData && movements.length === 0
  // The dates are a filter like any other: there is no empty-month variant.
  const variant = emptyVariant(filters)
  const hasFilters = variant === 'filter'
  const narrowed = variant !== 'none'

  // Without filters or search, an empty list is the welcome only when the
  // person never registered a movement. Otherwise something else hides the rows
  // («ocultar compartidos» over a history of shared ones) and the copy is the
  // generic one — same as web. Skipped when narrowed: the cause is known.
  const hasAnyQuery = useQuery({
    queryKey: ['transactions', 'has-any'] as const,
    queryFn: hasAnyTransaction,
    enabled: isEmpty && !narrowed,
  })

  const clearAll = () => {
    setSearchDraft('')
    setSearchMode(false)
    applyFilters(clearEmptyState(filters))
  }

  // Next page: asked from the scroller when less than about a screen is left
  // below. The scroller's throttle is fixed by the library (16ms), so the check
  // is kept cheap and does nothing while a page is in flight or has failed.
  const canLoadMore =
    !drilling && feedQuery.hasNextPage && !feedQuery.isFetchingNextPage && !feedQuery.isFetchNextPageError
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!canLoadMore) return
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent
    const distanceToEnd = contentSize.height - (contentOffset.y + layoutMeasurement.height)
    if (distanceToEnd < NEXT_PAGE_THRESHOLD_PX) void feedQuery.fetchNextPage()
  }
  // Content that does not reach past the screen never scrolls, so nothing would
  // ask for the next page: ask as soon as it lands while rows remain.
  const onContentSizeChange = (_width: number, height: number) => {
    if (canLoadMore && height < windowHeight + NEXT_PAGE_THRESHOLD_PX) void feedQuery.fetchNextPage()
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
      : hasAnyQuery.data === false
        ? {
            title: t('transactions.empty.welcome.title'),
            body: t('transactions.empty.welcome.body'),
          }
        : {
            title: t('transactions.empty.title'),
            body: t('transactions.list.global_empty_description'),
          }

  const activeCount = activeFilterCount(filters)

  // Active-filter chips (removable): the list, order and what each one removes
  // come from the shared module; only the words are native. The query has its
  // own control.
  const chips: ActiveFilterChip[] = activeFilterChips(filters).map((chip) => ({
    key: chip.key,
    label: filterChipLabel(chip.key, filters, { t, locale, options, otherName, showCents }),
    onRemove: () => applyFilters(chip.clear(filters)),
  }))

  // The visible set changes: the projected query moves, so the feed starts over.
  const toggleShared = () => {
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
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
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
        ) : !hasData ? (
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
                {/* The next page loads inside the same card, after the last
                    row. The drilled list is a whole month of one category: it
                    does not paginate. */}
                {!drilling && feedQuery.isFetchingNextPage && <MovementListSkeletonRows />}
              </View>
            )}
            {/* A later page that fails keeps the rows on screen and offers
                «Reintentar» instead of replacing them. */}
            {!drilling && feedQuery.isFetchNextPageError && (
              <View className="items-center gap-3">
                <Text className="text-center text-sm text-text-muted">
                  {t('transactions.route.more_error')}
                </Text>
                <Pressable
                  onPress={() => void feedQuery.fetchNextPage()}
                  accessibilityRole="button"
                  className="items-center rounded-xl border border-border bg-card px-5 py-3"
                >
                  <Text className="text-sm font-semibold text-text">{t('error.retry_action')}</Text>
                </Pressable>
              </View>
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
