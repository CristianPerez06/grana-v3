import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  buildCategorySlices,
  DONUT_TOP,
  groupForDonut,
  NO_OTHERS_CAP,
  type CategoryBreakdown,
} from '@grana/money-logic'
import { activityParamsRecord } from '@grana/transactions'
import { UNCATEGORIZED_ID } from '@grana/dashboard'
import {
  useHasUsdAccount,
  useMonthCategoryBreakdown,
  useMonthIncomeBreakdown,
} from '../../lib/dashboard/queries'
import { useT } from '../../lib/locale-context'
import { CategorySpendingOverview, type CategorySpendingCredit } from './CategorySpendingOverview'
import { CategorySpendingOverviewSkeleton } from './CategorySpendingOverviewSkeleton'
import { useDashboardMonth } from './DashboardMonthContext'

/**
 * «¿En qué se fue?» on the dashboard (change `movements-become-activity`; spec
 * `spending-by-category`). Mirror of web's `SpendingOverviewContainer`.
 *
 *   - The month is the dashboard's (the header's date line).
 *   - Mode (Egresos / Ingresos) and currency are the card's own state.
 *   - No in-card subcategory breakdown: tapping a category opens Actividad
 *     filtered by month + category + currency (+ type income in Ingresos), where
 *     the list adds up to the slice that was tapped.
 */
export function SpendingOverviewContainer() {
  const t = useT()
  const router = useRouter()
  const { selected } = useDashboardMonth()
  const month = `${selected.year}-${String(selected.month).padStart(2, '0')}`
  const [mode, setMode] = useState<'egresos' | 'ingresos'>('egresos')
  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS')

  const usdQ = useHasUsdAccount()
  const categoryQ = useMonthCategoryBreakdown(selected.year, selected.month, mode === 'egresos')
  const incomeQ = useMonthIncomeBreakdown(selected.year, selected.month, mode === 'ingresos')
  const activeQ = mode === 'ingresos' ? incomeQ : categoryQ

  const relabel = <
    T extends { categoryId: string; label: string; canonicalName?: string | null; isSystem?: boolean },
  >(
    row: T,
  ): T =>
    row.categoryId === UNCATEGORIZED_ID
      ? { ...row, label: t('transactions.spending.uncategorized') }
      : row.isSystem && row.canonicalName
        ? { ...row, label: t(`categories.${row.canonicalName}`) }
        : row

  // Every category, uncapped, for the ranking; the donut regroups to top-N.
  const rankingBreakdown = useMemo<CategoryBreakdown | null>(() => {
    const raw = activeQ.data
    if (!raw) return null
    return buildCategorySlices(raw[currency].map(relabel), {
      topN: NO_OTHERS_CAP,
      othersLabel: t('transactions.spending.others'),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQ.data, currency, t])

  const donutBreakdown = useMemo(
    () =>
      rankingBreakdown
        ? groupForDonut(rankingBreakdown, DONUT_TOP, t('transactions.spending.others'))
        : null,
    [rankingBreakdown, t],
  )

  const credits = useMemo<CategorySpendingCredit[]>(() => {
    if (mode !== 'egresos' || !categoryQ.data) return []
    return categoryQ.data.credits[currency].map((row) => ({
      categoryId: row.categoryId,
      label: relabel(row).label,
      color: row.color ?? null,
      value: row.value,
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currency, categoryQ.data, t])

  if (activeQ.isError) {
    return (
      <View className="rounded-xl border border-dashed border-border px-4 py-6">
        <Text className="text-center text-[13px] text-text-muted">
          {t('transactions.spending.load_error')}
        </Text>
      </View>
    )
  }

  if (!rankingBreakdown || !donutBreakdown || usdQ.data === undefined) {
    return <CategorySpendingOverviewSkeleton />
  }

  return (
    <CategorySpendingOverview
      breakdown={donutBreakdown}
      rankingSlices={rankingBreakdown.slices}
      currency={currency}
      mode={mode}
      hasUsd={Boolean(usdQ.data)}
      selectedRowId={null}
      // Never inside a category here: the card hands off to Actividad instead.
      onClearCategory={() => {}}
      credits={credits}
      onSetMode={setMode}
      onSetCurrency={setCurrency}
      onSelectCategory={(categoryId) =>
        router.push({
          pathname: '/activity',
          params: activityParamsRecord({
            month,
            categoryId,
            // Always explicit: the list has to add up to the tapped slice, and
            // that slice is in one currency.
            currency,
            ...(mode === 'ingresos' ? { type: 'income' as const } : {}),
          }),
        })
      }
    />
  )
}
