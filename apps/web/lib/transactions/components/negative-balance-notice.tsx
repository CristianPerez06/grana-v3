'use client'

import { AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { useShowCents } from '@/lib/preferences-context'

type Props = {
  /** Resulting available balance after the operation (negative when shown). */
  projected: number
  currency: 'ARS' | 'USD'
  /** One small line instead of title + body: for dense forms like the statement payment. */
  compact?: boolean
}

/**
 * Non-blocking notice shown when an operation would leave a single account's
 * available balance below zero (Fase 0 decision: negatives are allowed). It
 * informs — it never prevents the entry. Styled as a warning, not an error,
 * and the copy makes clear the movement can still be registered. This is a
 * deliberate departure from grana-v2, which hard-blocked the operation.
 */
export const NegativeBalanceNotice = ({ projected, currency, compact = false }: Props) => {
  const t = useTranslations('transactions.negative_balance_notice')
  const showCents = useShowCents()
  const abs = Math.abs(projected)
  const formatted = currency === 'ARS' ? formatARS(abs, showCents) : formatUSD(abs, showCents)

  if (compact) {
    return (
      <p
        role="status"
        className="flex items-center gap-1.5 rounded-md border border-warning-border bg-warning-bg px-2.5 py-1 text-xs text-warning-deep"
      >
        <AlertTriangle className="shrink-0" size={13} aria-hidden />
        <span className="truncate">{t('compact', { formatted: `−${formatted}` })}</span>
      </p>
    )
  }

  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-warning-border bg-warning-bg px-3 py-2 text-sm text-warning-deep"
    >
      <AlertTriangle className="mt-0.5 shrink-0" size={16} aria-hidden />
      <div>
        <p className="font-medium">{t('title')}</p>
        <p>{t('body', { currency, formatted })}</p>
      </div>
    </div>
  )
}
