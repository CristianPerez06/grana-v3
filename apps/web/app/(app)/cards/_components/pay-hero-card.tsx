'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { AlertTriangle } from 'lucide-react'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { Button } from '@/components/ui/button'
import type { LifecyclePeriod } from '@grana/cards'
import { formatDayMonth } from '@grana/cards'

type Props = {
  cardId: string
  period: LifecyclePeriod
  daysToDue: number
  selected: boolean
  showCents?: boolean
  onSelect: () => void
}

/**
 * Terracota hero for the statement that must be paid: big ARS amount (USD
 * subordinate and separate), one line with close/due dates and the countdown
 * ("en 3 días" / "vencido hace 2 días"), and the
 * "Registrar pago" CTA. The whole card selects the `apagar` period; the CTA
 * stops propagation so it navigates to the payment flow instead.
 */
export const PayHeroCard = ({
  cardId,
  period,
  daysToDue,
  selected,
  showCents = false,
  onSelect,
}: Props) => {
  const t = useTranslations('cards')
  const overdue = daysToDue < 0

  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full rounded-[20px] border border-[#EEDAD2] bg-gradient-to-b from-[#FBF1ED] to-card p-5 text-left outline-none transition-shadow sm:p-7"
      style={selected ? { boxShadow: 'inset 0 0 0 2px var(--terracotta)' } : undefined}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-terracotta">
            <AlertTriangle size={14} />
            {t('detail.pay_eyebrow')}
          </span>
          <div className="flex min-w-0 flex-wrap items-baseline gap-2">
            <span className="text-[clamp(2.25rem,12vw,56px)] font-extrabold leading-none tracking-[-0.045em] tabular-nums">
              {formatARS(period.pendingAmountARS, showCents)}
            </span>
            {period.pendingAmountUSD > 0 && (
              <span className="text-lg font-bold text-text-muted tabular-nums">
                + {formatUSD(period.pendingAmountUSD, showCents)}
              </span>
            )}
          </div>
          {/* Dates and countdown in one line, the same shape as the "en curso"
              card's close line; the countdown is the one terracota bit, since
              this is the statement that is actually urgent. */}
          <p className="text-sm text-text-muted">
            {t.rich('detail.pay_sub', {
              close: formatDayMonth(period.end_date),
              due: formatDayMonth(period.due_date),
              b: (chunks) => <b className="font-semibold text-text">{chunks}</b>,
            })}
            {' · '}
            <span className="whitespace-nowrap font-bold text-terracotta">
              {overdue
                ? t('detail.pay_overdue_since', { days: Math.abs(daysToDue) })
                : t('detail.pay_due_in', { days: daysToDue })}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
          <Button
            asChild
            className="w-auto bg-terracotta px-7 not-disabled:hover:bg-terracotta/90 not-disabled:hover:shadow-button-primary not-disabled:active:bg-terracotta/90"
          >
            <Link
              href={`/cards/${cardId}/periods/${period.id}/pay?from=card`}
              onClick={(e) => e.stopPropagation()}
            >
              {t('detail.pay_cta')}
            </Link>
          </Button>
        </div>
      </div>
    </button>
  )
}
