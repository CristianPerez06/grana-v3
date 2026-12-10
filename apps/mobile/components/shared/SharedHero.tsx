import { useMemo } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react-native'
import type { BalanceCurrency } from '@grana/money-logic'
import {
  householdSpendingSplit,
  householdSpendingTrend,
  type SharedExpenseItem,
} from '../../lib/shared/queries'
import { colors } from '../../lib/colors'
import { useT } from '../../lib/locale-context'
import { fmtMoney } from './money'
import { CAT_FALLBACK } from './ui'

type Member = { userId: string; fullName: string }

type Props = {
  items: SharedExpenseItem[]
  /** The month before the selected one, for the comparison line. */
  priorItems: SharedExpenseItem[]
  /** Lowercase month name of the previous month ("octubre"). */
  prevMonthLabel: string
  /** Household members, current user first (stable colour per person). */
  members: Member[]
}

// The currency the headline speaks: the per-person tranches must sum to it, so
// they are read in the same one.
const LEAD: BalanceCurrency = 'ARS'

// Who-paid tranche colours. The same three the web hero uses, so a person keeps
// their colour across platforms. Deliberately outside CAT_FALLBACK: the category
// bar lives right below and the two must not read as the same scale.
const MEMBER_COLORS = ['#3A6B8A', '#B56A5A', '#8A6E98']

const firstName = (n: string) => (n || '').trim().split(/\s+/)[0] || n

// The month-over-month direction, as a badge: shape AND colour, the same three
// looks as web's. Up is `--warning`, the system's only warm tone, and NEVER red
// — red and terracotta are spoken for in Grana (what is due, what is overdue),
// and this is neither a debt nor a deadline. Down is the card's green, the same
// one that means money which came back. The ink stays on the badge: the
// percentage is white in all three cases.
/** Same geometry web and the Inicio donut use: r=15.915 on a 36×36 box ⇒
 *  circumference ≈ 100, so `strokeDasharray` takes the percentage straight. */
const DONUT_SIZE = 92
const DONUT_R = 15.915
const DONUT_STROKE = 4.2

