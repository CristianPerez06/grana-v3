'use client'

import { useTranslations } from 'next-intl'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { Card } from '@/components/ui/card'
import type { LifecyclePeriod } from '@grana/cards'
import { formatDayMonth } from '@grana/cards'

type Props = {
  period: LifecyclePeriod
  /** Hero treatment (bigger amount + accent ring) when there is no "a pagar". */
  isHero: boolean
  selected: boolean
  accent: string
  daysToClose: number
  installmentsARS: number
  showCents?: boolean
  onSelect: () => void
}

/**
 * "En curso" statement card: live badge, accumulated amount (includes the
 * cycle's installments), the installments figure when there is one, and one
 * line saying when it closes and in how many days. Becomes the hero when
 * there is no "a pagar" statement.
 */
export const EnCursoCard = ({
  period,
  isHero,
  selected,
  accent,
  daysToClose,
  installmentsARS,
  showCents = false,
  onSelect,
}: Props) => {
  const t = useTranslations('cards')
  const hasInstallments = installmentsARS > 0

  return (
    <Card asChild>
    <button
      type="button"
      onClick={onSelect}
      // The focus mark is an outline, not a ring: the selection ring below is an
      // inline box-shadow and would hide a ring (#301, finding 8).
      className="w-full p-5 text-left outline-none transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-7"
      style={selected || isHero ? { boxShadow: `inset 0 0 0 2px ${accent}` } : undefined}
    >
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Neutral text, not the card's color: with a red bank the eyebrow and
                the countdown read as an alarm, and nothing here is urgent. The
                accent stays on the selection ring and the timeline dot. */}
            <span className="text-xs font-extrabold uppercase tracking-[0.12em] text-text-soft">
              {t('detail.curso_eyebrow')}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-deep">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald" />
              </span>
              {t('detail.curso_live')}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span
              className={`font-extrabold leading-none tracking-[-0.04em] tabular-nums ${isHero ? 'text-[clamp(2rem,11vw,44px)] sm:text-[52px]' : 'text-[clamp(1.75rem,9vw,34px)] sm:text-[40px]'}`}
            >
              {formatARS(period.pendingAmountARS, showCents)}
            </span>
            {period.pendingAmountUSD > 0 && (
              <span className="text-base font-bold text-text-muted tabular-nums">
                + {formatUSD(period.pendingAmountUSD, showCents)}
              </span>
            )}
          </div>

          <p className="text-sm text-text-muted">
            {hasInstallments
              ? t('detail.curso_accumulated_installments')
              : t('detail.curso_accumulated')}
          </p>

          {/* When it closes, in one line. Replaces the old cycle panel (a
              "day 9 / 11" ring) that read as a riddle: the close date and the
              days left are what the person needs. */}
          <p className="text-sm text-text-muted">
            {t('detail.cycle_close')}{' '}
            <span className="font-bold text-text tabular-nums">
              {period.is_estimated ? '~' : ''}
              {formatDayMonth(period.end_date)}
            </span>
            {period.is_estimated && <span className="italic"> ({t('detail.timeline_estimated_tag')})</span>}
            {' · '}
            <span className="font-bold text-text">
              {t('detail.cycle_in_days', { days: daysToClose })}
            </span>
          </p>

          {/* No movements count: the list below already shows them with their
              number. The installments figure stays — it is nowhere else. */}
          {hasInstallments && (
            <div className="pt-1">
              <p className="text-lg font-extrabold tabular-nums">{formatARS(installmentsARS, showCents)}</p>
              <p className="text-xs text-text-muted">{t('detail.curso_in_installments')}</p>
            </div>
          )}
        </div>
    </button>
    </Card>
  )
}
