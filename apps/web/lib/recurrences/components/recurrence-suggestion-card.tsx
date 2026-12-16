'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Repeat, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  acceptRecurrenceSuggestion,
  dismissRecurrenceSuggestion,
} from '@/app/_actions/recurrences'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { recurrenceTitle } from '@grana/recurrences'
import { useShowCents } from '@/lib/preferences-context'
import { getCategoryName } from '@/lib/categories/display'
import { Button } from '@/components/ui/button'
import { invalidateAfterSuggestionMutation } from '@/lib/transactions/invalidation'

export type EnrichedSuggestion = {
  fingerprint: string
  movement_type: 'income' | 'expense' | 'transfer'
  account_id: string
  destination_account_id: string | null
  category_id: string | null
  currency_code: string
  amount: number
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'annual'
  start_date: string
  description: string | null
  occurrence_count: number
  account: { id: string; name: string; type: 'cash' | 'bank' | 'credit' } | null
  destination_account: { id: string; name: string } | null
  category: { id: string; name: string; canonical_name: string; user_id: string | null } | null
  total_pending: number
}

type Props = {
  suggestion: EnrichedSuggestion
  /**
   * Called with the success copy after accepting or dismissing. The screen owns
   * the notice (one for «Por revisar»), and offers the new rule when there is one.
   */
  onResolved: (message: string, createdRuleId?: string) => void
}

/**
 * The «Sugerencias» section's card: the strongest on-the-fly suggestion, with
 * how many more are queued behind it. Nothing folds — inside «Por revisar» every
 * section shows what it has. Accepting or dismissing reveals the next one.
 */
export const RecurrenceSuggestionCard = ({ suggestion, onResolved }: Props) => {
  const router = useRouter()
  const queryClient = useQueryClient()
  const showCents = useShowCents()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  // One suggestion shows at a time; `total_pending` counts it plus the ones
  // queued behind it.
  const more = suggestion.total_pending - 1
  const t = useTranslations('recurrences')
  const tTx = useTranslations('transactions')
  const tRoot = useTranslations()

  const formatted =
    suggestion.currency_code === 'ARS'
      ? formatARS(suggestion.amount, showCents)
      : formatUSD(suggestion.amount, showCents)

  const movementLabel = tTx(
    `types.${suggestion.movement_type}` as 'types.income',
  )
  const freqLabel = t(
    `frequencies_lower.${suggestion.frequency}` as 'frequencies_lower.weekly',
  )
  // A SUGGESTION has no subcategoría: it is detected by grouping movements by
  // categoría, so there is no narrower step to try. Said here, rather than by
  // leaving the field out, so the chain reads the same as everywhere else.
  const title =
    recurrenceTitle({
      description: suggestion.description,
      subcategory: null,
      category: suggestion.category ? getCategoryName(suggestion.category, tRoot) : null,
      type: movementLabel,
    }) ?? movementLabel
  const accountName = suggestion.account?.name ?? '—'
  const destinationName = suggestion.destination_account?.name

  const handleAccept = () => {
    setError(null)
    startTransition(async () => {
      const result = await acceptRecurrenceSuggestion({
        movement_type: suggestion.movement_type,
        account_id: suggestion.account_id,
        transfer_destination_account_id: suggestion.destination_account_id,
        category_id: suggestion.category_id,
        currency_code: suggestion.currency_code,
        amount: suggestion.amount,
        frequency: suggestion.frequency,
        start_date: suggestion.start_date,
        description: suggestion.description,
        fingerprint: suggestion.fingerprint,
      })
      if (!result.ok) {
        setError(result.formError ?? t('errors_extra.create_rule_failed'))
        return
      }
      onResolved(t('review_inbox.suggestion_created'), result.id)
      invalidateAfterSuggestionMutation(queryClient)
      router.refresh()
    })
  }

  const handleDismiss = () => {
    setError(null)
    startTransition(async () => {
      const result = await dismissRecurrenceSuggestion({
        fingerprint: suggestion.fingerprint,
      })
      if (!result.ok) {
        setError(result.formError ?? t('errors_extra.dismiss_failed'))
        return
      }
      onResolved(t('review_inbox.suggestion_dismissed'))
      invalidateAfterSuggestionMutation(queryClient)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-3 p-4 sm:px-6">
      <div className="flex items-center gap-2">
        <Repeat className="size-4 shrink-0 text-slate" aria-hidden />
        <h3 className="text-sm font-semibold tracking-tight text-text">{t('suggestion.title')}</h3>
        {more > 0 && (
          <span className="ml-auto shrink-0 text-xs font-semibold text-text-muted">
            {t('review_inbox.suggestions_more', { count: more })}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1 pl-6">
        <p className="text-sm text-text">
          <span className="font-medium">{title}</span>
          {' · '}
          {suggestion.movement_type === 'transfer'
            ? `${accountName} → ${destinationName ?? '—'}`
            : accountName}
          {' · '}
          <span className="font-semibold">{formatted}</span>
          {' · '}
          {freqLabel}
        </p>
        <p className="text-xs text-text-muted">
          {t('suggestion.basis', { count: suggestion.occurrence_count })}
        </p>
      </div>

      {error && <p className="pl-6 text-xs text-destructive">{error}</p>}

      <div className="flex gap-2 pl-6">
        <Button
          type="button"
          variant="primary"
          size="sm"
          className="w-auto"
          onClick={handleAccept}
          disabled={isPending}
          loading={isPending}
        >
          {t('suggestion.create_rule')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-auto"
          onClick={handleDismiss}
          disabled={isPending}
        >
          <X size={12} />
          {t('suggestion.dismiss')}
        </Button>
      </div>
    </div>
  )
}
