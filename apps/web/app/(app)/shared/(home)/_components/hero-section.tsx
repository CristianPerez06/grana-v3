'use client'

import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { BalanceCurrency } from '@grana/money-logic'
import { createClient } from '@/lib/backend/client'
import { cn } from '@/lib/utils'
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

// The month-over-month direction, as a badge: shape AND colour, so the
// direction survives a glance that never reaches the percentage.
//
// Up is `--warning`, the system's only warm tone, and NEVER red: red and
// terracotta are spoken for in Grana (what is due, what is overdue), and this
// is not a debt and not a deadline. Gold says "look at this" without saying
// "you did something wrong" — a household that spent more in December than in
// November did nothing wrong, it is December. Down is the card's green, the
// same one the reimbursement line uses for money that came back.
//
// The ink stays on the badge: the percentage itself is white in all three
// cases, so the figure never changes colour under the eye while the month moves.
/** Same geometry the Inicio donut uses: r=15.915 on a 36×36 box ⇒ circumference
 *  ≈ 100, so `strokeDasharray` takes the percentage with no conversion.
 *
 *  Drawn only in the card's narrow column, from `lg`. A phone keeps the bar:
 *  beside the names a ring leaves them about 70px, which truncates an ordinary
 *  first name, and shrinking the ring only moves that breaking point instead of
 *  removing it. Each form follows the shape it has — a bar where the space is
 *  wide and short, a ring where it is narrow and tall. */
const DONUT_R = 15.915
const DONUT_STROKE = 4.2

const WhoPaidDonut = ({
  arcs,
  className,
}: {
  arcs: { id: string; percent: number; offset: number; color: string }[]
  className: string
}) => (
  <svg viewBox="0 0 36 36" aria-hidden className={className}>
    {/* The track, so a ring that does not close still reads as a ring. */}
    <circle
      cx="18"
      cy="18"
      r={DONUT_R}
      fill="none"
      stroke="rgba(255,255,255,0.1)"
      strokeWidth={DONUT_STROKE}
    />
    {arcs.map((a) => (
      <circle
        key={a.id}
        cx="18"
        cy="18"
        r={DONUT_R}
        fill="none"
        stroke={a.color}
        strokeWidth={DONUT_STROKE}
        strokeDasharray={`${a.percent} ${100 - a.percent}`}
        strokeDashoffset={-a.offset}
        transform="rotate(-90 18 18)"
      />
    ))}
  </svg>
)

/** Cumulative start angle per tranche, in percent. Only tranches that actually
 *  took a share get an arc — a member whose net came out negative has no slice,
 *  exactly as they had no segment in the bar this replaced. */
const donutArcs = (tranches: { memberId: string; percent: number; color: string }[]) => {
  let offset = 0
  return tranches
    .filter((m) => m.percent > 0)
    .map((m) => {
      const arc = { id: m.memberId, percent: m.percent, offset, color: m.color }
      offset += m.percent
      return arc
    })
}

const TREND_ICON = { more: ArrowUpRight, less: ArrowDownRight, same: Minus } as const
const TREND_BADGE = {
  more: 'bg-warning/15 text-warning',
  less: 'bg-emerald-400/15 text-emerald-300',
  same: 'bg-white/10 text-navy-muted',
} as const

