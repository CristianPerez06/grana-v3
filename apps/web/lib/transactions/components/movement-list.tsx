'use client'

import Link from 'next/link'
import { Plus } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { BalanceCurrency, MovementPerspective } from '@grana/money-logic'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { FinancialMovement } from '../movements'
import { MovementRow } from './movement-row'

/** Date arithmetic on an ISO day string (no timezone "today" — `todayISO` is provided). */
const addDaysISO = (iso: string, days: number): string => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

/** Why the list is empty + the relevant action callbacks. Absent ⇒ 'none'. */
export type MovementEmptyState = {
  variant: 'none' | 'search' | 'filter'
  /** Click handler for the "register first movement" CTA — typically opens the create drawer. */
  onAdd?: () => void
  /** Callback that clears the search ('search') or the filters ('filter'). */
  onClear?: () => void
  /** The active search term, for the 'search' message. */
  query?: string
  /**
   * Optional overrides for the 'none' variant copy. Actividad sets them to the
   * welcome (first time ever). When absent, the component falls back to the
   * generic 'none' strings.
   */
  title?: string
  body?: string
  cta?: string
}

type Props = {
  movements: FinancialMovement[]
  perspective: MovementPerspective
  /** Financial "today" (from getTodayAR) — used for the Hoy/Ayer group labels. */
  todayISO: string
  /** Show the account in each row's subtitle (only when the user has multiple accounts). */
  showAccount?: boolean
  recurrenceLinkedIds?: Set<string>
  /** Per-movement running balance snapshots (account view, no filters); null hides them. */
  runningBalances?: Map<string, Record<'ARS' | 'USD', number>> | null
  /** Account detail currency lens: each row shows only its leg and balance in this currency. */
  currencyLens?: BalanceCurrency | null
  /** Per-movement installment chip labels (e.g. "Cuota 2 de 6"), keyed by id. */
  installmentChips?: Map<string, string>
  /** Render the installment chip on a separate line below the subtitle (card statement layout). */
  installmentChipBelow?: boolean
  /** Group rows under date headers (Hoy / Ayer / weekday). On by default; pass false for a flat list. */
  groupByDate?: boolean
  /**
   * Each day on its own `Card`, with its label above it (Actividad). Off by
   * default: the account detail and the card statement already sit inside a
   * card of their own and would nest one. Only applies with `groupByDate`.
   */
  dayCards?: boolean
  /** Empty-state reason + actions. Absent ⇒ generic "no movements". */
  emptyState?: MovementEmptyState
  /**
   * The detail's `from` for rows of the global list, when it is not the bare
   * list: Activity passes the filters it was entered with, so «Volver» lands on
   * the same view (`activityFrom`). Ignored for the account perspective.
   */
  globalFrom?: string
  /** Passed to every row; see `MovementRow.sharedViewer`. */
  sharedViewer?: { currentUserId: string | null; otherName: string | null } | null
}

