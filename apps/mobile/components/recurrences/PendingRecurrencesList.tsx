import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, X } from 'lucide-react-native'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import {
  recurrenceTitle,
  resolutionPreview,
  reviewFeedState,
  reviewUrgency,
} from '@grana/recurrences'
import type { PendingRecurrenceInstance } from '@grana/recurrences'
import { getPendingRecurrences } from '../../lib/recurrences/queries'
import {
  confirmRecurrenceInstance,
  skipRecurrenceInstance,
} from '../../lib/recurrences/mutators'
import { invalidateAfterRecurrenceResolution } from '../../lib/recurrences/invalidate'
import { useLocale, useT } from '../../lib/locale-context'
import { useShowCents } from '../../lib/preferences-context'
import { colors } from '../../lib/colors'
import { fmtMoney, formatShortDate } from '../transactions/detail/format'
import { amountSign, amountToneClass, categoryName, movementLabel, subcategoryName } from './format'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { SkeletonBlock } from '../ui/SkeletonBlock'
import { RecurrenceFailureNotice } from './MaterializationNotice'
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
// owned by the block, because a notice living in the row would unmount with the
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

// The rows of «Vencimientos por revisar», on their own screen
// (`transactions/recurring/review`). They used to live in a collapsible block on
// the dashboard and Movimientos; with many occurrences that block took half of
// each screen, so those now show a one-line alert (`ReviewPendingAlert`) and the
// rows live here, all in view. The per-rule «trabada» lines went with the block:
// the list already shows every occurrence with its own urgency.
//
// Confirm materializes the real movement (invalidating the alert, this list and
// the hub); skip omits it. In this slice, confirm uses the instance snapshot — no
// inline amount/date override.
//
// The success notice lives HERE, not in the row: a notice in the row would
// unmount with it exactly when the list empties — the moment it exists to
// explain. With the list empty the screen says the user is caught up and offers
// the way back; it never empties silently nor leaves on its own.
export function PendingRecurrencesList({ onBack }: { onBack: () => void }) {
  const t = useT()
  const queryClient = useQueryClient()

  // NO AUTO-RETRY. The read carries a 15s deadline of its own (`withReadTimeout`),
  // and the client's default retries once — which on a dead network is thirty
  // seconds of a screen that looks exactly like having nothing to review. The
  // retry here is the user's, on the button, once we have told them.
  const query = useQuery({
    queryKey: ['recurrences', 'pending'] as const,
    queryFn: getPendingRecurrences,
    retry: false,
  })

  const [notice, setNotice] = useState<string | null>(null)

  // A FAILED READ IS NOT AN EMPTY LIST. `query.data ?? []` made the block
  // disappear on error, which tells the user they have nothing to review when
  // the truth is that nobody knows — the same defect as a swallowed
  // materialization error, one layer up. `reviewFeedState` is shared with web so
  // the two platforms cannot answer this differently.
  const feed = reviewFeedState(query)
  const instances = feed.kind === 'list' ? (query.data ?? []) : []
  const todayISO = formatDateISO(getTodayAR())

  // Whether the materialization still owes occurrences: said ONCE for the
  // screen, attributed to no rule — it is one number for the whole run.
  const materialization = useRecurrenceMaterialization()
  const stillRebuilding = (materialization?.remaining ?? 0) > 0

  if (feed.kind === 'unreadable') {
    return (
      <RecurrenceFailureNotice
        title={t('recurrences.materialization.read_failed_title')}
        body={t('recurrences.materialization.read_failed_body')}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    )
  }

  if (feed.kind === 'loading') {
    return (
      <View className="gap-3">
        <SkeletonBlock className="h-32 w-full rounded-2xl" />
        <SkeletonBlock className="h-32 w-full rounded-2xl" />
      </View>
    )
  }

  // Rows are already on screen and a refresh failed. They stay: making
  // vencimientos the user was looking at vanish over a transient failure is a
  // worse answer than showing them slightly stale and saying so.
  const staleNotice =
    feed.kind === 'list' && feed.refreshFailed ? (
      <View className="mb-3">
        <RecurrenceFailureNotice
          title={t('recurrences.materialization.refresh_failed_title')}
          body={t('recurrences.materialization.refresh_failed_body')}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </View>
    ) : null

  const onDone = (action: DoneAction) => {
    setNotice(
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
    <View className="gap-4">
      {staleNotice}

      {notice ? (
        <View className="flex-row items-center justify-between gap-2 rounded-xl border border-emerald/30 bg-emerald-soft px-3 py-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Check size={16} color={colors.emeraldDeep} />
            <Text className="min-w-0 flex-1 text-[13px] font-medium text-emerald-deep">
              {notice}
            </Text>
          </View>
          <Pressable
            onPress={() => setNotice(null)}
            accessibilityRole="button"
            accessibilityLabel={t('recurrences.pending.close_notice')}
            hitSlop={10}
          >
            <X size={14} color={colors.emeraldDeep} />
          </Pressable>
        </View>
      ) : null}

      {/* ONCE, for the whole screen, and attributed to no rule. */}
      {stillRebuilding && instances.length > 0 ? (
        <Text className="text-[12px] font-medium text-text-muted">
          {t('recurrences.pending.rebuilding')}
        </Text>
      ) : null}

      <Card className="overflow-hidden">
        {instances.length === 0 ? (
          <View className="items-center gap-2.5 px-6 py-10">
            <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-emerald-soft">
              <Check size={26} color={colors.emeraldDeep} />
            </View>
            <Text className="text-[17px] font-extrabold text-text">
              {t('recurrences.pending.all_clear_title')}
            </Text>
            <Text className="text-center text-sm text-text-muted">
              {t('recurrences.pending.all_clear')}
            </Text>
            <View className="mt-1.5">
              <Button variant="secondary" size="sm" onPress={onBack}>
                {t('recurrences.pending.back')}
              </Button>
            </View>
          </View>
        ) : (
          <>
            <View className="flex-row items-center justify-between px-4 py-3">
              <Text className="text-[15px] font-extrabold text-text">
                {t('recurrences.pending.title')}
              </Text>
              <Text className="overflow-hidden rounded-full bg-warning-bg px-2.5 py-1 text-[12px] font-bold text-warning-deep">
                {t('recurrences.pending.count', { count: instances.length })}
              </Text>
            </View>
            {instances.map((instance) => (
              <View key={instance.id} className="border-t border-border-soft">
                <PendingRow instance={instance} today={todayISO} onDone={onDone} />
              </View>
            ))}
          </>
        )}
      </Card>
    </View>
  )
}
