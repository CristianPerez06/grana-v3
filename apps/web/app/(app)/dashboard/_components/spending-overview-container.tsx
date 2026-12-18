'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useQueries } from '@tanstack/react-query'
import {
  buildCategorySlices,
  DONUT_TOP,
  groupForDonut,
  MODE_ACCENT,
  NO_OTHERS_CAP,
  type CategoryBreakdown,
} from '@grana/money-logic'
import { activityHref } from '@grana/transactions'
import { UNCATEGORIZED_ID } from '@grana/dashboard'
import {
  CategorySpendingOverview,
  type CategorySpendingOverviewController,
} from '@/lib/transactions/components/category-spending-overview'
import { createClient } from '@/lib/backend/client'
import {
  getMonthCategoryBreakdown,
  getMonthIncomeBreakdown,
  hasUsdAccount,
} from '@/lib/transactions/queries'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { translateCategoryLabel } from '@/lib/categories/display'
import { useDashboardMonth } from './dashboard-month-context'
import { Card } from '@/components/ui/card'

/**
 * «¿En qué se fue?» on the dashboard (change `movements-become-activity`; spec
 * `spending-by-category`). It used to open Movimientos; it lives here now, and
 * Actividad is where it leads.
 *
 *   - The month is the dashboard's: the header's date line is the screen's only
 *     month control, so the card hides its own.
 *   - Mode (Egresos / Ingresos) and currency are the card's own state.
 *   - No in-card subcategory breakdown: tapping a category opens Actividad
 *     filtered by month + category + currency (+ type income in Ingresos),
 *     where the list adds up to the slice that was tapped.
 */
export function SpendingOverviewContainer() {
  const { selected } = useDashboardMonth()
  const month = `${selected.year}-${String(selected.month).padStart(2, '0')}`
  const [mode, setMode] = useState<'egresos' | 'ingresos'>('egresos')
  const [currency, setCurrency] = useState<'ARS' | 'USD'>('ARS')
  const router = useRouter()
  const t = useTranslations('transactions')
  const tRoot = useTranslations()
  const locale = useLocale()

  const [usdQ, expenseQ, incomeQ] = useQueries({
    queries: [
      {
        // Toggle visibility = "does the user use USD at all", month-independent.
        queryKey: QUERY_KEYS.hasUsdAccount,
        queryFn: () => hasUsdAccount(createClient()),
        staleTime: 30 * 60 * 1000,
      },
      {
        queryKey: QUERY_KEYS.breakdownExpense(month),
        queryFn: () => getMonthCategoryBreakdown(createClient(), month),
        enabled: mode === 'egresos',
      },
      {
        queryKey: QUERY_KEYS.breakdownIncome(month),
        queryFn: () => getMonthIncomeBreakdown(createClient(), month),
        enabled: mode === 'ingresos',
      },
    ],
  })
  const activeQ = mode === 'egresos' ? expenseQ : incomeQ

  const breakdown = useMemo<CategoryBreakdown | null>(() => {
    const raw = activeQ.data
    if (!raw) return null
    const rows = raw[currency].map((i) => ({
      ...i,
      label:
        i.categoryId === UNCATEGORIZED_ID
          ? t('spending.uncategorized')
          : (translateCategoryLabel(i.label, i.canonicalName ?? null, i.isSystem ?? false, tRoot) ??
            i.label),
    }))
    return buildCategorySlices(rows, { topN: NO_OTHERS_CAP, othersLabel: t('spending.others') })
  }, [activeQ.data, currency, t, tRoot])

  // The donut gets top-N + «Otros»; the ranking lists every category, so the
  // only thing that cannot be tapped is the donut's «Otros» arc.
  const donutBreakdown = useMemo(
    () => (breakdown ? groupForDonut(breakdown, DONUT_TOP, t('spending.others')) : null),
    [breakdown, t],
  )

  const credits = useMemo(() => {
    if (mode !== 'egresos' || !expenseQ.data) return []
    return expenseQ.data.credits[currency].map((i) => ({
      categoryId: i.categoryId,
      label:
        i.categoryId === UNCATEGORIZED_ID
          ? t('spending.uncategorized')
          : (translateCategoryLabel(i.label, i.canonicalName ?? null, i.isSystem ?? false, tRoot) ??
            i.label),
      color: i.color ?? null,
      value: i.value,
    }))
  }, [mode, currency, expenseQ.data, t, tRoot])

  const controller: CategorySpendingOverviewController = useMemo(
    () => ({
      // The month lives in the header; the card shows no control for it.
      onPrevMonth: () => {},
      onNextMonth: () => {},
      onSetCurrency: setCurrency,
      onSetMode: setMode,
      onSelectCategory: (categoryId) =>
        router.push(
          activityHref({
            month,
            categoryId,
            // Always explicit: the list has to add up to the tapped slice, and
            // that slice is in one currency.
            currency,
            ...(mode === 'ingresos' ? { type: 'income' as const } : {}),
          }),
        ),
    }),
    [router, month, currency, mode],
  )

  if (activeQ.isError) {
    return (
      <Card asChild className="px-5 py-6 text-center sm:px-7">
        <section>
          <p className="text-sm font-semibold text-text-soft">{t('spending.load_error')}</p>
        </section>
      </Card>
    )
  }
  if (!breakdown || !donutBreakdown || usdQ.data === undefined) {
    return <CategorySpendingOverviewSkeleton mode={mode} />
  }

  const monthLabel = new Date(selected.year, selected.month - 1, 1).toLocaleDateString(
    locale === 'en' ? 'en-US' : 'es-AR',
    { month: 'long', year: 'numeric' },
  )
  const ingresos = mode === 'ingresos'

  return (
    <CategorySpendingOverview
      monthLabel={monthLabel}
      hideMonthNav
      // Required by the component contract; unused while `controller` is set.
      prevHref="#"
      nextHref="#"
      egresosHref="#"
      ingresosHref="#"
      arsHref="#"
      usdHref="#"
      currency={currency}
      mode={mode}
      breakdown={donutBreakdown}
      rankingSlices={breakdown.slices}
      hasUsd={Boolean(usdQ.data)}
      month={month}
      controller={controller}
      credits={credits}
      labels={{
        eyebrow: ingresos ? t('spending.income_eyebrow') : t('spending.eyebrow'),
        baseEyebrow: ingresos ? t('spending.income_eyebrow') : t('spending.eyebrow'),
        centerLabel: ingresos ? t('spending.income_center_label') : t('spending.center_label'),
        categoriesCaptionTemplate: t.raw('spending.categories_caption') as string,
        offLedgerNote: t('spending.off_ledger_note'),
        seeDetail: t('spending.see_detail'),
        othersLabelTemplate: t.raw('spending.others_label') as string,
        seeAllCategories: t('spending.see_all_categories'),
        showLess: t('spending.show_less'),
        emptyMessage: ingresos ? t('spending.income_empty') : t('spending.empty'),
        modeEgresos: t('spending.mode_egresos'),
        modeIngresos: t('spending.mode_ingresos'),
        subtitle: ingresos ? t('spending.income_subtitle') : t('spending.subtitle_egresos'),
        creditsLabel: t('spending.credits_label'),
        netTotalLabel: t('spending.net_total_label'),
      }}
    />
  )
}

