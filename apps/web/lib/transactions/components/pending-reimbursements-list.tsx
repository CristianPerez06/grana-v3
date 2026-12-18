'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { parseMoneyInput } from '@grana/validation'
import { confirmReimbursement, cancelReimbursement } from '@/app/_actions/reimbursements'
import { useShowCents } from '@/lib/preferences-context'
import { translateCategoryLabel } from '@/lib/categories/display'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogFooter, DialogHeader } from '@/components/ui/dialog'
import { MoneyAmountInput } from '@/components/ui/money-amount-input'
import { DatePicker } from '@/components/ui/date-picker'
import { invalidateAfterReimbursementMutation } from '../invalidation'
import type { PendingReimbursementVM } from '../queries'

type Props = {
  pending: PendingReimbursementVM[]
  /** Financial "today" (AR) for the default received date. */
  todayISO: string
  /**
   * Called with the success copy after a row is confirmed or cancelled. The
   * surface that mounts the list owns the notice: a notice inside the row would
   * unmount with it, and on «Por revisar» there is one notice for the screen.
   */
  onResolved: (message: string) => void
}

/**
 * The rows of pending reimbursements, each with its own confirm (amount + date,
 * visible from first paint) and cancel. No header, no notice, no empty state:
 * the account-detail block and the «Por revisar» section wrap it differently.
 *
 * Cancel asks first, the same question the native app's `Alert` asks (spec
 * `reimbursements`): nothing in the app reopens a cancelled reimbursement, and
 * «Cancelar» is the word people press to mean "never mind".
 */
