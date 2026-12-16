import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { recurrenceTitle } from '@grana/recurrences'
import type { getTopRecurrenceSuggestion } from '../../lib/recurrences/queries'
import {
  acceptRecurrenceSuggestion,
  dismissRecurrenceSuggestion,
} from '../../lib/recurrences/mutators'
import { invalidateAfterRecurrenceMutation } from '../../lib/recurrences/invalidate'
import { useT } from '../../lib/locale-context'
import { useShowCents } from '../../lib/preferences-context'
import { categoryName, movementLabel } from './format'

type Suggestion = NonNullable<Awaited<ReturnType<typeof getTopRecurrenceSuggestion>>>

// The «Sugerencias» section's card: the strongest on-the-fly recurrence
// suggestion, with how many more are queued behind it. Accept creates the rule;
// dismiss hides the pattern (idempotent by fingerprint); either reveals the
// next. Nothing folds. The success notice — and the way to the new rule — belong
// to the screen, reported through `onResolved`. Web's twin is
// `recurrence-suggestion-card.tsx`.
export function RecurrenceSuggestionCard({
  suggestion,
  onResolved,
}: {
  suggestion: Suggestion
  onResolved: (message: string, createdRuleId?: string) => void
}) {
  const t = useT()
  const showCents = useShowCents()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const amount =
    suggestion.currency_code === 'ARS'
      ? formatARS(suggestion.amount, showCents)
      : formatUSD(suggestion.amount, showCents)
  // `total_pending` counts this one plus the ones queued behind it.
  const more = suggestion.total_pending - 1

  // A SUGGESTION has no subcategoría: it is detected by grouping movements by
  // categoría, so there is no narrower step to try. Web's twin.
  const title =
    recurrenceTitle({
      description: suggestion.description,
      subcategory: null,
      category: categoryName(suggestion.category, t),
      type: movementLabel(suggestion.movement_type, t),
    }) ?? movementLabel(suggestion.movement_type, t)

  const onAccept = async () => {
    setBusy(true)
    setError(null)
    const result = await acceptRecurrenceSuggestion(
      {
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
      },
      t,
    )
    setBusy(false)
    if (!result.ok) {
      setError(result.formError)
      return
    }
    onResolved(t('recurrences.review_inbox.suggestion_created'), result.id)
    invalidateAfterRecurrenceMutation(queryClient)
  }

  const onDismiss = async () => {
    setBusy(true)
    setError(null)
    const result = await dismissRecurrenceSuggestion({ fingerprint: suggestion.fingerprint }, t)
    setBusy(false)
    if (!result.ok) {
      setError(result.formError)
      return
    }
    onResolved(t('recurrences.review_inbox.suggestion_dismissed'))
    invalidateAfterRecurrenceMutation(queryClient)
  }

  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View>
        <View className="flex-row items-center justify-between gap-2">
          <Text className="min-w-0 flex-shrink text-[15px] font-extrabold text-text">
            {t('recurrences.suggestion.title')}
          </Text>
          {more > 0 ? (
            <Text className="shrink-0 text-[12px] font-semibold text-text-muted">
              {t('recurrences.review_inbox.suggestions_more', { count: more })}
            </Text>
          ) : null}
        </View>
        <Text className="mt-0.5 text-[13px] text-text-muted">
          {t('recurrences.suggestion.basis', { count: suggestion.occurrence_count })}
        </Text>
      </View>

      <View className="flex-row items-center justify-between">
        <Text numberOfLines={1} className="flex-shrink pr-3 text-[14px] font-semibold text-text">
          {title}
        </Text>
        <Text className="text-[15px] font-extrabold text-text">{amount}</Text>
      </View>

      {error ? <Text className="text-[12px] text-error">{error}</Text> : null}

      <View className="flex-row gap-2">
        <Pressable
          onPress={onAccept}
          disabled={busy}
          className="flex-1 items-center rounded-xl bg-navy py-3 active:opacity-90 disabled:opacity-60"
        >
          <Text className="text-sm font-bold text-white">
            {busy ? t('recurrences.suggestion.processing') : t('recurrences.suggestion.create_rule')}
          </Text>
        </Pressable>
        <Pressable
          onPress={onDismiss}
          disabled={busy}
          className="items-center justify-center rounded-xl border border-border px-4 py-3 active:bg-page disabled:opacity-60"
        >
          <Text className="text-sm font-semibold text-text-muted">
            {t('recurrences.suggestion.dismiss')}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
