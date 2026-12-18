'use client'

import Link from 'next/link'
import { useId } from 'react'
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
 * navigates to the payment flow instead.
 *
 * The card is NOT one big `<button>` with the CTA inside — a link nested in a
 * button is invalid and screen readers cannot reach it (#301, finding 7). The
 * select action is a transparent button stretched over the card, a sibling of
 * the content; the content ignores the pointer except for the CTA, which sits
 * above the stretched button.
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
  const eyebrowId = useId()
  const amountId = useId()

  return (
    <div
      className="relative w-full rounded-[20px] border border-[#EEDAD2] bg-gradient-to-b from-[#FBF1ED] to-card p-5 text-left transition-shadow sm:p-7"
      style={selected ? { boxShadow: 'inset 0 0 0 2px var(--terracotta)' } : undefined}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-labelledby={`${eyebrowId} ${amountId}`}
        className="absolute inset-0 rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />
      <div className="pointer-events-none relative flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <span
            id={eyebrowId}
            className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-terracotta"
          >
            <AlertTriangle size={14} />
            {t('detail.pay_eyebrow')}
          </span>
          <div className="flex min-w-0 flex-wrap items-baseline gap-2">
            <span
              id={amountId}
              className="text-[clamp(2.25rem,12vw,56px)] font-extrabold leading-none tracking-[-0.045em] tabular-nums"
            >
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

        <div className="pointer-events-auto flex shrink-0 flex-col items-start gap-3 md:items-end">
          <Button
            asChild
            className="w-auto bg-terracotta px-7 not-disabled:hover:bg-terracotta/90 not-disabled:hover:shadow-button-primary not-disabled:active:bg-terracotta/90"
          >
            <Link href={`/cards/${cardId}/periods/${period.id}/pay?from=card`}>
              {t('detail.pay_cta')}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
