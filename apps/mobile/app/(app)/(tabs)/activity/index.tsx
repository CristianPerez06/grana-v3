import { useEffect, useMemo, useState } from 'react'
import {
  Pressable,
  ScrollView,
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
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  RotateCw,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react-native'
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
  quickChips,
  seedFilters,
  setAccountIds,
  setCategory,
  setSubcategory,
  toggleQuickChip,
  wholeMonth as wholeMonthOf,
  type ActivityParams,
  type MovementFiltersState,
  type QuickChipKey,
} from '@grana/transactions'
import { PageHeader } from '../../../../components/ui/PageHeader'
import { MovementList } from '../../../../components/movements/MovementList'
import {
  MovementListSkeleton,
  MovementListSkeletonNextPage,
} from '../../../../components/movements/MovementListSkeleton'
import {
  ActiveFilterChips,
  type ActiveFilterChip,
} from '../../../../components/movements/ActiveFilterChips'
import { MovementFiltersSheet } from '../../../../components/movements/MovementFiltersSheet'
import { ToolbarIconButton } from '../../../../components/movements/ToolbarIconButton'
import { ToggleChip } from '../../../../components/ui/ToggleChip'
import { ReviewPendingButton } from '../../../../components/recurrences/ReviewPendingButton'
import {
  getMonthCategoryLinesFeed,
  getMovementFilterOptions,
  getMovementsFeedPage,
  hasAnyTransaction,
} from '../../../../lib/transactions/queries'
import { getHousehold } from '../../../../lib/shared/queries'
import { getRecurrenceLinkedTransactionIds } from '../../../../lib/recurrences/queries'
import { useActivityDraftCount } from '../../../../lib/transactions/use-draft-count'
import { useLocale, useT } from '../../../../lib/locale-context'
import { useShowCents } from '../../../../lib/preferences-context'
import { accountColors, colors } from '../../../../lib/colors'
import { filterChipLabel } from '../../../../lib/transactions/filter-chips'
import { activityVisitKey } from '../../../../lib/transactions/activity-route'
import { TabBarSpacer } from '../../../../components/layout/TabBar'

/** Same debounce web uses; without it every keystroke is a round-trip to the DB. */
const SEARCH_DEBOUNCE_MS = 300

/** How close to the end (in px) the next page is asked for: about one screen. */
const NEXT_PAGE_THRESHOLD_PX = 800

