'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import type { BalanceCurrency } from '@grana/money-logic'
import { createClient } from '@/lib/supabase/client'
import {
  getSharedAccruedMovements,
  householdSpendingSplit,
  householdSpendingTrend,
  type SharedExpenseItem,
} from '@grana/shared'
import {
  groupSharedSpendingByCategory,
  sharedSpendingTotal,
  sharedReimbursementsTotal,
  sharedOwnNetShare,
} from '@/lib/shared/spending-breakdown'
import { translateCategoryLabel } from '@/lib/categories/display'
import { fmtMoney } from '../../_components/money'
import { SpendingBreakdown } from '../../_components/spending-breakdown'
import { useSharedMonth, type SharedMonth } from './shared-month-context'
import { CAT_FALLBACK, monthLabel } from './format'
import { HeroSkeleton } from './hero-skeleton'

export type HeroMember = { userId: string; fullName: string }

type Props = {
  /** Current-month accrued movements, server-rendered by the container. */
  initialData: SharedExpenseItem[]
  /** The month before the current one, for the comparison line. */
  initialPriorData: SharedExpenseItem[]
  /** Household members, current user first (stable colour per person). */
  members: HeroMember[]
}

type Slice = { key: string; label: string; color: string; value: number; pct: number }

// The currency the headline speaks: the per-person tranches must sum to it, so
// they are read in the same one. The category breakdown below has its own
// ARS/USD toggle — a different question, with its own total.
const LEAD: BalanceCurrency = 'ARS'

// Who-paid tranche colours. Literal values rather than tokens because the
// bar sits on the navy hero and these are the same three the native hero uses,
// so a person keeps their colour across platforms. Deliberately outside
// CAT_FALLBACK: the category bar lives right below and the two must not read
// as the same scale.
const MEMBER_COLORS = ['#3A6B8A', '#B56A5A', '#8A6E98']

const firstName = (n: string) => (n || '').trim().split(/\s+/)[0] || n

const prevMonth = ({ year, month }: SharedMonth): SharedMonth =>
  month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }

const toYm = ({ year, month }: SharedMonth): string => `${year}-${String(month).padStart(2, '0')}`

