'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { Card } from '@/components/ui/card'
import { Segmented } from '@/components/ui/segmented'
import { cn } from '@/lib/utils'
import type { CreditCardSummary } from '@/lib/cards/queries'
import {
  groupCardsByBank,
  applyFilter,
  countByFilter,
  sortCardsByDue,
  cardUsePercent,
  cardTone,
  cardAccent,
  cardMonogram,
  formatDayMonth,
  CARD_PREDICATE_FILTERS,
  type CardPredicateFilter,
  type BankGroup,
  type CardTone,
} from '@grana/cards'
import { CardStatusPill, CARD_TONE_DOT_CLASS } from './card-status-pill'
import { WalletFilterChips } from './wallet-filter-chips'

type Props = {
  cards: CreditCardSummary[]
  /** Map of network id → display name, for each row's monogram + meta. */
  networkNames: Record<string, string>
  showCents?: boolean
}

/** Grouped vs flat. Not a predicate — the predicates are the chip row. */
type ViewMode = 'by-bank' | 'list'
const VIEW_MODES: ViewMode[] = ['by-bank', 'list']

/** The five segments the wide control offers: the mode, then every predicate. */
const WIDE_OPTIONS: (ViewMode | CardPredicateFilter)[] = ['by-bank', ...CARD_PREDICATE_FILTERS]

const FILTER_KEY: Record<ViewMode | CardPredicateFilter, string> = {
  'by-bank': 'by_bank',
  list: 'list',
  all: 'all',
  'in-use': 'in_use',
  'due-soon': 'due_soon',
  'with-balance': 'with_balance',
}

const BADGE_TONE: Record<CardTone, string> = {
  due: 'bg-terracotta-soft text-terracotta',
  soon: 'bg-warning-soft text-warning-deep',
  ok: 'bg-emerald-soft text-emerald-deep',
  empty: 'bg-border-soft text-text-muted',
}

