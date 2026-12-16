import { useState } from 'react'
import { Alert, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import {
  recurrenceTitle,
  resolutionPreview,
  reviewUrgency,
} from '@grana/recurrences'
import type { PendingRecurrenceInstance } from '@grana/recurrences'
import {
  confirmRecurrenceInstance,
  skipRecurrenceInstance,
} from '../../lib/recurrences/mutators'
import { invalidateAfterRecurrenceResolution } from '../../lib/recurrences/invalidate'
import { useLocale, useT } from '../../lib/locale-context'
import { useShowCents } from '../../lib/preferences-context'
import { fmtMoney, formatShortDate } from '../transactions/detail/format'
import { amountSign, amountToneClass, categoryName, movementLabel, subcategoryName } from './format'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { AlreadyLoadedAction } from './AlreadyLoadedAction'
import { useRecurrenceMaterialization } from '../../lib/recurrences/materialization-context'

type DoneAction = 'confirmed' | 'skipped' | 'linked'

// Spelled out rather than interpolated, so a renamed message key still turns up
// in a grep and in the i18n key suite.
const WILL_CREATE_KEY = {
  expense: 'recurrences.pending.will_create.expense',
  income: 'recurrences.pending.will_create.income',
  transfer: 'recurrences.pending.will_create.transfer',
} as const

// The row reports WHICH action succeeded and nothing else: the success notice is
// owned by the screen, because a notice living in the row would unmount with the
// row exactly when the list empties — which is the moment it exists to explain.
function PendingRow({
  instance,
  today,
  onDone,
}: {
  instance: PendingRecurrenceInstance
  today: string
  onDone: (action: DoneAction) => void
}) {
  const t = useT()
  const locale = useLocale()
  const showCents = useShowCents()
  const [busy, setBusy] = useState(false)

  const type = instance.recurrence.movement_type
  // The OCCURRENCE's own snapshot — editable one row at a time. Same order as
  // every other surface (`recurrenceTitle`); what differs is whose values it
  // reads. Web's twin.
  const title = recurrenceTitle({
    description: instance.description,
    subcategory: subcategoryName(instance.subcategory, t),
    category: categoryName(instance.category, t),
    type: movementLabel(type, t),
  })
  const amount = fmtMoney(Number(instance.amount), instance.currency_code, showCents)
  const urgency = reviewUrgency(instance.due_date, today)
  const urgencyLabel =
    urgency.kind === 'due_today'
      ? t('recurrences.pending.due_today')
      : t(
          urgency.kind === 'overdue'
            ? 'recurrences.pending.overdue'
            : 'recurrences.pending.due_in',
          { count: urgency.days },
        )
  // WHAT RESOLVING IT WILL DO, spelled out — the same sentence web shows. The
  // native row used to stop at title, date and amount, so confirming meant
  // guessing which movement, on which date, in which account.
  const preview = resolutionPreview(instance)

  const run = async (action: 'confirm' | 'skip') => {
    setBusy(true)
    const result =
      action === 'confirm'
        ? await confirmRecurrenceInstance(instance.id, {}, t)
        : await skipRecurrenceInstance(instance.id, t)
    setBusy(false)
    if (result.ok) {
      onDone(action === 'confirm' ? 'confirmed' : 'skipped')
    } else {
      Alert.alert(result.formError)
    }
  }

  return (
    <View className="gap-2.5 px-4 py-3.5">
      {/* Title and date get the whole row. Next to them the amount took the
          width, so the sentence below ran many lines deep; the amount moves
          onto the urgency line instead — the same layout as web at phone width. */}
      <View>
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="flex-shrink text-[15px] font-bold text-text">
            {title}
          </Text>
          {instance.household_id ? (
            <Text className="shrink-0 overflow-hidden rounded-md bg-border-soft px-2 py-0.5 text-[10px] font-extrabold uppercase text-text-muted">
              {t('transactions.list.shared_short')}
            </Text>
          ) : null}
        </View>
        <Text className="text-[12px] text-text-muted">
          {formatShortDate(instance.due_date, locale)}
        </Text>
      </View>
      <View>
        <View className="flex-row items-center justify-between gap-3">
          <Text
            className={`min-w-0 flex-shrink text-[11px] font-extrabold uppercase ${
              urgency.kind === 'due_in' ? 'text-warning' : 'text-negative'
            }`}
          >
            {urgencyLabel}
          </Text>
          <Text className={`text-[15px] font-extrabold ${amountToneClass(type)}`}>
            {amountSign(type)}
            {amount}
          </Text>
        </View>
        <Text className="mt-1 text-[12px] text-text-soft">
          {t(WILL_CREATE_KEY[preview.kind], {
            amount,
            date: formatShortDate(preview.date, locale),
            account: preview.account ?? '—',
            destination: preview.destination ?? '—',
          })}
        </Text>
      </View>

      {/* Three actions do not fit one phone-width line: Confirmar across the
          top, and below it «Ya lo tengo cargado» takes whatever Omitir leaves —
          halves are too narrow for its label. Same as web at phone width. */}
      {/* The app's `Button`, not hand-rolled Pressables: Confirmar was a navy
          block here and green on web. Same variants as the web row — primary
          for Confirmar, secondary for the other two. Omitir gets a fixed width
          because the primitive fills its parent, and a content-sized parent in
          a row has no width to fill. */}
      <View className="gap-2">
        <Button variant="primary" size="sm" onPress={() => run('confirm')} loading={busy}>
          {t('recurrences.pending.confirm')}
        </Button>
        <View className="flex-row gap-2">
          {/* NO «Ya lo pagué» here — Confirmar already is that action. What the
              row lacked was pointing at a movement already loaded, without
              creating a second one (#162). Same piece the hub mounts. */}
          <AlreadyLoadedAction
            recurrenceId={instance.recurrence.id}
            dueDate={instance.due_date}
            ruleAmount={Number(instance.amount)}
            ruleCurrency={instance.currency_code}
            shared={instance.household_id != null}
            onLinked={() => onDone('linked')}
            renderTrigger={(open, linking) => (
              <View className="flex-1">
                <Button variant="secondary" size="sm" onPress={open} disabled={busy || linking}>
                  {t('recurrences.link.already_loaded')}
                </Button>
              </View>
            )}
          />
          <View className="w-24">
            <Button variant="secondary" size="sm" onPress={() => run('skip')} disabled={busy}>
              {t('recurrences.pending.skip')}
            </Button>
          </View>
        </View>
      </View>
    </View>
  )
}

// The rows of the «Vencimientos» section of «Por revisar». They used to live in
// a collapsible block on the dashboard and Movimientos; with many occurrences
// that block took half of each screen, so the rows live on their own screen, all
// in view, announced by the header's «Por revisar» button. The per-rule
// «trabada» lines went with the block: the list already shows every occurrence
// with its own urgency.
//
// Confirm materializes the real movement (invalidating the button, this list and
// the hub); skip omits it. In this slice, confirm uses the instance snapshot — no
// inline amount/date override.
//
// The read, its failure, the success notice and «todo al día» belong to the
// screen (`ReviewInboxScreen`): one notice for its three sections, and a notice
// in the row would unmount with it exactly when the list empties.
export function PendingRecurrencesList({
  instances,
  onResolved,
}: {
  instances: PendingRecurrenceInstance[]
  onResolved: (message: string) => void
}) {
  const t = useT()
  const queryClient = useQueryClient()
  const todayISO = formatDateISO(getTodayAR())

  // Whether the materialization still owes occurrences: said ONCE for the
  // section, attributed to no rule — it is one number for the whole run.
  const materialization = useRecurrenceMaterialization()
  const stillRebuilding = (materialization?.remaining ?? 0) > 0

  const onDone = (action: DoneAction) => {
    onResolved(
      t(
        action === 'confirmed'
          ? 'recurrences.pending.confirmed_success'
          : action === 'linked'
            ? 'recurrences.link.linked_success'
            : 'recurrences.pending.skipped_success',
      ),
    )
    // Linking already invalidated inside `AlreadyLoadedAction`, which owns it so
    // no surface can pick the narrow helper.
    if (action !== 'linked') invalidateAfterRecurrenceResolution(queryClient)
  }

  return (
    <View className="gap-3">
      {/* ONCE, for the whole section, and attributed to no rule. */}
      {stillRebuilding && instances.length > 0 ? (
        <Text className="text-[12px] font-medium text-text-muted">
          {t('recurrences.pending.rebuilding')}
        </Text>
      ) : null}

      <Card className="overflow-hidden">
        {instances.map((instance, index) => (
          <View key={instance.id} className={index > 0 ? 'border-t border-border-soft' : undefined}>
            <PendingRow instance={instance} today={todayISO} onDone={onDone} />
          </View>
        ))}
      </Card>
    </View>
  )
}
