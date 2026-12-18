import { useMemo, useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { Card } from '../ui/Card'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Search, SlidersHorizontal, X } from 'lucide-react-native'
import {
  computeRunningBalances,
  formatDateISO,
  getTodayAR,
  runningBalanceCurrencies,
  type BalanceCurrency,
  type RunningBalanceRow,
} from '@grana/money-logic'
import {
  activeFilterChips,
  activeFilterCount,
  clearEmptyState,
  DEFAULT_MOVEMENTS_LIMIT,
  emptyFilters,
  emptyVariant,
  filtersSkipRows,
  MOVEMENTS_LIMIT_STEP,
  movesTheQuery,
  toFinancialMovement,
  type FinancialMovement,
  type MovementFiltersState,
  type TransactionWithDetails,
} from '@grana/transactions'
import { useLocale, useT } from '../../lib/locale-context'
import { useShowCents } from '../../lib/preferences-context'
import { colors } from '../../lib/colors'
import { applyAccountFilters } from '../../lib/accounts/movement-filters'
import { filterChipLabel } from '../../lib/transactions/filter-chips'
import { getMovementFilterOptions } from '../../lib/transactions/queries'
import { getRecurrenceLinkedTransactionIds } from '../../lib/recurrences/queries'
import { MovementList } from '../movements/MovementList'
import { MovementRowsSkeleton } from './MovementRowsSkeleton'
import { MovementFiltersSheet } from '../movements/MovementFiltersSheet'
import { ToolbarIconButton } from '../movements/ToolbarIconButton'
import {
  ActiveFilterChips,
  type ActiveFilterChip,
} from '../movements/ActiveFilterChips'

type Props = {
  /** The account's full history, ascending (calculation order). */
  movements: TransactionWithDetails[]
  accountId: string
  /** The account's currencies with their initial balance: where the running balance starts. */
  currencies: readonly { currency_code: BalanceCurrency; initial_balance: number | string }[]
  loading: boolean
}