export const CardsCompactView = ({ cards, networkNames, showCents = false }: Props) => {
  const t = useTranslations('cards')
  // Two independent axes, one state. The mode groups or flattens; the filter
  // narrows the flat list. Keeping the filter across a round trip to "Por banco"
  // means peeking at the grouped view doesn't cost the user their selection.
  const [mode, setMode] = useState<ViewMode>('by-bank')
  const [filter, setFilter] = useState<CardPredicateFilter>('all')

  const groups = useMemo(() => groupCardsByBank(cards), [cards])
  const counts = useMemo(() => countByFilter(cards), [cards])

  // A refetch can empty the active filter; fall back rather than strand the user
  // on a list with no rows and no obvious way back. Both control layouts disable
  // a zero-count predicate, so a fresh `counts` is the only thing that can get
  // us here. Adjusted during render (React's "adjusting state when props
  // change") instead of in an effect: this is derived state, not synchronisation
  // with an external system, and `set-state-in-effect` reserves its escape hatch
  // for mount-time bridges. The reset is sticky on purpose — a later refetch
  // that repopulates the predicate must not yank the view back under the user.
  const [checkedCounts, setCheckedCounts] = useState(counts)
  if (counts !== checkedCounts) {
    setCheckedCounts(counts)
    if (counts[filter] === 0) setFilter('all')
  }

  const modeOptions = VIEW_MODES.map((value) => ({
    value,
    label: t(`compact.filters.${FILTER_KEY[value]}`),
  }))

  // The wide control is a projection of the same state, not a state of its own:
  // "Por banco" reflects the grouped mode, any predicate implies the flat one.
  // That is what makes crossing the breakpoint keep the current selection.
  const wideOptions = WIDE_OPTIONS.map((value) => ({
    value,
    label: t(`compact.filters.${FILTER_KEY[value]}`),
    disabled: value !== 'by-bank' && counts[value as CardPredicateFilter] === 0,
  }))

  const selectWide = (next: string) => {
    if (next === 'by-bank') setMode('by-bank')
    else {
      setMode('list')
      setFilter(next as CardPredicateFilter)
    }
  }

  const networkLabel = (card: CreditCardSummary): string | null =>
    card.network_id ? (networkNames[card.network_id] ?? card.other_network_name) : card.other_network_name

  return (
    <div className="flex flex-col gap-4">
      {/* Two control layouts, both mounted, swapped by CSS. A JS media query
          (`useIsMobile`) returns false until mounted, which would flash the
          five crushed segments on a phone — the very thing this replaces. The
          hidden one is `display: none`, so it leaves the a11y tree and the tab
          order: there is never a second radiogroup exposed. */}
      <div className="flex flex-col gap-3 md:hidden">
        <Segmented
          value={mode}
          options={modeOptions}
          onValueChange={(next) => setMode(next as ViewMode)}
          ariaLabel={t('compact.filters.by_bank')}
        />
        {mode === 'list' && (
          <WalletFilterChips value={filter} counts={counts} onValueChange={setFilter} />
        )}
      </div>

      <div className="hidden md:block">
        <Segmented
          value={mode === 'by-bank' ? 'by-bank' : filter}
          options={wideOptions}
          onValueChange={selectWide}
          ariaLabel={t('compact.filters.by_bank')}
        />
      </div>

      {mode === 'by-bank' ? (
        <div className="flex flex-col gap-3">
          {groups.map((group) => (
            <BankGroupCard
              key={group.key}
              group={group}
              networkLabel={networkLabel}
              showCents={showCents}
            />
          ))}
        </div>
      ) : (
        <Card>
          <ul className="flex flex-col">
            {sortCardsByDue(applyFilter(cards, filter)).map((card) => (
              <li key={card.id} className="border-t border-border-soft first:border-t-0">
                <CompactCardRow card={card} networkLabel={networkLabel} showCents={showCents} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

// ── Bank group (collapsible) ───────────────────────────────────────────────────

type GroupProps = {
  group: BankGroup
  networkLabel: (card: CreditCardSummary) => string | null
  showCents: boolean
}

const BankGroupCard = ({ group, networkLabel, showCents }: GroupProps) => {
  const t = useTranslations('cards')
  const [collapsed, setCollapsed] = useState(group.defaultCollapsed)
  const bodyId = `bank-group-${group.key}`

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        aria-controls={bodyId}
        className="flex w-full items-center gap-3 bg-card px-4 py-3 text-left transition-colors hover:bg-border-soft/40"
      >
        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-text-soft transition-transform', collapsed && '-rotate-90')}
          aria-hidden
        />

        {/* Phone width: two lines, like the native app. One line cannot hold
            name + summary + total + badge at 360px without crushing the name
            to a single letter. Both layouts are mounted and swapped by CSS so
            the first paint is already the right one. */}
        <span className="flex min-w-0 flex-1 flex-col gap-1 md:hidden">
          <span className="flex items-center gap-2">
            <GroupDot group={group} />
            <span className="min-w-0 flex-1 truncate font-bold">
              {group.name ?? t('compact.group.no_bank')}
            </span>
            {group.toPayARS > 0 && (
              <span className="shrink-0 text-sm font-extrabold tabular-nums">
                {formatARS(group.toPayARS, showCents)}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[11px] text-text-muted">
              {t('compact.group.summary', { count: group.count, inUse: group.inUseCount })}
            </span>
            {/* Without urgency the badge does not earn its width here: the $0
                and the per-row dots already say "al día" / "sin consumos". */}
            {(group.tone === 'due' || group.tone === 'soon') && <GroupBadge group={group} />}
          </span>
        </span>

        <span className="hidden min-w-0 flex-1 items-center gap-3 md:flex">
          <GroupDot group={group} />
          <span className="min-w-0 truncate font-bold">{group.name ?? t('compact.group.no_bank')}</span>
          <span className="shrink-0 text-xs text-text-muted">
            {t('compact.group.summary', { count: group.count, inUse: group.inUseCount })}
          </span>
          <span className="flex-1" />
          {group.toPayARS > 0 && (
            <span className="text-right text-sm font-extrabold tabular-nums">
              {formatARS(group.toPayARS, showCents)}
              <span className="block text-[10px] font-semibold text-text-soft">
                {t('compact.group.to_pay')}
              </span>
            </span>
          )}
          <GroupBadge group={group} />
        </span>
      </button>

      {!collapsed && (
        <ul id={bodyId} className="flex flex-col border-t border-border">
          {group.cards.map((card) => (
            <li key={card.id} className="border-t border-border-soft first:border-t-0">
              <CompactCardRow card={card} networkLabel={networkLabel} showCents={showCents} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

const GroupDot = ({ group }: { group: BankGroup }) => (
  <span
    className="h-2.5 w-2.5 shrink-0 rounded-full"
    style={{ backgroundColor: group.brandColor ?? 'var(--account-slate)' }}
    aria-hidden
  />
)

const GroupBadge = ({ group }: { group: BankGroup }) => {
  const t = useTranslations('cards')
  // Neutral groups show only their tone ("al día" / "sin consumos"); due/soon
  // groups show the nearest due date so an urgent bank is legible even when
  // collapsed.
  const showDate = (group.tone === 'due' || group.tone === 'soon') && group.nextDueDate !== null
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums',
        BADGE_TONE[group.tone],
      )}
    >
      {showDate
        ? t('month_hero.upcoming_due', { date: formatDayMonth(group.nextDueDate) })
        : t(group.tone === 'empty' ? 'pill.empty' : 'pill.ok')}
    </span>
  )
}

// ── Compact 2-row card ─────────────────────────────────────────────────────────

/** A micro stacked label + value (CIERRE / 25·06) for the dense row's line 2. */
const DateStat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex shrink-0 flex-col leading-none">
    <span className="text-[10px] font-bold uppercase tracking-wider text-text-soft">{label}</span>
    <span className="mt-1 text-xs font-semibold tabular-nums text-text-muted">{value}</span>
  </div>
)

type RowProps = {
  card: CreditCardSummary
  networkLabel: (card: CreditCardSummary) => string | null
  showCents: boolean
}

const CompactCardRow = ({ card, networkLabel, showCents }: RowProps) => {
  const t = useTranslations('cards')
  const accent = cardAccent(card, card.institution)
  const period = card.activePeriod
  const pendingARS = period?.pendingAmountARS ?? 0
  const pendingUSD = period?.pendingAmountUSD ?? 0
  const hasUSD = card.currencies.some((c) => c.currency_code === 'USD' && c.is_active)
  const tone = cardTone(card)
  const pct = cardUsePercent(card)
  const network = networkLabel(card)
  const monogram = (network?.trim()?.[0] ?? cardMonogram(card.name)).toUpperCase()

  const amount = (
    <div className="shrink-0 text-right tabular-nums">
      <p className={cn('whitespace-nowrap font-extrabold', pendingARS === 0 && 'text-text-soft')}>
        {formatARS(pendingARS, showCents)}
      </p>
      {hasUSD && pendingUSD !== 0 && (
        <p className="whitespace-nowrap text-xs font-bold text-text-muted">{formatUSD(pendingUSD, showCents)}</p>
      )}
    </div>
  )

  const dates = (
    <div className="mt-2 flex items-end gap-4">
      <DateStat label={t('compact.row.close_label')} value={formatDayMonth(period?.end_date ?? null)} />
      <DateStat label={t('compact.row.due_label')} value={formatDayMonth(period?.due_date ?? null)} />
      <DateStat
        label={t('compact.row.uso_label')}
        value={pct !== null ? `${pct}%` : t('compact.row.no_limit')}
      />
    </div>
  )

  return (
    <Link
      href={`/cards/${card.id}`}
      className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-border-soft/40"
    >
      {/* Phone width (mirrors the native row): no network monogram and no pill.
          The bank is already in the group header and the network is usually in
          the card name; that width goes to the name and to a 7-digit amount.
          The status is the bare tone dot, on the left, so the column reads at a
          glance as "which card needs attention". */}
      <div className="flex min-w-0 flex-1 items-center gap-3 md:hidden">
        <span className={cn('h-3 w-3 shrink-0 rounded-full', CARD_TONE_DOT_CLASS[tone])} aria-hidden />
        <span className="sr-only">{t(`pill.${tone}`)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold leading-tight">{card.name}</p>
          {dates}
        </div>
        {amount}
      </div>

      <div className="hidden min-w-0 flex-1 items-start gap-3 md:flex">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-sm font-extrabold text-white"
          style={{ backgroundColor: accent }}
          aria-hidden
        >
          {monogram}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 truncate font-bold leading-tight">{card.name}</p>
            <div className="flex shrink-0 items-center gap-3">
              {amount}
              <CardStatusPill tone={tone} />
            </div>
          </div>
          {dates}
        </div>
      </div>
    </Link>
  )
}