/**
 * Loading state for «¿En qué se fue?» (spec `dashboard`, loading requirement).
 *
 * The header is real from the first paint, for the mode the card is in: title,
 * subtitle and the Egresos / Ingresos tabs, which stay disabled until the data
 * arrives. Only the body — donut and ranking — is skeleton. The ARS | USD pills
 * are left out: whether they exist depends on a read.
 *
 * The tabs copy the real card's markup (`CategorySpendingOverview`): keep them
 * in step with it, or the card jumps when the data lands.
 */
export function CategorySpendingOverviewSkeleton({ mode }: { mode: 'egresos' | 'ingresos' }) {
  const t = useTranslations('transactions')
  const ingresos = mode === 'ingresos'

  return (
    <Card asChild className="flex flex-col gap-5 px-5 py-6 sm:px-7">
      <section
        aria-busy="true"
        aria-label={t('spending.loading')}
      >
        {/* Header row 1: title + subtitle (no month control on the dashboard). */}
        <div className="flex flex-col gap-0.5 min-w-0">
          <span
            className="text-xl font-extrabold tracking-tight"
            style={{ color: MODE_ACCENT[mode] }}
          >
            {ingresos ? t('spending.income_eyebrow') : t('spending.eyebrow')}
          </span>
          <p className="text-sm font-medium text-text-soft">
            {ingresos ? t('spending.income_subtitle') : t('spending.subtitle_egresos')}
          </p>
        </div>

        {/* Header row 2: the real mode tabs, inert and dimmed until the data
            arrives — the same treatment the native skeleton gives them. */}
        <div
          className="inline-flex w-fit gap-1 rounded-xl p-1 opacity-60 pointer-events-none"
          style={{ backgroundColor: '#EEF1F5' }}
        >
          {(['egresos', 'ingresos'] as const).map((key) => (
            <button
              key={key}
              type="button"
              disabled
              className="rounded-lg px-4 py-1.5 text-sm font-bold"
              style={
                mode === key
                  ? { backgroundColor: MODE_ACCENT[key], color: '#fff' }
                  : { color: '#6B7683' }
              }
            >
              {key === 'egresos' ? t('spending.mode_egresos') : t('spending.mode_ingresos')}
            </button>
          ))}
        </div>

        {/* Body: donut + ranking */}
        <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-center">
          <div className="size-[200px] shrink-0 rounded-full bg-muted animate-pulse" />
          <ul className="flex flex-1 min-w-0 w-full flex-col gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="flex items-center gap-3 min-w-0">
                <div className="size-2.5 shrink-0 rounded-full bg-muted animate-pulse" />
                <div className="h-3.5 flex-1 rounded bg-muted animate-pulse" />
                <div className="h-3 w-10 shrink-0 rounded bg-muted/70 animate-pulse" />
                <div className="h-3.5 w-20 shrink-0 rounded bg-muted animate-pulse" />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Card>
  )
}
