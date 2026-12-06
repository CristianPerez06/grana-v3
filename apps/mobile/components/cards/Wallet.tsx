import { useEffect, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { ChevronDown, ChevronRight } from 'lucide-react-native'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import type { CreditCardSummary } from '../../lib/cards/queries'
import {
  groupCardsByBank,
  applyFilter,
  countByFilter,
  sortCardsByDue,
  cardUsePercent,
  cardTone,
  type CardPredicateFilter,
  type BankGroup,
  type CardTone,
} from '@grana/cards'
import { accountColors } from '../../lib/colors'
import { useT } from '../../lib/locale-context'
import { useShowCents } from '../../lib/preferences-context'
import { useEyeMask } from '../dashboard/EyeMaskContext'
import { Segmented } from '../ui/Segmented'
import { WalletFilterChips } from './WalletFilterChips'

type Props = {
  cards: CreditCardSummary[]
}

const MASK = '••••••'

/** Grouped vs flat. Not a predicate — the predicates live in the chip row. */
type ViewMode = 'by-bank' | 'list'
const VIEW_MODES: ViewMode[] = ['by-bank', 'list']
const VIEW_MODE_KEY: Record<ViewMode, string> = { 'by-bank': 'by_bank', list: 'list' }

const DOT_CLASS: Record<CardTone, string> = {
  due: 'bg-negative',
  soon: 'bg-warning',
  ok: 'bg-emerald/40',
  empty: 'bg-text-soft',
}
const BADGE_BG: Record<CardTone, string> = {
  due: 'bg-negative/10',
  soon: 'bg-warning-soft',
  ok: 'bg-emerald/10',
  empty: 'bg-border-soft',
}
const BADGE_TEXT: Record<CardTone, string> = {
  due: 'text-negative',
  soon: 'text-warning-deep',
  ok: 'text-emerald',
  empty: 'text-text-muted',
}
const dayMonth = (iso: string | null): string => {
  if (!iso) return '—'
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

export const Wallet = ({ cards }: Props) => {
  const t = useT()
  // Two separate controls: the view mode groups or flattens, the filter narrows
  // the flat list. Keeping the filter across a round trip to "Por banco" means
  // peeking at the grouped view doesn't cost the user their selection.
  const [mode, setMode] = useState<ViewMode>('by-bank')
  const [filter, setFilter] = useState<CardPredicateFilter>('all')

  const groups = useMemo(() => groupCardsByBank(cards), [cards])
  const counts = useMemo(() => countByFilter(cards), [cards])

  // A refetch can empty the active filter; fall back rather than strand the
  // user on a list with no rows and no obvious way back.
  useEffect(() => {
    // Intentional: the fallback resets the stored filter, not just the one shown.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (counts[filter] === 0) setFilter('all')
  }, [counts, filter])

  if (cards.length === 0) {
    return (
      <View className="items-center rounded-xl border border-dashed border-border p-8">
        <Text className="text-center text-sm text-text-muted">{t('cards.list.carousel_empty')}</Text>
      </View>
    )
  }

  const modeOptions = VIEW_MODES.map((value) => ({
    value,
    label: t(`cards.compact.filters.${VIEW_MODE_KEY[value]}`),
  }))

  return (
    <View className="flex-col gap-3">
      <Segmented
        value={mode}
        options={modeOptions}
        onValueChange={(next) => setMode(next as ViewMode)}
        ariaLabel={t('cards.compact.filters.by_bank')}
      />

      {mode === 'by-bank' ? (
        <View className="flex-col gap-3">
          {groups.map((group) => (
            <BankGroupMobile key={group.key} group={group} />
          ))}
        </View>
      ) : (
        <>
          <WalletFilterChips value={filter} counts={counts} onValueChange={setFilter} />
          <View className="overflow-hidden rounded-xl border border-border bg-card">
            {sortCardsByDue(applyFilter(cards, filter)).map((card, i) => (
              <CompactRowMobile key={card.id} card={card} isFirst={i === 0} />
            ))}
          </View>
        </>
      )}
    </View>
  )
}

// ── Bank group (collapsible) ───────────────────────────────────────────────────

type GroupProps = {
  group: BankGroup
}

const BankGroupMobile = ({ group }: GroupProps) => {
  const t = useT()
  const showCents = useShowCents()
  const { masked } = useEyeMask()
  const [collapsed, setCollapsed] = useState(group.defaultCollapsed)

  // The chip only earns its width when there is urgency to report: "al día" and
  // "sin consumos" are already legible from the $0 total and the per-row dots.
  const showBadge = group.tone === 'due' || group.tone === 'soon'
  const badgeText = group.nextDueDate
    ? t('cards.month_hero.upcoming_due', { date: dayMonth(group.nextDueDate) })
    : t('cards.pill.ok')

  return (
    <View className="overflow-hidden rounded-xl border border-border bg-card">
      {/* Two lines: the header carries six pieces of information and a single
          row of them does not fit a phone width without crushing the text. */}
      <Pressable
        onPress={() => setCollapsed((c) => !c)}
        accessibilityRole="button"
        className="flex-row items-center gap-2.5 px-4 py-3"
      >
        {/* Two icons, not one rotated: a `transform` rotation on the SVG icon
            left the collapsed state with no chevron at all on iOS. */}
        {collapsed ? (
          <ChevronRight size={16} color="#8A94A3" />
        ) : (
          <ChevronDown size={16} color="#8A94A3" />
        )}

        <View className="min-w-0 flex-1 flex-col gap-1">
          <View className="flex-row items-center gap-2">
            <View
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: group.brandColor ?? accountColors.slate }}
            />
            <Text numberOfLines={1} className="min-w-0 flex-1 font-bold text-text">
              {group.name ?? t('cards.compact.group.no_bank')}
            </Text>
            {group.toPayARS > 0 && (
              <Text className="shrink-0 text-sm font-extrabold tabular-nums text-text">
                {masked ? MASK : formatARS(group.toPayARS, showCents)}
              </Text>
            )}
          </View>

          <View className="flex-row items-center gap-2">
            <Text numberOfLines={1} className="min-w-0 flex-1 text-[11px] text-text-muted">
              {t('cards.compact.group.summary', { count: group.count, inUse: group.inUseCount })}
            </Text>
            {showBadge && (
              <View className={`shrink-0 rounded-full px-2.5 py-1 ${BADGE_BG[group.tone]}`}>
                <Text className={`text-[10px] font-bold ${BADGE_TEXT[group.tone]}`}>{badgeText}</Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>

      {!collapsed && (
        <View className="border-t border-border">
          {group.cards.map((card, i) => (
            <CompactRowMobile key={card.id} card={card} isFirst={i === 0} />
          ))}
        </View>
      )}
    </View>
  )
}

// ── Compact 2-line row ──────────────────────────────────────────────────────────

/** A micro stacked label + value (CIERRE / 25/06) for the dense row's line 2. */
const MDateStat = ({ label, value }: { label: string; value: string }) => (
  <View>
    <Text className="text-[9px] font-bold uppercase tracking-wider text-text-soft">{label}</Text>
    <Text className="mt-0.5 text-[11px] font-semibold tabular-nums text-text-muted">{value}</Text>
  </View>
)

type RowProps = {
  card: CreditCardSummary
  isFirst: boolean
}

const CompactRowMobile = ({ card, isFirst }: RowProps) => {
  const t = useT()
  const router = useRouter()
  const showCents = useShowCents()
  const { masked } = useEyeMask()

  const period = card.activePeriod
  const pendingARS = period?.pendingAmountARS ?? 0
  const pendingUSD = period?.pendingAmountUSD ?? 0
  const hasUSD = card.currencies.some((c) => c.currency_code === 'USD' && c.is_active)
  const tone = cardTone(card)
  const pct = cardUsePercent(card)

  // No network monogram: the bank is already in the group header and the
  // network is usually in the card name, so that width goes to the name and to
  // a 7-digit amount. The status dot takes its place on the left, so the column
  // reads at a glance as "which card needs attention" (same row as web).
  return (
    <Pressable
      onPress={() => router.push(`/cards/${card.id}` as never)}
      accessibilityRole="button"
      accessibilityLabel={`${card.name}, ${t(`cards.pill.${tone}`)}`}
      className={`flex-row items-center gap-3 px-4 py-3 ${isFirst ? '' : 'border-t border-border-soft'}`}
    >
      <View className={`h-3 w-3 rounded-full ${DOT_CLASS[tone]}`} />

      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="text-[13px] font-bold text-text">
          {card.name}
        </Text>
        <View className="mt-1.5 flex-row items-end gap-3.5">
          <MDateStat label={t('cards.compact.row.close_label')} value={dayMonth(period?.end_date ?? null)} />
          <MDateStat label={t('cards.compact.row.due_label')} value={dayMonth(period?.due_date ?? null)} />
          <MDateStat
            label={t('cards.compact.row.uso_label')}
            value={pct !== null ? `${pct}%` : t('cards.compact.row.no_limit')}
          />
        </View>
      </View>

      <View className="shrink-0 items-end">
        <Text
          numberOfLines={1}
          className={`text-[13px] font-extrabold tabular-nums ${pendingARS === 0 ? 'text-text-soft' : 'text-text'}`}
        >
          {masked ? MASK : formatARS(pendingARS, showCents)}
        </Text>
        {hasUSD && pendingUSD !== 0 && (
          <Text numberOfLines={1} className="text-[10px] font-bold tabular-nums text-text-muted">
            {masked ? MASK : formatUSD(pendingUSD, showCents)}
          </Text>
        )}
      </View>
    </Pressable>
  )
}