const WhoPaidDonut = ({
  arcs,
}: {
  arcs: { id: string; percent: number; offset: number; color: string }[]
}) => (
  <Svg viewBox="0 0 36 36" width={DONUT_SIZE} height={DONUT_SIZE}>
    {/* The track, so a ring that does not close still reads as a ring. */}
    <Circle
      cx="18"
      cy="18"
      r={DONUT_R}
      fill="none"
      stroke="rgba(255,255,255,0.1)"
      strokeWidth={DONUT_STROKE}
    />
    {arcs.map((a) => (
      <Circle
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
  </Svg>
)

/** Cumulative start angle per tranche, in percent. A member whose net came out
 *  negative gets no arc, exactly as they had no segment in the bar. */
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
  more: 'bg-warning-soft',
  less: 'bg-emerald-soft',
  same: 'bg-white/10',
} as const
const TREND_INK = { more: colors.warning, less: colors.mint, same: colors.navyMuted } as const

const TrendBadge = ({ kind }: { kind: keyof typeof TREND_ICON }) => {
  const Icon = TREND_ICON[kind]
  return (
    <View
      className={`h-[22px] w-[22px] items-center justify-center rounded-full ${TREND_BADGE[kind]}`}
    >
      <Icon size={14} strokeWidth={3} color={TREND_INK[kind]} />
    </View>
  )
}

const sumBy = (
  items: SharedExpenseItem[],
  currency: BalanceCurrency,
  kind: 'expense' | 'reimbursement',
) => items.filter((i) => i.currencyCode === currency && i.kind === kind).reduce((a, i) => a + i.amount, 0)

const ownNet = (items: SharedExpenseItem[], currency: BalanceCurrency) =>
  items
    .filter((i) => i.currencyCode === currency)
    .reduce((a, i) => a + (i.kind === 'expense' ? i.ownShare : -i.ownShare), 0)

type Cat = { key: string; label: string; amount: number; color: string; pct: number }

function categories(items: SharedExpenseItem[], fallbackLabel: string): Cat[] {
  const byCat = new Map<string, Cat>()
  let total = 0
  for (const i of items) {
    if (i.currencyCode !== 'ARS' || i.kind !== 'expense') continue
    total += i.amount
    const key = i.categoryId ?? '∅'
    const prev = byCat.get(key)
    if (prev) prev.amount += i.amount
    else
      byCat.set(key, {
        key,
        label: i.categoryName ?? fallbackLabel,
        amount: i.amount,
        color: i.categoryColor ?? CAT_FALLBACK[byCat.size % CAT_FALLBACK.length],
        pct: 0,
      })
  }
  const rows = [...byCat.values()].sort((a, b) => b.amount - a.amount)
  for (const r of rows) r.pct = total > 0 ? Math.round((r.amount / total) * 100) : 0
  return rows
}

// The Hogar spending hero: net household spend of the selected month (DEVENGADO)
// as the protagonist, bimoneda (USD subordinate), the user's own net share, the
// comparison with the previous month, who actually fronted the money, and the
// category breakdown (stacked bar + legend). Navigable via the month nav.
// Mirror of web's hero-section. Debt lives in its own DebtSection (today).
//
// It answers TWO questions about the same money and keeps them apart by label:
// "Te toca" is what the split ASSIGNED to this user, and "Quién puso la plata"
// is who FRONTED it. That they differ is not an error — it is where the debt in
// the DebtSection comes from.
export function SharedHero({ items, priorItems, prevMonthLabel, members }: Props) {
  const t = useT()

  const d = useMemo(() => {
    const grossARS = sumBy(items, 'ARS', 'expense')
    const reimbARS = sumBy(items, 'ARS', 'reimbursement')
    const grossUSD = sumBy(items, 'USD', 'expense')
    const reimbUSD = sumBy(items, 'USD', 'reimbursement')
    const split = householdSpendingSplit(items, LEAD, members)
    return {
      netARS: grossARS - reimbARS,
      ownNetARS: ownNet(items, 'ARS'),
      netUSD: grossUSD - reimbUSD,
      hasUSD: grossUSD > 0.01 || reimbUSD > 0.01,
      cats: categories(items, t('shared.split.shared_label')),
      tranches: split.byMember.map((m, i) => ({
        ...m,
        label: firstName(m.memberName),
        color: MEMBER_COLORS[i % MEMBER_COLORS.length],
      })),
      showWhoPaid: split.net > 0.01 && split.byMember.some((m) => m.net > 0.01),
      trend: householdSpendingTrend(
        grossARS - reimbARS,
        householdSpendingSplit(priorItems, LEAD, members).net,
      ),
    }
  }, [items, priorItems, members, t])

  // The direction is drawn as an arrow, so the full sentence travels anyway, as
  // the block's `accessibilityLabel`: an arrow says nothing to a screen reader.
  const trendSentence =
    d.trend.kind === 'no_prior'
      ? d.netARS > 0.01
        ? t('shared.dashboard.trend_no_prior', { month: prevMonthLabel })
        : null
      : d.trend.kind === 'same'
        ? t('shared.dashboard.trend_same', { month: prevMonthLabel })
        : d.trend.kind === 'more'
          ? t('shared.dashboard.trend_more', { pct: d.trend.percent, month: prevMonthLabel })
          : t('shared.dashboard.trend_less', { pct: d.trend.percent, month: prevMonthLabel })

  return (
    <View className="overflow-hidden rounded-3xl bg-navy p-5">
      {/* The card's NAME, alone on its row — it is not a datum and does not
          compete with one. The month is the month navigator's job, right above. */}
      <Text className="text-[10px] font-bold uppercase tracking-wider text-navy-muted">
        {t('shared.dashboard.household_spend_net')}
      </Text>

      {/* The two figures on the left (the same question in two currencies), the
          comparison with last month on the right. Mirror of web's hero. */}
      <View className="mt-2 flex-row flex-wrap items-start justify-between gap-3">
        <View className="min-w-0 shrink">
          <Text className="text-3xl font-extrabold text-white">{fmtMoney(d.netARS, 'ARS')}</Text>
          {/* Same presentation as the Inicio card's dollar line: a currency pill
              and the amount, with no word qualifying it. Only when the month
              actually moved dollars. */}
          {d.hasUSD && (
            <View className="mt-2.5 flex-row items-center gap-2.5">
              <View className="rounded-full bg-emerald-soft px-2.5 py-1">
                <Text className="text-[11px] font-extrabold text-mint">USD</Text>
              </View>
              <Text className="text-[15px] font-bold text-white/90">
                {fmtMoney(d.netUSD, 'USD')}
              </Text>
            </View>
          )}
        </View>

        {trendSentence && (
          <View
            accessible
            accessibilityLabel={trendSentence}
            className="shrink-0 items-center"
          >
            {d.trend.kind === 'no_prior' ? (
              <Text className="max-w-[140px] text-center text-[11.5px] font-semibold text-navy-muted">
                {trendSentence}
              </Text>
            ) : (
              <>
                <View className="flex-row items-center gap-1.5">
                  <TrendBadge kind={d.trend.kind} />
                  <Text className="text-[17px] font-extrabold text-white">
                    {d.trend.kind === 'same'
                      ? t('shared.dashboard.trend_same_label')
                      : `${d.trend.percent}%`}
                  </Text>
                </View>
                <Text className="mt-1 text-[11px] font-semibold text-navy-muted">
                  {t('shared.dashboard.trend_vs', { month: prevMonthLabel })}
                </Text>
              </>
            )}
          </View>
        )}
      </View>

      <Text className="mt-3 text-xs font-medium text-navy-muted">
        {t('shared.dashboard.your_net_share', { amount: fmtMoney(d.ownNetARS, 'ARS') })}
      </Text>

      {d.showWhoPaid && (
        <View className="mt-4 border-t border-white/10 pt-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-navy-muted">
              {t('shared.dashboard.who_paid')}
            </Text>
            {/* The currency is implicit (these tranches sum to the headline),
                but a household that also moves USD deserves it said out loud. */}
            {d.hasUSD && (
              <View className="rounded-full bg-white/10 px-2 py-0.5">
                <Text className="text-[10px] font-bold text-navy-muted">{LEAD}</Text>
              </View>
            )}
          </View>
          {/* A ring, not a bar: the same chart web draws, in the arrangement a
              phone has room for — ring beside the names, not above them. */}
          <View className="mt-3.5 flex-row items-center gap-4">
            <WhoPaidDonut arcs={donutArcs(d.tranches)} />
            <View className="min-w-0 flex-1 flex-col gap-1.5">
              {d.tranches.map((m) => (
                <View key={m.memberId} className="flex-row items-center gap-2">
                  <View className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: m.color }} />
                  <Text className="flex-1 text-[13px] font-bold text-white" numberOfLines={1}>
                    {m.label}
                  </Text>
                  <Text className="text-[13px] font-extrabold text-white">
                    {fmtMoney(m.net, LEAD)}
                  </Text>
                  <Text className="w-9 text-right text-[11px] font-semibold text-navy-muted">
                    {Math.round(m.percent)}%
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      {d.cats.length > 0 && (
        <View className="mt-4 border-t border-white/10 pt-4">
          <Text className="text-[10px] font-bold uppercase tracking-wider text-navy-muted">
            {t('shared.dashboard.spent_on')}
          </Text>
          <View className="mt-3 h-2.5 flex-row overflow-hidden rounded-md bg-white/10">
            {d.cats.map((c) => (
              <View key={c.key} style={{ width: `${c.pct}%`, backgroundColor: c.color }} />
            ))}
          </View>
          <View className="mt-3 flex-col gap-1.5">
            {d.cats.map((c) => (
              <View key={c.key} className="flex-row items-center gap-2">
                <View className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: c.color }} />
                <Text className="flex-1 text-[13px] font-bold text-white" numberOfLines={1}>
                  {c.label}
                </Text>
                <Text className="text-[13px] font-extrabold text-white">
                  {fmtMoney(c.amount, 'ARS')}
                </Text>
                <Text className="w-8 text-right text-[11px] font-semibold text-navy-muted">
                  {c.pct}%
                </Text>
              </View>
            ))}
          </View>

          {/* The month's full list, reserved. The movements feed cannot filter a
              household yet, so the access exists disabled rather than opening a
              screen that would show the wrong rows. The "soon" label is visible
              text, not a tooltip: there is no hover on a phone, and a dead
              control with no explanation reads as a broken one. */}
          <View className="mt-3 border-t border-white/10 pt-3">
            <Pressable
              disabled
              accessibilityRole="button"
              accessibilityState={{ disabled: true }}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-white/5 py-2.5"
            >
              <Text className="text-[13px] font-bold text-navy-muted">
                {t('shared.dashboard.view_all')}
              </Text>
              <View className="rounded-full bg-white/10 px-2 py-0.5">
                <Text className="text-[10px] font-bold uppercase tracking-wide text-navy-muted">
                  {t('shared.dashboard.soon')}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  )
}
