'use client'

import { Info } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatUSD } from '@grana/i18n-messages'
import { useShowCents } from '@/lib/preferences-context'

type Props = {
  usdAmount: number
  className?: string
}

/**
 * Context note, not an alert: one line saying the statement owes dollars and that
 * they can be paid either way. The question right below is where that's decided.
 */
export const USDSubordinatedNote = ({ usdAmount, className = '' }: Props) => {
  const showCents = useShowCents()
  const t = useTranslations('cards')
  return (
    <p className={`flex items-center gap-2 rounded-[12px] border border-slate/20 bg-slate-soft px-3.5 py-2 text-xs text-text-muted ${className}`}>
      <Info className="size-3.5 shrink-0 text-slate" aria-hidden />
      <span className="truncate">
        <b className="font-semibold text-text">
          {t('payment.usd_note_prefix')} {formatUSD(usdAmount, showCents)}.
        </b>{' '}
        {/* On a phone the line only fits the amount; the question below says the rest. */}
        <span className="hidden sm:inline">{t('payment.usd_note_description')}</span>
      </span>
    </p>
  )
}