// Hero "Gasto del hogar · neto" for the month selected in the header navigator.
// The current month arrives server-rendered (seeded into the query cache); any
// other month is fetched client-side, so the page never navigates.
//
// It answers TWO questions about the same money and keeps them apart by label:
// "Te toca" is what the split ASSIGNED to this user, and "Quién puso la plata"
// is who FRONTED it. That they differ is not an error — it is where the debt in
// the other card comes from.
export const HeroSection = ({ initialData, initialPriorData, members }: Props) => {
  const t = useTranslations('shared')
  const tRoot = useTranslations()
  const tError = useTranslations('error')
  const { selected, ym, isCurrent } = useSharedMonth()
  const previous = prevMonth(selected)

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['shared', 'accrued', selected.year, selected.month],
    queryFn: () => getSharedAccruedMovements(createClient(), ym),
    initialData: isCurrent ? initialData : undefined,
    staleTime: 60_000,
  })

  // The comparison's own read. It never blocks the card: while it lands, the
  // line is simply absent — a figure with no comparison is still an answer.
  const prior = useQuery({
    queryKey: ['shared', 'accrued', previous.year, previous.month],
    queryFn: () => getSharedAccruedMovements(createClient(), toYm(previous)),
    initialData: isCurrent ? initialPriorData : undefined,
    staleTime: 60_000,
  })

  if (isPending) return <HeroSkeleton />
  if (isError) {
    return (
      <article className="bg-hero-navy text-white relative flex min-h-[210px] flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl border border-navy-border p-6 text-center shadow-[0_24px_60px_-42px_rgba(11,26,43,0.48)]">
        <p className="text-sm text-navy-muted">{tError('generic_title')}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-bold text-white transition-colors hover:bg-white/20"
        >
          {tError('retry_action')}
        </button>
      </article>
    )
  }

  const spending = data
  const spendOf = (c: BalanceCurrency) => sharedSpendingTotal(spending, c)
  const reimbOf = (c: BalanceCurrency) => sharedReimbursementsTotal(spending, c)
  const netOf = (c: BalanceCurrency) => spendOf(c) - reimbOf(c)
  const netShareOf = (c: BalanceCurrency) => sharedOwnNetShare(spending, c)
  const monthExpenses = spending.filter((e) => e.kind === 'expense')

  // ── Quién puso la plata ────────────────────────────────────────────────────
  // Net per person, attributed to whoever paid. `net` is the household's own
  // net, so `sum(byMember.net) === netOf(LEAD)` by construction: the tranches
  // close on the figure three centimetres above them.
  const split = householdSpendingSplit(spending, LEAD, members)
  const tranches = split.byMember.map((m, i) => ({
    ...m,
    label: firstName(m.memberName),
    color: MEMBER_COLORS[i % MEMBER_COLORS.length],
  }))
  const showWhoPaid = split.net > 0.01 && tranches.some((m) => m.net > 0.01)
  const hasUSD = spendOf('USD') > 0.01 || reimbOf('USD') > 0.01

  // ── Comparación con el mes anterior ───────────────────────────────────────
  const trend = prior.data
    ? householdSpendingTrend(
        netOf(LEAD),
        householdSpendingSplit(prior.data, LEAD, members).net,
      )
    : null
  const priorLabel = monthLabel(toYm(previous)).split(' ')[0].toLowerCase()
  const trendLine =
    trend === null
      ? null
      : trend.kind === 'no_prior'
        ? netOf(LEAD) > 0.01
          ? t('dashboard.trend_no_prior', { month: priorLabel })
          : null
        : trend.kind === 'same'
          ? t('dashboard.trend_same', { month: priorLabel })
          : trend.kind === 'more'
            ? t('dashboard.trend_more', { pct: trend.percent, month: priorLabel })
            : t('dashboard.trend_less', { pct: trend.percent, month: priorLabel })

  const breakdownOf = (c: BalanceCurrency): Slice[] => {
    const total = spendOf(c)
    if (total <= 0) return []
    return groupSharedSpendingByCategory(spending, c).map((g, i) => ({
      key: g.categoryId ?? 'none',
      label:
        translateCategoryLabel(g.name, g.canonicalName, g.isSystem, tRoot) ??
        t('split.shared_label'),
      color: g.color ?? CAT_FALLBACK[i % CAT_FALLBACK.length],
      value: g.value,
      pct: (g.value / total) * 100,
    }))
  }
  const breakdownSlices: Record<BalanceCurrency, Slice[]> = {
    ARS: breakdownOf('ARS'),
    USD: breakdownOf('USD'),
  }
  const breakdownMovements = monthExpenses.map((e) => ({
    id: e.id,
    key: e.categoryId ?? 'none',
    currency: e.currencyCode,
    description: e.description,
    amount: e.amount,
  }))

  return (
    <article className="bg-hero-navy text-white relative overflow-hidden rounded-3xl border border-navy-border p-5 shadow-[0_24px_60px_-42px_rgba(11,26,43,0.48)] sm:p-6">
      {/* The chip is pinned to the corner and the title wraps inside its own
          box, rather than both wrapping as flex items: with flex-wrap the chip
          fell to the next line at phone width and, alone on that line, landed
          at the LEFT — a dollar figure floating above an unrelated peso one. */}
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-[11px] font-extrabold uppercase tracking-[0.07em] text-navy-muted">
          {t('dashboard.household_spend_net')}
        </p>
        <span className="inline-flex flex-none items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-extrabold">
          <span className="text-emerald-300">USD</span>
          <span className="tabular-nums text-white">{fmtMoney(netOf('USD'), 'USD')}</span>
          <span className="text-navy-muted">{t('dashboard.net_in_usd')}</span>
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 sm:gap-x-8">
        <span className="text-[28px] font-black leading-none tabular-nums text-white sm:text-[38px]">
          {fmtMoney(netOf('ARS'), 'ARS')}
        </span>
        {/* Two columns, not two right-aligned rows: the labels have different
            lengths, so aligning their right edges left the short one ("Gastaron")
            starting a few pixels in — it read as a stray indent. The grid aligns
            the labels on the left and the amounts on the right. */}
        <div className="grid grid-cols-[auto_auto] items-center gap-x-4 text-[12px] font-semibold leading-relaxed text-navy-muted">
          <span>{t('dashboard.gross_label')}</span>
          <b className="text-right tabular-nums text-white">{fmtMoney(spendOf('ARS'), 'ARS')}</b>
          <span>{t('dashboard.reimb_label')}</span>
          <b className="text-right tabular-nums text-emerald-300">
            −{fmtMoney(reimbOf('ARS'), 'ARS')}
          </b>
        </div>
      </div>
      {trendLine && (
        <p className="mt-2.5 text-[12.5px] font-bold text-navy-muted">{trendLine}</p>
      )}
      <p className="mt-2 text-xs font-medium text-navy-muted">
        {t('dashboard.your_net_share', { amount: fmtMoney(netShareOf('ARS'), 'ARS') })}
      </p>
      {netShareOf('USD') > 0.01 && (
        <p className="mt-0.5 text-xs font-semibold text-emerald-300">
          {t('dashboard.your_net_share_usd', { amount: fmtMoney(netShareOf('USD'), 'USD') })}
        </p>
      )}

      {showWhoPaid && (
        <section className="mt-5 border-t border-navy-border pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-navy-muted">
              {t('dashboard.who_paid')}
            </h3>
            {/* The currency is implicit (these tranches sum to the headline),
                but a household that also moves USD deserves it said out loud. */}
            {hasUSD && (
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-extrabold text-navy-muted">
                {LEAD}
              </span>
            )}
          </div>
          <div className="mt-3 flex h-[11px] overflow-hidden rounded-md bg-white/10">
            {tranches
              .filter((m) => m.percent > 0)
              .map((m) => (
                <span
                  key={m.memberId}
                  style={{ width: `${m.percent}%`, backgroundColor: m.color }}
                />
              ))}
          </div>
          <ul className="mt-3 flex flex-col gap-1.5">
            {tranches.map((m) => (
              <li key={m.memberId} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2.5 flex-none rounded-sm"
                  style={{ backgroundColor: m.color }}
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-white">
                  {m.label}
                </span>
                <span className="tabular-nums text-[13px] font-extrabold text-white">
                  {fmtMoney(m.net, LEAD)}
                </span>
                <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-navy-muted">
                  {Math.round(m.percent)}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <SpendingBreakdown
        slices={breakdownSlices}
        movements={breakdownMovements}
        fallbackLabel={t('split.shared_label')}
      />
    </article>
  )
}