export const PendingReimbursementsList = ({ pending, todayISO, onResolved }: Props) => {
  const router = useRouter()
  const queryClient = useQueryClient()
  const showCents = useShowCents()
  const t = useTranslations('transactions')
  const tRoot = useTranslations()
  const [isPending, startTransition] = useTransition()

  const [activeId, setActiveId] = useState<string | null>(null)
  const [amountById, setAmountById] = useState<Record<string, string>>({})
  const [dateById, setDateById] = useState<Record<string, string>>({})
  const [errorById, setErrorById] = useState<Record<string, string>>({})
  // The row whose «Cancelar» is waiting for an answer; `null` while nobody asked.
  const [cancelling, setCancelling] = useState<PendingReimbursementVM | null>(null)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const cancelBusy = isPending && cancelling != null && activeId === cancelling.id

  const format = (amount: number, currency: 'ARS' | 'USD') =>
    currency === 'ARS' ? formatARS(amount, showCents) : formatUSD(amount, showCents)

  const handleConfirm = (r: PendingReimbursementVM) => {
    setErrorById((prev) => ({ ...prev, [r.id]: '' }))
    const parsed = parseMoneyInput(amountById[r.id] ?? String(r.estimatedAmount))
    if (parsed === null || parsed <= 0) {
      setErrorById((prev) => ({ ...prev, [r.id]: t('reimbursement.errors.amount_positive') }))
      return
    }
    setActiveId(r.id)
    startTransition(async () => {
      // For a statement reimbursement the server derives the card period from
      // this date (defaults to the consumption date; the user can change it).
      const result = await confirmReimbursement({
        id: r.id,
        amount: parsed,
        date: dateById[r.id] ?? r.expenseDate ?? todayISO,
      })
      setActiveId(null)
      if (!result.ok) {
        setErrorById((prev) => ({ ...prev, [r.id]: result.formError ?? t('errors.save_failed') }))
        return
      }
      onResolved(t('reimbursement.pending.confirmed_success'))
      invalidateAfterReimbursementMutation(queryClient)
      router.refresh()
    })
  }

  const askCancel = (r: PendingReimbursementVM) => {
    setErrorById((prev) => ({ ...prev, [r.id]: '' }))
    setCancelError(null)
    setCancelling(r)
  }

  const dismissCancel = () => {
    if (cancelBusy) return
    setCancelling(null)
    setCancelError(null)
  }

  const handleCancel = () => {
    if (cancelling == null) return
    const r = cancelling
    setCancelError(null)
    setActiveId(r.id)
    startTransition(async () => {
      const result = await cancelReimbursement({ id: r.id })
      setActiveId(null)
      if (!result.ok) {
        // The question stays open with the rejection in it, next to the
        // action that failed, so the person can retry or step back.
        setCancelError(result.formError ?? t('errors.save_failed'))
        return
      }
      setCancelling(null)
      onResolved(t('reimbursement.pending.cancelled_success'))
      invalidateAfterReimbursementMutation(queryClient)
      router.refresh()
    })
  }

  return (
    <>
      <ul className="flex flex-col">
        {pending.map((r) => {
          const busy = isPending && activeId === r.id
          const error = errorById[r.id]
          const primary =
            r.expenseDescription ??
            translateCategoryLabel(
              r.categoryName,
              r.categoryCanonicalName,
              r.categoryIsSystem,
              tRoot,
            ) ??
            t('reimbursement.label')
          const targetLabel = t(`reimbursement.target.${r.target}`)

          return (
            <li
              key={r.id}
              className="flex flex-col gap-2 border-t px-4 py-4 first:border-t-0 sm:px-6"
              style={{ borderColor: 'var(--border-soft)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {r.categoryIcon && (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm"
                      style={{ backgroundColor: `${r.categoryColor ?? '#888'}1A` }}
                    >
                      {r.categoryIcon}
                    </span>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="truncate text-sm font-medium">{primary}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {targetLabel}
                      {r.accountName ? ` · ${r.accountName}` : ''}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-semibold text-pending tabular-nums">
                  +{format(r.estimatedAmount, r.currencyCode)}
                </span>
              </div>

              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-1 basis-[calc(50%-0.25rem)] flex-col gap-1 sm:flex-none sm:basis-auto">
                  <label htmlFor={`reimb-amount-${r.id}`} className="text-[11px] text-muted-foreground">
                    {t('reimbursement.pending.real_amount')}
                  </label>
                  <MoneyAmountInput
                    id={`reimb-amount-${r.id}`}
                    value={amountById[r.id] ?? String(r.estimatedAmount)}
                    onChange={(v) => setAmountById((prev) => ({ ...prev, [r.id]: v }))}
                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-28"
                  />
                </div>
                <div className="flex flex-1 basis-[calc(50%-0.25rem)] flex-col gap-1 sm:flex-none sm:basis-auto">
                  <label htmlFor={`reimb-date-${r.id}`} className="text-[11px] text-muted-foreground">
                    {t('reimbursement.pending.real_date')}
                  </label>
                  <DatePicker
                    id={`reimb-date-${r.id}`}
                    value={dateById[r.id] ?? r.expenseDate ?? todayISO}
                    onChange={(v) => setDateById((prev) => ({ ...prev, [r.id]: v }))}
                    label={t('reimbursement.pending.real_date')}
                    className="rounded-md px-2 py-1"
                    compact
                  />
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="w-auto"
                  onClick={() => handleConfirm(r)}
                  disabled={busy}
                  loading={busy}
                >
                  {t('reimbursement.confirm')}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-auto"
                  onClick={() => askCancel(r)}
                  disabled={busy}
                >
                  {t('reimbursement.cancel')}
                </Button>
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}
            </li>
          )
        })}
      </ul>

      <Dialog
        open={cancelling != null}
        onClose={dismissCancel}
        ariaLabel={t('reimbursement.pending.cancel_confirm_title')}
      >
        <DialogHeader>{t('reimbursement.pending.cancel_confirm_title')}</DialogHeader>
        <DialogBody>
          <p>{t('reimbursement.pending.cancel_confirm_message')}</p>
          {cancelError ? <Alert variant="error">{cancelError}</Alert> : null}
        </DialogBody>
        <DialogFooter>
          {/* «Volver», not «Cancelar»: next to «Sí, cancelar» the word would
              read both ways. */}
          <Button variant="secondary" onPress={dismissCancel} disabled={cancelBusy}>
            {tRoot('common.back')}
          </Button>
          <Button variant="destructive" onPress={handleCancel} loading={cancelBusy}>
            {t('reimbursement.pending.cancel_confirm_cta')}
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  )
}
