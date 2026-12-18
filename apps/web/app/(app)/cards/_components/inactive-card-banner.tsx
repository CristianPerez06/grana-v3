'use client'

import { useTranslations } from 'next-intl'

type Props = {
  onReactivate?: () => void
  isPending?: boolean
}

export const InactiveCardBanner = ({ onReactivate, isPending }: Props) => {
  const t = useTranslations('cards')
  return (
    <div className="rounded-lg border border-warning-border bg-warning-bg px-4 py-3 flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-warning-deep">{t('archived_banner.title')}</p>
        <p className="mt-0.5 text-xs text-text-muted">
          {t('archived_banner.description')}
        </p>
      </div>
      {onReactivate && (
        <button
          onClick={onReactivate}
          disabled={isPending}
          // Underlined on hover, like every text link in the app — it used to be
          // underlined at rest and lose it under the mouse (#301, finding 21).
          className="shrink-0 text-xs font-medium text-warning-deep underline-offset-4 enabled:hover:underline disabled:opacity-50"
        >
          {t('archived_banner.cta')}
        </button>
      )}
    </div>
  )
}