const TrendBadge = ({ kind }: { kind: keyof typeof TREND_ICON }) => {
  const Icon = TREND_ICON[kind]
  return (
    <span
      className={cn(
        'inline-flex size-[22px] flex-none items-center justify-center rounded-full',
        TREND_BADGE[kind],
      )}
    >
      <Icon size={14} strokeWidth={3} />
    </span>
  )
}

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
  // The direction is drawn as an arrow, so the full sentence travels anyway, as
  // the block's accessible text: an arrow says nothing to a screen reader.
  const trend = prior.data
    ? householdSpendingTrend(
        netOf(LEAD),
        householdSpendingSplit(prior.data, LEAD, members).net,
      )
    : null
  const priorLabel = monthLabel(toYm(previous)).split(' ')[0].toLowerCase()
  const trendSentence =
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
      {/* The card's NAME, alone on its row. It is not a datum, and every time it
          shared a row with one it lost: next to the USD figure it either got cut
          or pushed that figure onto a line of its own, where it landed at the
          left edge above an unrelated peso amount. */}
      <p className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-navy-muted">
        {t('dashboard.household_spend_net')}
      </p>

      {/* Two figures on one side, two qualifiers on the other.
          Left: the same question in two currencies — what the month cost the
          household, in pesos and in dollars.
          Right: how that compares with last month, and what it is made of.
          In that order, so the narrowest phone drops the composition to a line
          of its own and never splits a pair.

          Aligned by TOP, not by baseline. On a shared baseline the three start
          at three different heights, because they are three different type
          sizes: the 28px figure towered over the 17px percentage and both over
          the 12px rows. Every first line also carries `leading-none`, so the
          line box hugs the glyph and the tops that align are the ones the eye
          actually sees — a 12px row inside a 19.5px relaxed line box sits 4px
          below its own box and looked misaligned anyway. */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-3 sm:gap-x-8">
        <div>
          <span className="block text-[28px] font-black leading-none tabular-nums text-white sm:text-[38px]">
            {fmtMoney(netOf('ARS'), 'ARS')}
          </span>
          {/* The dollar net, presented like the Inicio card's: a currency pill
              and the amount, with no word qualifying it — the title already said
              "neto" two lines up. Only when the month actually moved dollars: a
              permanent USD $0,00 is a claim about nothing. */}
          {hasUSD && (
            <span className="mt-2.5 flex items-center gap-2.5">
              <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-extrabold leading-none text-emerald-300">
                USD
              </span>
              <span className="text-[16px] font-bold tabular-nums text-white/90">
                {fmtMoney(netOf('USD'), 'USD')}
              </span>
            </span>
          )}
        </div>

        {trend && trendSentence && (
          // Centred, not right-aligned: the month line belongs to the badge and
          // the percentage above it, so it is centred against THEM — whichever
          // of the two is wider sets the width and the other centres on it.
          <div className="flex flex-col items-center">
            {/* The sentence a screen reader gets, in full. The arrow replaced the
                word "más" on screen only. */}
            <span className="sr-only">{trendSentence}</span>
            {trend.kind === 'no_prior' ? (
              <span
                aria-hidden
                className="max-w-[150px] text-center text-[11.5px] font-semibold leading-snug text-navy-muted"
              >
                {trendSentence}
              </span>
            ) : (
              <>
                <span aria-hidden className="flex items-center gap-1.5">
                  <TrendBadge kind={trend.kind} />
                  <span className="text-[17px] font-extrabold leading-none tabular-nums text-white">
                    {trend.kind === 'same'
                      ? t('dashboard.trend_same_label')
                      : `${trend.percent}%`}
                  </span>
                </span>
                <span aria-hidden className="mt-1 text-[11px] font-semibold text-navy-muted">
                  {t('dashboard.trend_vs', { month: priorLabel })}
                </span>
              </>
            )}
          </div>
        )}

        {/* Two columns, not two right-aligned rows: the labels have different
            lengths, so aligning their right edges left the short one ("Gastaron")
            starting a few pixels in — it read as a stray indent. The grid aligns
            the labels on the left and the amounts on the right. */}
        <div className="grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-2 text-[12px] font-semibold leading-none text-navy-muted">
          <span>{t('dashboard.gross_label')}</span>
          <b className="text-right tabular-nums text-white">{fmtMoney(spendOf('ARS'), 'ARS')}</b>
          <span>{t('dashboard.reimb_label')}</span>
          <b className="text-right tabular-nums text-emerald-300">
            −{fmtMoney(reimbOf('ARS'), 'ARS')}
          </b>
        </div>
      </div>

      <p className="mt-3.5 text-xs font-medium text-navy-muted">
        {t('dashboard.your_net_share', { amount: fmtMoney(netShareOf('ARS'), 'ARS') })}
      </p>
      {netShareOf('USD') > 0.01 && (
        <p className="mt-0.5 text-xs font-semibold text-emerald-300">
          {t('dashboard.your_net_share_usd', { amount: fmtMoney(netShareOf('USD'), 'USD') })}
        </p>
      )}

      {/* Two questions, side by side once there is room for it.
          "Quién puso la plata" is a row per member — two, in a couple's
          household — and at the card's full width those two rows spent 912px
          saying two things while pushing everything below them down the page.
          "En qué gastaron" is the one that earns width: more rows, and a drill
          that opens movement descriptions inside them. So the split is 1/3 and
          2/3, not half and half.

          Only from `lg`. Narrower than that the wide column lands around 330px
          and the drill's "description … amount" rows start truncating the
          description, which is the only part of a movement that identifies it.
          Below `lg` — and therefore on a phone and on native — they stay
          stacked exactly as before.

          The two bars must NOT read as one scale: one divides people, the other
          categories. What keeps them apart is that each carries its own
          heading, the divider between the columns, and the palettes, which were
          deliberately kept disjoint (MEMBER_COLORS against CAT_FALLBACK). */}
      {showWhoPaid ? (
        <div className="mt-5 grid grid-cols-1 gap-y-5 border-t border-navy-border pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-x-5 lg:gap-y-0">
          <section>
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
            {/* Two forms of the same share, one per screen: the bar where the
                space is wide and short, the ring where the column is narrow
                and tall. Never both at once, and the names below keep the
                full width either way — which is what a ring beside them was
                taking away. */}
            <div className="mt-3 flex h-[11px] overflow-hidden rounded-md bg-white/10 lg:hidden">
              {tranches
                .filter((m) => m.percent > 0)
                .map((m) => (
                  <span
                    key={m.memberId}
                    style={{ width: `${m.percent}%`, backgroundColor: m.color }}
                  />
                ))}
            </div>
            <WhoPaidDonut
              arcs={donutArcs(tranches)}
              className="mx-auto mt-1 hidden size-[150px] lg:block"
            />
            <ul className="mt-3.5 flex flex-col gap-1.5">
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

          <SpendingBreakdown
            slices={breakdownSlices}
            movements={breakdownMovements}
            fallbackLabel={t('split.shared_label')}
            month={ym}
            className="border-t border-navy-border pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0"
          />
        </div>
      ) : (
        // Nothing to split in the headline's currency: the breakdown takes the
        // whole width rather than sitting in a third of it beside a gap.
        <SpendingBreakdown
          slices={breakdownSlices}
          movements={breakdownMovements}
          fallbackLabel={t('split.shared_label')}
            month={ym}
        />
      )}
    </article>
  )
}
