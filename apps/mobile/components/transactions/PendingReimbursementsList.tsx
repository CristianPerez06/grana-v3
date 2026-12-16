import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { parseMoneyInput } from '@grana/validation'
import type { PendingReimbursementVM } from '../../lib/transactions/queries'
import { confirmReimbursement, cancelReimbursement } from '../../lib/transactions/mutators'
import { invalidateAfterReimbursementMutation } from '../../lib/transactions/invalidate'
import { useT } from '../../lib/locale-context'
import { useShowCents } from '../../lib/preferences-context'
import { colors } from '../../lib/colors'
import { fmtMoney } from './detail/format'
import { Card } from '../ui/Card'
import { Label } from '../ui/Label'
import { MoneyAmountInput } from '../ui/MoneyAmountInput'
import { DateField } from '../ui/DateField'

type DoneAction = 'confirmed' | 'cancelled'

// One pending reintegro row: the category chip + title + estimated amount, then
// the reconcile fields (real amount defaulted to the estimate, real date to the
// consumption date), then [Confirmar] / [Cancelar]. Confirm commits
// `{ id, amount, date }` on its FIRST press.
//
// The two fields are visible from the first paint, like web. They used to hide
// behind a press on Confirmar, which put the correction one press behind the
// button that appears to accept the estimate — on the one row whose whole job is
// to ask "how much actually arrived?". Confirm reconciles amount + date only, no
// account/period picker: a `statement` reintegro derives its period server-side
// from the date.
//
// The row reports WHICH action succeeded and nothing else: the success notice is
// owned by the screen, because a notice living in the row would unmount with the
// row exactly when the list empties — which is the moment it exists to explain.
function PendingRow({
  item,
  todayISO,
  onDone,
}: {
  item: PendingReimbursementVM
  todayISO: string
  onDone: (action: DoneAction) => void
}) {
  const t = useT()
  const showCents = useShowCents()

  const [amount, setAmount] = useState(String(item.estimatedAmount))
  const [date, setDate] = useState(item.expenseDate ?? todayISO)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const categoryLabel = item.categoryIsSystem
    ? item.categoryCanonicalName
      ? t(`categories.${item.categoryCanonicalName}`)
      : null
    : item.categoryName
  const title =
    item.expenseDescription?.trim() || categoryLabel || t('transactions.reimbursement.label')

  const commit = async () => {
    setError('')
    const parsed = parseMoneyInput(amount)
    if (parsed === null || parsed <= 0) {
      setError(t('transactions.reimbursement.errors.amount_positive'))
      return
    }
    setBusy(true)
    const result = await confirmReimbursement({ id: item.id, amount: parsed, date }, t)
    setBusy(false)
    if (result.ok) onDone('confirmed')
    else setError(result.formError)
  }

  const confirmCancel = () => {
    Alert.alert(
      t('transactions.reimbursement.pending.cancel_confirm_title'),
      t('transactions.reimbursement.pending.cancel_confirm_message'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('transactions.reimbursement.pending.cancel_confirm_cta'),
          style: 'destructive',
          onPress: async () => {
            setBusy(true)
            const result = await cancelReimbursement(item.id, t)
            setBusy(false)
            if (result.ok) onDone('cancelled')
            else Alert.alert(result.formError)
          },
        },
      ],
    )
  }

  return (
    <View className="gap-2.5 px-4 py-3.5">
      <View className="flex-row items-center justify-between">
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5 pr-3">
          {/* The category tint is the only color the row carries, so it does the
              work the amount can't: telling two reintegros apart at a glance. */}
          {item.categoryIcon ? (
            <View
              className="h-8 w-8 shrink-0 items-center justify-center rounded-md"
              style={{ backgroundColor: `${item.categoryColor ?? colors.textSoft}1A` }}
            >
              <Text className="text-[15px]">{item.categoryIcon}</Text>
            </View>
          ) : null}
          <View className="min-w-0 flex-1">
            <Text numberOfLines={1} className="text-[15px] font-bold text-text">
              {title}
            </Text>
            {categoryLabel && categoryLabel !== title ? (
              <Text numberOfLines={1} className="text-[12px] text-text-muted">
                {categoryLabel}
              </Text>
            ) : null}
          </View>
        </View>
        <Text className="text-[15px] font-extrabold text-emerald-deep">
          + {fmtMoney(item.estimatedAmount, item.currencyCode, showCents)}
        </Text>
      </View>

      {/* Two columns rather than web's single wrapping row: on a phone the four
          controls in one line crush the inputs to a few characters each. */}
      <View className="gap-2.5">
        <View className="flex-row gap-2.5">
          <View className="flex-1 gap-1.5">
            <Label>{t('transactions.reimbursement.pending.real_amount')}</Label>
            <MoneyAmountInput value={amount} onChangeText={setAmount} invalid={Boolean(error)} />
          </View>
          <View className="flex-1 gap-1.5">
            <Label>{t('transactions.reimbursement.pending.real_date')}</Label>
            <DateField value={date} onChange={setDate} />
          </View>
        </View>
        {error ? <Text className="text-[12px] text-error">{error}</Text> : null}
      </View>

      <View className="flex-row gap-2">
        <Pressable
          onPress={commit}
          disabled={busy}
          className="flex-1 items-center rounded-xl bg-navy py-2.5 active:opacity-90 disabled:opacity-60"
        >
          <Text className="text-[13px] font-bold text-white">
            {busy
              ? t('transactions.reimbursement.pending.confirming')
              : t('transactions.reimbursement.confirm')}
          </Text>
        </Pressable>
        <Pressable
          onPress={confirmCancel}
          disabled={busy}
          className="items-center justify-center rounded-xl border border-border px-4 py-2.5 active:bg-page disabled:opacity-60"
        >
          <Text className="text-[13px] font-semibold text-text-muted">
            {t('transactions.reimbursement.cancel')}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

// The pending reintegro rows, separate from the history. Confirm reconciles the
// real amount/date and moves the reintegro into the ledger; cancel drops it.
// Two hosts: the «Reintegros a confirmar» section of «Por revisar» (unscoped
// read, all accounts) and the account detail's foldable block (scoped read).
//
// No header and nothing folds here: the host owns the read, its failure and the
// success notice. «Por revisar» shows ONE notice for its three sections; the
// account detail block shows its own. `bare` drops the card frame for a host
// that already draws one, so the rows don't sit in a card inside a card.
export function PendingReimbursementsList({
  items,
  todayISO,
  onResolved,
  bare = false,
}: {
  items: PendingReimbursementVM[]
  todayISO: string
  onResolved: (message: string) => void
  bare?: boolean
}) {
  const t = useT()
  const queryClient = useQueryClient()

  const onDone = (action: DoneAction) => {
    onResolved(
      t(
        action === 'confirmed'
          ? 'transactions.reimbursement.pending.confirmed_success'
          : 'transactions.reimbursement.pending.cancelled_success',
      ),
    )
    invalidateAfterReimbursementMutation(queryClient)
  }

  const rows = items.map((item, index) => (
    <View key={item.id} className={index > 0 ? 'border-t border-border-soft' : undefined}>
      <PendingRow item={item} todayISO={todayISO} onDone={onDone} />
    </View>
  ))

  return bare ? <View>{rows}</View> : <Card className="overflow-hidden">{rows}</Card>
}