// The account's movements as one continuous list (like a bank statement), with
// the toolbar on the title row: free-text search and a filters sheet (type / category / subcategory / «Desde / Hasta» / amount) with
// removable active-filter chips. Parity with the web account detail; rows are the
// shared `MovementList` the Movimientos tab uses.
export function MovementsSection({ movements, accountId, currencies, loading }: Props) {
  const t = useT()
  const locale = useLocale()
  const router = useRouter()
  const showCents = useShowCents()

  const [filters, setFilters] = useState<MovementFiltersState>(emptyFilters)
  const [searchMode, setSearchMode] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)

  // The sheet's draft while it is open, for «Ver N movimientos».
  const [draft, setDraft] = useState<MovementFiltersState | null>(null)

  // Options come from the CATALOG, same as the web account detail and the global
  // feed — one source for the shared sheet instead of two with different
  // semantics. The trade-off is accepted: the menu may offer a category with no
  // rows in this account.
  const optionsQuery = useQuery({
    queryKey: ['transactions', 'filter-options'] as const,
    queryFn: getMovementFilterOptions,
  })
  const options = optionsQuery.data

  // The derived `FinancialMovement` per row, which the filters need twice over:
  // the type axis is the DERIVED `kind` (not the `transaction_type` column) so
  // the shared sheet speaks one language on both surfaces, and the free-text
  // match runs on the same shared `movementMatchesText` web uses, which reads
  // this model. Derived once per movements load with `toFinancialMovement` — the
  // repo's single kind derivation — not on every filter interaction.
  const movementById = useMemo(() => {
    const map = new Map<string, FinancialMovement>()
    for (const tx of movements) map.set(tx.id, toFinancialMovement(tx))
    return map
  }, [movements])

  // Running balance (saldo corriente) per row — same shared functions as the web
  // account detail: snapshots over the FULL ascending history, and which
  // currencies to show decided once for the whole account.
  const running = useMemo(() => {
    const initial = {
      ARS: Number(currencies.find((c) => c.currency_code === 'ARS')?.initial_balance ?? 0),
      USD: Number(currencies.find((c) => c.currency_code === 'USD')?.initial_balance ?? 0),
    }
    const rows = movements as RunningBalanceRow[]
    return {
      snapshots: computeRunningBalances(rows, accountId, initial),
      currencies: runningBalanceCurrencies(
        rows,
        accountId,
        initial,
        currencies.map((c) => c.currency_code),
      ),
    }
  }, [movements, accountId, currencies])

  // Currency lens: an account that uses both currencies shows one ledger at a
  // time (ARS by default, the primary currency); the ARS | USD pills switch it.
  // It is the same `filters.currency` the filters sheet sets, so both controls
  // always agree — same rule as the web account detail.
  const showCurrencyLens = running.currencies.length > 1
  const lens: BalanceCurrency | null = filters.currency ?? running.currencies[0] ?? null

  const filtered = useMemo(
    () =>
      applyAccountFilters(movements, filters, movementById, accountId, lens).slice().reverse(),
    [movements, filters, movementById, accountId, lens],
  )
  // Continuous list, paged like web («Ver más»). It starts over only when what
  // is asked for changes: a change that leaves the result equal keeps the rows
  // the person expanded (spec `activity`).
  const [limit, setLimit] = useState(DEFAULT_MOVEMENTS_LIMIT)
  const [prevFilters, setPrevFilters] = useState(filters)
  if (prevFilters !== filters) {
    setPrevFilters(filters)
    if (movesTheQuery(prevFilters, filters)) setLimit(DEFAULT_MOVEMENTS_LIMIT)
  }
  const visible = useMemo(
    () =>
      filtered
        .slice(0, limit)
        .map((tx) => movementById.get(tx.id))
        .filter((m): m is FinancialMovement => m != null),
    [filtered, limit, movementById],
  )
  const hasMore = filtered.length > limit

  // «Ver N movimientos»: counted in memory over the same history and the same
  // match the list runs — the whole history is already loaded (like web).
  const draftCount = useMemo(
    () =>
      filtersOpen && draft
        ? applyAccountFilters(movements, draft, movementById, accountId, draft.currency ?? lens).length
        : null,
    [filtersOpen, draft, movements, movementById, accountId, lens],
  )

  // ↻ on the rows shown: which of them confirmed a recurring occurrence.
  const visibleIds = visible.map((m) => m.id)
  const linkedQuery = useQuery({
    queryKey: ['transactions', 'linked-recurrence-ids', visibleIds] as const,
    queryFn: () => getRecurrenceLinkedTransactionIds(visibleIds),
    enabled: visibleIds.length > 0,
  })
  const todayISO = formatDateISO(getTodayAR())
  // With the lens shown, the currency is not a filter: no badge count, no chip,
  // no block in the sheet (its «Limpiar todo» does not touch it either). The
  // account filter is not offered here: the list is one account.
  const surface = { currencyIsLens: showCurrencyLens, showAccountFilter: false }
  const activeCount = activeFilterCount(filters, surface)
  // Filters and a text search skip rows: a running balance over what is left
  // would be wrong, so it hides — but not for the currency lens or the dates
  // (shared rule, same as the web account detail).
  const showRunningBalance = !filtersSkipRows(filters)
  const variant = emptyVariant(filters, surface)

  // Active-filter chips (removable): list, order and removal from the shared
  // module; only the words are native. The query has its own control.
  const chips: ActiveFilterChip[] = activeFilterChips(filters, surface).map((chip) => ({
    key: chip.key,
    label: filterChipLabel(chip.key, filters, { t, locale, options, showCents }),
    onRemove: () => setFilters(chip.clear(filters)),
  }))

  const clearAll = () => {
    setSearchMode(false)
    setFilters(clearEmptyState(filters, surface))
  }

  const toggleSearch = () => {
    setSearchMode((prev) => {
      const next = !prev
      if (!next) setFilters((f) => ({ ...f, query: '' }))
      return next
    })
  }

  return (
    <Card className="gap-3 p-5">
      {/* Title row: «Movimientos» + Buscar / Filtros — same row
          as on web. No month navigator: the account reads as one continuous
          list, like a bank statement; «Desde / Hasta» in the filters finds a
          stretch. */}
      <View className="flex-row items-center justify-between gap-2">
        {/* Title + ARS | USD lens on the left — «Movimientos en pesos / en
            dólares». On a very narrow phone the lens wraps under the title. */}
        <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-1.5 gap-y-2">
          <Text className="text-[15px] font-bold text-text">{t('accounts.headers.movements')}</Text>
          {showCurrencyLens && lens && (
            <CurrencyLensPills
              value={lens}
              onChange={(currency) => setFilters((f) => ({ ...f, currency }))}
            />
          )}
        </View>
        <View className="flex-row items-center gap-1">
          <ToolbarIconButton
            icon={<Search size={16} color={searchMode ? colors.emeraldDeep : colors.textMuted} />}
            label={t('transactions.filters.search')}
            active={searchMode}
            onPress={toggleSearch}
          />
          <ToolbarIconButton
            icon={<SlidersHorizontal size={16} color={activeCount > 0 ? colors.emeraldDeep : colors.textMuted} />}
            label={t('transactions.filters.filters_button')}
            active={activeCount > 0}
            badge={activeCount > 0 ? activeCount : undefined}
            onPress={() => setFiltersOpen(true)}
          />
        </View>
      </View>

      {/* Inline search */}
      {searchMode && (
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center gap-2 rounded-lg border border-border bg-card px-3">
            <Search size={16} color={colors.textSoft} />
            <TextInput
              value={filters.query}
              onChangeText={(q) => setFilters((f) => ({ ...f, query: q }))}
              placeholder={t('transactions.filters.search_placeholder')}
              placeholderTextColor={colors.textSoft}
              autoFocus
              autoCorrect={false}
              className="h-11 flex-1 text-sm text-text"
            />
            {filters.query.length > 0 && (
              <Pressable
                onPress={() => setFilters((f) => ({ ...f, query: '' }))}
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

      {/* Active filter chips */}
      <ActiveFilterChips chips={chips} />


      {/* List — the same rows as the Movimientos tab (and as web), plus the
          running balance and the currency lens. Tapping opens the detail. */}
      {loading ? (
        <MovementRowsSkeleton />
      ) : visible.length === 0 ? (
        // Same empty variants as everywhere else (shared `emptyVariant`): with
        // filters or a search, say so and offer to clear them.
        <View className="items-center gap-2 py-6">
          <Text className="text-center text-sm text-text-muted">
            {variant === 'filter'
              ? t('transactions.empty.filter_title')
              : variant === 'search'
                ? t('transactions.empty.search_title')
                : t('accounts.movements_empty')}
          </Text>
          {variant !== 'none' && (
            <Pressable onPress={clearAll} accessibilityRole="button" hitSlop={6}>
              <Text className="text-sm font-semibold text-emerald">
                {variant === 'filter'
                  ? t('transactions.empty.clear_filters')
                  : t('transactions.empty.clear_search')}
              </Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View className="-mx-5">
          <MovementList
            movements={visible}
            perspective={{ kind: 'account', accountId }}
            todayISO={todayISO}
            runningBalances={showRunningBalance ? running.snapshots : null}
            currencyLens={lens}
            recurrenceLinkedIds={linkedQuery.data}
            onPressMovement={(m) => router.push(`/activity/${m.id}`)}
          />
        </View>
      )}

      {hasMore && (
        <Pressable
          onPress={() => setLimit((n) => n + MOVEMENTS_LIMIT_STEP)}
          accessibilityRole="button"
          className="items-center self-center rounded-xl border border-border px-4 py-2.5"
        >
          <Text className="text-sm font-semibold text-text">{t('common.load_more')}</Text>
        </Pressable>
      )}

      <MovementFiltersSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={filters}
        onApply={setFilters}
        options={options}
        showAccountFilter={false}
        showCurrencyFilter={!showCurrencyLens}
        showDateRange
        onDraftChange={setDraft}
        draftCount={draftCount}
      />
    </Card>
  )
}

/**
 * ARS | USD pills — the same control and look as the currency switch of
 * «¿En qué gasté?» (`CategorySpendingOverview`), so the two lenses read as one
 * app. Web renders the same control above the same list.
 */
function CurrencyLensPills({
  value,
  onChange,
}: {
  value: BalanceCurrency
  onChange: (currency: BalanceCurrency) => void
}) {
  return (
    <View className="flex-row items-center gap-0.5">
      {(['ARS', 'USD'] as const).map((code) => {
        const active = value === code
        return (
          <Pressable
            key={code}
            onPress={() => onChange(code)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            hitSlop={8}
            className={`rounded-full border px-2 py-1 ${
              active ? 'border-emerald bg-emerald-soft' : 'border-border-soft bg-card'
            }`}
          >
            <Text className={`text-[11px] ${active ? 'font-extrabold text-text' : 'text-text-soft'}`}>
              {code}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