// Global Movimientos feed: the whole history, filterable, with infinite scroll,
// reusing the shared read (`getMovementsFeedPage`) and the native MovementList.
// The tab bar's «+» opens the create form; tapping a row opens the movement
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

  const todayISO = formatDateISO(getTodayAR())
  const { height: windowHeight } = useWindowDimensions()

  // Without a month in the address there are no dates: the whole history.
  const [filters, setFilters] = useState<MovementFiltersState>(() => seedFilters(arrival))
  const [searchDraft, setSearchDraft] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  // The sheet's draft while it is open, for «Ver N movimientos».
  const [draft, setDraft] = useState<MovementFiltersState | null>(null)
  const draftCount = useActivityDraftCount(filtersOpen ? draft : null)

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

  const adapted = useMemo(() => adaptFiltersForQuery(filters), [filters])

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

  // Infinite scroll (spec `activity`: «El listado global está paginado»):
  // pages of 50 asked once each by offset, with no ceiling. Keyed by the
  // projected filters alone; the `['transactions']` invalidations refetch the
  // loaded pages in order.
  const feedQuery = useInfiniteQuery({
    queryKey: ['transactions', 'feed', { filters: adapted }] as const,
    queryFn: ({ pageParam }) => getMovementsFeedPage(adapted, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasMore ? last.nextOffset : undefined),
    enabled: !drilling,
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
  // Installment position («2/6») of the drilled installment children.
  const installments = drilling ? drillQuery.data?.installments : undefined

  const optionsQuery = useQuery({
    queryKey: ['transactions', 'filter-options'] as const,
    queryFn: getMovementFilterOptions,
  })
  const options = optionsQuery.data
  const accounts = options?.accounts ?? []
  const cardIds = accounts.filter((a) => a.type === 'credit').map((a) => a.id)

  // The ids that arrived were only checked by FORM. Once the catalog for the
  // arriving category is in, drop the ones this person does not have — silently,
  // once per visit.
  const [arrivalChecked, setArrivalChecked] = useState(false)
  useEffect(() => {
    if (arrivalChecked || !options) return
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- one-time check of the arrival */
    setArrivalChecked(true)
    const pruned = pruneActivityParams(arrival, options)
    setFilters((prev) => {
      let next = prev
      if (arrival.categoryId && !pruned.categoryId) next = setCategory(next, null)
      else if (arrival.subcategoryId && !pruned.subcategoryId) next = setSubcategory(next, null)
      if (arrival.accountId && !pruned.accountId) next = setAccountIds(next, [])
      return next
    })
  }, [arrivalChecked, options, arrival])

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

  // ↻ on the rows: which loaded movements confirmed a recurring occurrence,
  // asked once per loaded page (or once for the drilled list), like web.
  const idBatches = drilling
    ? drillQuery.data
      ? [drillQuery.data.movements.map((m) => m.id)]
      : []
    : (feedQuery.data?.pages ?? []).map((page) => page.movements.map((m) => m.id))
  const recurrenceLinkedIds = useQueries({
    queries: idBatches
      .filter((ids) => ids.length > 0)
      .map((ids) => ({
        queryKey: ['transactions', 'linked-recurrence-ids', ids] as const,
        queryFn: () => getRecurrenceLinkedTransactionIds(ids),
      })),
    combine: (results) => new Set(results.flatMap((r) => (r.data ? [...r.data] : []))),
  })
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

  // The quick chips' context: which cards there are, whether there is a household.
  const quickChipCtx = { cardIds, hasHousehold: household != null }
  const surface = { quickChips: quickChipCtx, showAccountFilter: accounts.length >= 2 }
  const activeCount = activeFilterCount(filters, surface)

  // Active-filter chips (removable): the list, order and what each one removes
  // come from the shared module; only the words are native. A filter a lit
  // quick chip already shows has no text chip. The query has its own control.
  const chips: ActiveFilterChip[] = activeFilterChips(filters, surface).map((chip) => ({
    key: chip.key,
    label: filterChipLabel(chip.key, filters, { t, locale, options, otherName, showCents }),
    onRemove: () => applyFilters(chip.clear(filters)),
  }))

  // The quick chips: drawing and name (the accessible label). Which chips
  // exist and what each toggles come from `@grana/transactions`, as on web.
  const quickChipLook: Record<QuickChipKey, { label: string; draw: (on: boolean) => React.ReactNode }> = {
    out: {
      label: t('transactions.filters.chip_out'),
      draw: (on) => <ArrowUpRight size={16} strokeWidth={2.4} color={on ? colors.white : colors.text} />,
    },
    in: {
      label: t('transactions.filters.chip_in'),
      draw: (on) => <ArrowDownLeft size={16} strokeWidth={2.4} color={on ? colors.white : colors.positive} />,
    },
    card: {
      label: t('transactions.filters.chip_card'),
      draw: (on) => <CreditCard size={16} color={on ? colors.white : colors.text} />,
    },
    recurring: {
      label: t('transactions.filters.chip_recurring'),
      draw: (on) => <RotateCw size={15} strokeWidth={2.4} color={on ? colors.white : accountColors.indigo} />,
    },
    usd: { label: t('transactions.filters.chip_usd'), draw: () => 'US$' },
    shared: {
      label: t('transactions.filters.chip_shared'),
      draw: (on) => <Users size={16} color={on ? colors.white : colors.slate} />,
    },
  }

  // Clearing does not wait for the debounce: the field empties and the search
  // goes in the same tap.
  const clearSearch = () => {
    setSearchDraft('')
    applyFilters({ ...filters, query: '' })
  }

  // Each day's rows sit on their own `Card` (`dayCards`, mirror of web's
  // Actividad), which the pale skeleton blocks need for contrast. The empty
  // state renders bare — MovementList draws its own dashed-border card.
  const list = (
    <MovementList
      movements={movements}
      perspective={{ kind: 'global' }}
      todayISO={todayISO}
      emptyState={emptyState}
      // The account in the subtitle only means something with several.
      showAccount={accounts.length >= 2}
      recurrenceLinkedIds={recurrenceLinkedIds}
      dayCards
      // Only set while drilled: the «2/6» is what tells the user the row is the
      // cuota of THIS month and not the whole purchase — which is exactly why
      // the amounts add up to the donut.
      installments={installments}
      // Not in the drilled list: it shows the caller's part of a shared
      // movement already, as the amount the donut counted.
      sharedViewer={drilling ? null : sharedViewer}
      onPressMovement={(m) => router.push(`/activity/${m.id}`)}
    />
  )

  return (
    <View className="flex-1 bg-page">
      {/* «Por revisar» is a header button, the one announcement of what waits
          for an answer: it reserves no space while reading, so the list never
          jumps, and nothing sits above the filters. */}
      <PageHeader
        title={t('nav.movements')}
        actions={<ReviewPendingButton origin="transactions" />}
      />
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-4 px-6 py-6"
        onScroll={onScroll}
        onContentSizeChange={onContentSizeChange}
      >
        {/* Toolbar: the search field, always in view, takes the free width;
            the filters button sits right of it with its count. The quick
            chips and the text chips go on the line below, scrolling sideways
            — the same layout as web at phone width (spec `activity`). */}
        <View className="gap-2.5">
          <View className="flex-row items-center gap-1.5">
            <View className="h-9 flex-1 flex-row items-center gap-2 rounded-[10px] border border-border bg-card px-3">
              <Search size={16} color={colors.textSoft} />
              <TextInput
                value={searchDraft}
                onChangeText={setSearchDraft}
                placeholder={t('transactions.filters.search_placeholder')}
                placeholderTextColor={colors.textSoft}
                accessibilityLabel={t('transactions.filters.search')}
                autoCorrect={false}
                returnKeyType="search"
                className="h-9 flex-1 py-0 text-sm text-text"
              />
              {searchDraft.length > 0 && (
                <Pressable
                  onPress={clearSearch}
                  accessibilityRole="button"
                  accessibilityLabel={t('transactions.filters.clear_search')}
                  hitSlop={10}
                >
                  <X size={16} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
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
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="items-center gap-1.5"
          >
            {quickChips(filters, quickChipCtx).map((chip) => (
              <ToggleChip
                key={chip.key}
                pressed={chip.on}
                label={quickChipLook[chip.key].label}
                // Chips apply at once, without the sheet's draft.
                onPressedChange={() => applyFilters(toggleQuickChip(filters, chip.key, quickChipCtx))}
              >
                {quickChipLook[chip.key].draw(chip.on)}
              </ToggleChip>
            ))}
            {chips.length > 0 && <ActiveFilterChips chips={chips} inline />}
          </ScrollView>
        </View>


        {listQuery.isPending ? (
          <MovementListSkeleton dayCards />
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
              <View className="gap-4">
                {/* Each day is its own card (`dayCards`), so the list is not
                    wrapped in one here. */}
                {list}
                {/* The next page loads after the last card. The drilled list is
                    a whole month of one category: it does not paginate. */}
                {!drilling && feedQuery.isFetchingNextPage && <MovementListSkeletonNextPage />}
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
        <TabBarSpacer />
      </KeyboardAwareScrollView>

      <MovementFiltersSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={applyFilters}
        options={options}
        // No month selector: Desde/Hasta are the period (spec `activity`).
        showDateRange
        showRecurrence
        sharedFilter={{ available: household != null, otherName }}
        onDraftChange={setDraft}
        draftCount={draftCount}
      />
    </View>
  )
}