export const MovementList = ({
  movements,
  perspective,
  todayISO,
  showAccount = false,
  recurrenceLinkedIds,
  runningBalances = null,
  currencyLens = null,
  installmentChips,
  installmentChipBelow = false,
  groupByDate = true,
  dayCards = false,
  emptyState,
  globalFrom = 'transactions',
  sharedViewer = null,
}: Props) => {
  const t = useTranslations('transactions')
  const locale = useLocale()
  const localeCode = locale === 'en' ? 'en-US' : 'es-AR'

  if (movements.length === 0) {
    const variant = emptyState?.variant ?? 'none'
    const containerClass = 'rounded-lg border border-dashed border-border p-12 text-center'
    const clearClass = 'mt-4 inline-flex items-center text-sm font-medium text-primary hover:underline'

    const renderClearAction = (label: string) => {
      if (!emptyState?.onClear) return null
      return (
        <div>
          <button type="button" onClick={emptyState.onClear} className={clearClass}>
            {label}
          </button>
        </div>
      )
    }

    if (variant === 'search') {
      return (
        <div className={containerClass}>
          <p className="text-sm font-medium text-foreground">{t('empty.search_title')}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('empty.search_description', { query: emptyState?.query ?? '' })}
          </p>
          {renderClearAction(t('empty.clear_search'))}
        </div>
      )
    }

    if (variant === 'filter') {
      return (
        <div className={containerClass}>
          <p className="text-sm font-medium text-foreground">{t('empty.filter_title')}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t('empty.filter_description')}</p>
          {renderClearAction(t('empty.clear_filters'))}
        </div>
      )
    }

    const noneTitle = emptyState?.title ?? t('empty.title')
    const noneBody = emptyState?.body ?? t('list.global_empty_description')
    const noneCta = emptyState?.cta ?? t('empty.cta')
    return (
      <div className={containerClass}>
        <p className="text-sm font-medium text-foreground">{noneTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{noneBody}</p>
        {emptyState?.onAdd && (
          <div className="mt-4 flex justify-center">
            <Button size="sm" className="w-auto" onClick={emptyState.onAdd}>
              <Plus size={16} strokeWidth={2} aria-hidden />
              {noneCta}
            </Button>
          </div>
        )}
      </div>
    )
  }

  const yesterdayISO = addDaysISO(todayISO, -1)
  const formatGroupDate = (dateStr: string) => {
    if (dateStr === todayISO) return t('list.today')
    if (dateStr === yesterdayISO) return t('list.yesterday')
    const [y, m, d] = dateStr.split('-').map(Number)
    // «Viernes, 13 de noviembre»: only the first letter up. A CSS `capitalize`
    // used to turn the «de» into «De».
    return new Date(y, m - 1, d).toLocaleDateString(localeCode, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).replace(/^./, (c) => c.toUpperCase())
  }

  const backParam =
    perspective.kind === 'account' ? `account:${perspective.accountId}` : globalFrom

  const renderRow = (movement: FinancialMovement, rowIndex: number) => {
    const row = (
      <MovementRow
        movement={movement}
        perspective={perspective}
        showAccount={showAccount}
        isRecurrent={recurrenceLinkedIds?.has(movement.id) ?? false}
        runningBalanceSnapshot={runningBalances?.get(movement.id) ?? null}
        currencyLens={currencyLens}
        installmentChip={installmentChips?.get(movement.id) ?? null}
        installmentChipBelow={installmentChipBelow}
        sharedViewer={sharedViewer}
      />
    )
    const wrapperCls = rowIndex === 0 ? '' : 'border-t border-border-soft'
    if (!movement.detail_href) {
      return (
        <div key={movement.id} className={wrapperCls}>
          {row}
        </div>
      )
    }
    return (
      <Link
        key={movement.id}
        href={`${movement.detail_href}?from=${encodeURIComponent(backParam)}`}
        className={wrapperCls}
      >
        {row}
      </Link>
    )
  }

  if (!groupByDate) {
    return <div className="flex flex-col">{movements.map(renderRow)}</div>
  }

  const grouped = new Map<string, FinancialMovement[]>()
  for (const movement of movements) {
    const existing = grouped.get(movement.date) ?? []
    existing.push(movement)
    grouped.set(movement.date, existing)
  }

  // Grouping runs over every loaded page at once, so a page that continues a day
  // already on screen joins that day's card instead of opening a second one.
  if (dayCards) {
    return (
      <div className="flex flex-col gap-4">
        {Array.from(grouped.entries()).map(([date, dayMovements]) => (
          <section key={date}>
            <p className="px-1 pb-2 text-[12px] leading-4 font-extrabold text-muted-foreground">
              {formatGroupDate(date)}
            </p>
            <Card className="flex flex-col overflow-hidden">
              {dayMovements.map(renderRow)}
            </Card>
          </section>
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {Array.from(grouped.entries()).map(([date, dayMovements], dayIndex) => (
        <section
          key={date}
          className={dayIndex === 0 ? '' : 'border-t border-border-soft pt-3 mt-3'}
        >
          <p className="px-4 pb-2 text-[12px] font-extrabold text-muted-foreground">
            {formatGroupDate(date)}
          </p>
          <div className="flex flex-col">{dayMovements.map(renderRow)}</div>
        </section>
      ))}
    </div>
  )
}
