'use client'

import { useCallback, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import {
  DONUT_FALLBACK,
  INCOME_PALETTE,
  MODE_ACCENT,
  netAfterCredits,
  RANKING_VISIBLE,
  type CategoryBreakdown,
  type CategorySlice,
} from '@grana/money-logic'

const fillTemplate = (template: string, values: Record<string, string | number>): string => {
  let out = template
  for (const [key, value] of Object.entries(values)) {
    out = out.split(`{${key}}`).join(String(value))
  }
  return out
}
import { useShowCents } from '@/lib/preferences-context'
import { donutAmountFontSize } from '@/lib/donut-amount'
import { Card } from '@/components/ui/card'

// ── Types ────────────────────────────────────────────────────────────────────

/**
 * Every interaction routes through these callbacks: the dashboard drives the
 * card from React state. The card has no month control of its own (the month
 * lives in the header) and no in-place drill-down (narrowing to a subcategory
 * is Actividad's filter) — spec `spending-by-category`.
 */
export type CategorySpendingOverviewController = {
  onSetCurrency: (currency: 'ARS' | 'USD') => void
  onSetMode: (mode: 'egresos' | 'ingresos') => void
  /** Open a ranking row's movements. */
  onSelectCategory: (categoryId: string) => void
}

type Props = {
  currency: 'ARS' | 'USD'
  /** Overview mode: expenses ("En qué se fue") or income ("De dónde vino"). */
  mode: 'egresos' | 'ingresos'
  breakdown: CategoryBreakdown
  hasUsd: boolean
  controller: CategorySpendingOverviewController
  /**
   * Full, uncapped per-category ranking (sorted desc, with percentages). The
   * donut's `breakdown` is grouped into top-N + "Otros", but the ranking lists
   * every category — the rows beyond RANKING_VISIBLE collapse into an expandable
   * "+ N categorías más" control.
   */
  rankingSlices: CategorySlice[]
  labels: {
    eyebrow: string
    centerLabel: string
    categoriesCaptionTemplate: string
    offLedgerNote: string
    othersLabelTemplate: string
    seeAllCategories: string
    /** "Ver menos" — collapses the expanded category tail. */
    showLess: string
    emptyMessage: string
    /** Mode selector tab labels. */
    modeEgresos: string
    modeIngresos: string
    /** Mode-specific subtitle shown under the selector. */
    subtitle: string
    /** Label for the credits ("te devolvieron") group. */
    creditsLabel: string
    /** Closing line under the credits: what the month cost once they are subtracted. */
    netTotalLabel: string
  }
  /**
   * Categories whose net is a credit (received reimbursements exceed the
   * month's spend) for the active currency. Egresos mode only; shown apart
   * from the donut. `value` is the credit magnitude (positive).
   */
  credits?: Array<{ categoryId: string; label: string; color: string | null; value: number }>
}

// ── Donut SVG ─────────────────────────────────────────────────────────────────

const Donut = ({ slices, size = 200 }: { slices: CategorySlice[]; size?: number }) => (
  <svg viewBox="0 0 36 36" width={size} height={size} role="img" className="shrink-0" aria-hidden>
    {/* Track ring */}
    <circle cx="18" cy="18" r="15.915" fill="none" stroke="var(--border-soft, #EEF1F4)" strokeWidth="4" />
    {slices.map((s, i) => (
      <circle
        key={s.categoryId ?? `otros-${i}`}
        cx="18"
        cy="18"
        r="15.915"
        fill="none"
        stroke={s.color ?? DONUT_FALLBACK}
        strokeWidth="4"
        strokeDasharray={`${s.percentage} ${100 - s.percentage}`}
        strokeDashoffset={-s.offset}
        transform="rotate(-90 18 18)"
        style={{
          transition:
            'stroke-dasharray .34s cubic-bezier(.65,0,.35,1), stroke-dashoffset .34s cubic-bezier(.65,0,.35,1)',
        }}
      />
    ))}
  </svg>
)

// ── Main component ────────────────────────────────────────────────────────────

export const CategorySpendingOverview = ({
  currency,
  mode,
  breakdown,
  hasUsd,
  labels,
  rankingSlices,
  controller,
  credits,
}: Props) => {
  const showCents = useShowCents()
  const fmt = (n: number) => (currency === 'ARS' ? formatARS(n, showCents) : formatUSD(n, showCents))

  // Mode visuals: accent colours the title/centre label/active tab; income
  // segments take a positional green palette, expenses keep their DB colour.
  const accent = MODE_ACCENT[mode]
  const sliceColor = useCallback(
    (slice: CategorySlice, index: number): string =>
      mode === 'ingresos'
        ? INCOME_PALETTE[index % INCOME_PALETTE.length]
        : slice.color ?? DONUT_FALLBACK,
    [mode],
  )
  // Slices recoloured for the donut (the SVG reads `color` off each slice).
  const donutSlices = useMemo(
    () => breakdown.slices.map((s, i) => ({ ...s, color: sliceColor(s, i) })),
    [breakdown.slices, sliceColor],
  )

  // ── Ranking rows ───────────────────────────────────────────────────────────
  // The ranking lists EVERY category (full, uncapped `rankingSlices`), not the
  // donut's grouped slices — otherwise the tail beyond RANKING_VISIBLE would be
  // the opaque "Otros" bucket the user can't drill into. Rows past
  // RANKING_VISIBLE fold into an expandable control so the list stays compact.
  const rankingSource = rankingSlices
  const named = rankingSource.slice(0, RANKING_VISIBLE)
  const tail = rankingSource.slice(RANKING_VISIBLE)
  const tailValue = tail.reduce((acc, s) => acc + s.value, 0)
  const tailPct = tail.reduce((acc, s) => acc + s.percentage, 0)
  const [tailExpanded, setTailExpanded] = useState(false)
  // Bars are scaled against the largest share (slices arrive sorted desc) so the
  // top category fills the track and the rest read as a proportion of it.
  const maxPercentage = rankingSource[0]?.percentage ?? 100

  // A single category ranking row — a header line (icon · label · % · amount)
  // plus a thin bar of the category's share. Shared by the visible rows and the
  // expanded tail so both behave identically.
  const renderCategoryRow = (s: CategorySlice, i: number) => {
    const share = Math.round(s.percentage)
    const barWidth = maxPercentage > 0 ? (s.percentage / maxPercentage) * 100 : 0
    // Match the donut's coloring: income uses the positional green palette,
    // expenses keep each category's own colour.
    const barColor =
      mode === 'ingresos'
        ? INCOME_PALETTE[i % INCOME_PALETTE.length]
        : s.color ?? DONUT_FALLBACK
    const row = (
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate text-sm font-medium text-text flex-1">
            {s.icon ? `${s.icon} ` : ''}
            {s.label}
          </span>
          <span className="shrink-0 w-10 text-right text-xs text-text-soft tabular-nums">
            {share}%
          </span>
          <span className="shrink-0 text-sm font-semibold tabular-nums tracking-[-0.01em] text-text">
            {fmt(s.value)}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-border-soft overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{ width: `${barWidth}%`, backgroundColor: barColor }}
          />
        </div>
      </div>
    )

    return (
      <li key={s.categoryId ?? `otros-${i}`}>
        {s.categoryId ? (
          <button
            type="button"
            onClick={() => controller.onSelectCategory(s.categoryId!)}
            className="block w-full rounded-md px-1.5 py-1 hover:bg-state-hover transition-colors text-left"
          >
            {row}
          </button>
        ) : (
          <div className="px-1.5 py-1">{row}</div>
        )}
      </li>
    )
  }

  // ── Center label ───────────────────────────────────────────────────────────
  // What the month cost once the credits come off. The centre sums the DRAWN
  // slices — a donut cannot draw a negative arc — so with a category in credit
  // it is neither gross nor net. Null when there is nothing to reconcile: the
  // centre already is that figure and repeating it would be noise.
  const netTotal =
    mode === 'egresos' && credits && credits.length > 0
      ? netAfterCredits(breakdown.total, credits)
      : null

  const centerLabel = (
    <>
      <span
        className="text-[11px] font-bold uppercase tracking-[0.14em]"
        style={{ color: accent }}
      >
        {labels.centerLabel}
      </span>
      <span
        className="font-bold tabular-nums tracking-[-0.025em] text-text leading-none"
        style={{ fontSize: donutAmountFontSize(fmt(breakdown.total), 200, 24) }}
      >
        {fmt(breakdown.total)}
      </span>
      <span className="mt-1 text-[11px] text-text-soft">
        {fillTemplate(labels.categoriesCaptionTemplate, { count: rankingSource.length })}
      </span>
    </>
  )

  return (
    <Card asChild className="flex flex-col gap-5 px-5 py-6 sm:px-7">
      <section
        aria-labelledby="spending-overview-title"
      >
        {/* Header row 1: title + subtitle. The month is the header's (spec
            `spending-by-category`): the card has no month control of its own. */}
        <div className="flex flex-col gap-0.5 min-w-0">
          <span
            id="spending-overview-title"
            className="text-xl font-extrabold tracking-tight"
            style={{ color: accent }}
          >
            {labels.eyebrow}
          </span>
          <p className="text-sm font-medium text-text-soft">{labels.subtitle}</p>
        </div>

        {/* Header row 2: mode selector (Egresos / Ingresos) on the left, currency
            toggle (ARS / USD) on the right — both pill families share this row. */}
        <div className="flex items-center justify-between gap-3">
          <div
            className="inline-flex w-fit gap-1 rounded-xl p-1"
            style={{ backgroundColor: '#EEF1F5' }}
            role="tablist"
            aria-label={labels.eyebrow}
          >
            {([
              { key: 'egresos', label: labels.modeEgresos },
              { key: 'ingresos', label: labels.modeIngresos },
            ] as const).map(({ key, label }) => {
              const active = mode === key
              const className = 'rounded-lg px-4 py-1.5 text-sm font-bold transition-colors'
              const style = active
                ? { backgroundColor: MODE_ACCENT[key], color: '#fff' }
                : { color: '#6B7683' }
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => controller.onSetMode(key)}
                  role="tab"
                  aria-selected={active}
                  className={className}
                  style={style}
                >
                  {label}
                </button>
              )
            })}
          </div>
          {hasUsd && (
            <div className="flex shrink-0 items-center gap-1">
              {(['ARS', 'USD'] as const).map((code) => {
                const active = currency === code
                const className = `rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-card text-text-muted hover:text-text'
                }`
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => controller.onSetCurrency(code)}
                    className={className}
                  >
                    {code}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {breakdown.slices.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <p className="text-sm font-medium text-text-muted">{labels.emptyMessage}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-7 sm:flex-row sm:items-center">
            {/* Donut + center label */}
            <div className="relative flex shrink-0 items-center justify-center">
              <Donut slices={donutSlices} size={200} />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none gap-0.5">
                {centerLabel}
              </div>
            </div>

            {/* Ranking */}
            <ul className="flex flex-1 flex-col gap-2.5 min-w-0">
              {/* Top-N named rows, then the rest behind an expandable "+ N
                  categorías más" control so every category is reachable. */}
              {named.map((s, i) => renderCategoryRow(s, i))}

              {tail.length > 0 && tailExpanded &&
                tail.map((s, i) => renderCategoryRow(s, RANKING_VISIBLE + i))}

              {tail.length > 0 && (
                <li>
                  <button
                    type="button"
                    onClick={() => setTailExpanded((v) => !v)}
                    className="block w-full rounded-md hover:bg-state-hover transition-colors text-left"
                    aria-expanded={tailExpanded}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex items-center gap-1 truncate text-sm font-medium text-slate flex-1">
                        {tailExpanded
                          ? labels.showLess
                          : fillTemplate(labels.othersLabelTemplate, { count: tail.length })}
                        <ChevronDown
                          size={14}
                          className={`shrink-0 transition-transform ${
                            tailExpanded ? 'rotate-180' : ''
                          }`}
                          aria-hidden
                        />
                      </span>
                      {!tailExpanded && (
                        <>
                          <span className="shrink-0 w-10 text-right text-xs text-text-soft tabular-nums">
                            {Math.round(tailPct)}%
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums text-text-muted">
                            {fmt(tailValue)}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Categorías en crédito — "te devolvieron", fuera de la dona (egresos). */}
        {mode === 'egresos' && credits && credits.length > 0 && (
          <div className="border-t border-border-soft pt-4">
            <p className="mb-2.5 text-xs font-extrabold uppercase tracking-wide text-text-soft">
              {labels.creditsLabel}
            </p>
            <ul className="flex flex-col gap-2.5">
              {credits.map((c, i) => (
                <li
                  key={c.categoryId ?? `credit-${i}`}
                  className="flex items-center gap-3 min-w-0"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: c.color ?? DONUT_FALLBACK }}
                  />
                  <span className="truncate text-sm font-medium text-text flex-1">{c.label}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-income">
                    +{fmt(c.value)}
                  </span>
                </li>
              ))}
            </ul>
            {/* Closing row, right under the credits so the three numbers read as
                one subtraction: gastado (the centre) − te devolvieron = te costó.
                Parked in the card footer at first, which cost no height but put
                the card-spending note between the credits and their result — two
                big numbers with nothing visibly linking them. Height is the
                cheaper price. */}
            <div className="mt-3 flex items-center gap-3 border-t border-border-soft pt-3">
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">
                {labels.netTotalLabel}
              </span>
              <span className="shrink-0 text-sm font-extrabold tabular-nums text-text">
                {fmt(netTotal ?? 0)}
              </span>
            </div>
          </div>
        )}

        {/* Footer. The "includes card spending" note only applies to expenses
            (devengado: card consumos/cuotas count by their date), so it is hidden
            in the Ingresos mode. */}
        {mode === 'egresos' && (
          <div className="flex items-center gap-2 border-t border-border-soft pt-4">
            <span className="text-xs text-muted-foreground">{labels.offLedgerNote}</span>
          </div>
        )}
      </section>
    </Card>
  )
}
