'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  deleteRecurrence,
  pauseRecurrence,
  resumeRecurrence,
} from '@/app/_actions/recurrences'
import type { RecurrenceDetail } from '@/lib/recurrences/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogFooter, DialogHeader } from '@/components/ui/dialog'

type Props = {
  rule: RecurrenceDetail
  /** Opens the edit drawer (owned by the parent detail component). */
  onEdit: () => void
}

// Header actions for the recurrence detail, anchored top-right (A1 pattern):
// three direct icon-buttons — Edit / Pause-Resume (a single toggle keyed on
// status) / Delete. Edit defers to the parent (drawer); pause/resume and delete
// call their existing server actions. Delete confirms in the `Dialog` primitive
// (not a native confirm) with recurrence-contextual copy.
export const RecurrenceActions = ({ rule, onEdit }: Props) => {
  const t = useTranslations('recurrences')
  const tCommon = useTranslations('common')
  const router = useRouter()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const isPaused = rule.status === 'paused'
  const isDeleted = rule.status === 'deleted'

  const handlePauseToggle = () => {
    setError(null)
    startTransition(async () => {
      const result = isPaused
        ? await resumeRecurrence(rule.id)
        : await pauseRecurrence(rule.id)
      if (!result.ok) {
        setError(result.formError ?? t('errors.status_change_failed'))
        return
      }
      router.refresh()
    })
  }

  const handleDelete = () => {
    setError(null)
    startTransition(async () => {
      const result = await deleteRecurrence(rule.id)
      if (!result.ok) {
        setError(result.formError ?? t('errors.delete_failed'))
        return
      }
      setDeleteOpen(false)
      router.push('/activity/recurring')
    })
  }

  const iconBtn =
    'inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-lg)] text-text-muted transition-colors enabled:hover:bg-state-hover enabled:hover:text-text disabled:opacity-40'

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={onEdit}
        disabled={isPending || isDeleted}
        aria-label={t('actions.edit')}
        title={t('actions.edit')}
        className={iconBtn}
      >
        <Pencil size={17} strokeWidth={2} aria-hidden />
      </button>

      <button
        type="button"
        onClick={handlePauseToggle}
        disabled={isPending || isDeleted}
        aria-label={isPaused ? t('actions.resume') : t('actions.pause')}
        title={isPaused ? t('actions.resume') : t('actions.pause')}
        className={iconBtn}
      >
        {isPaused ? (
          <Play size={17} strokeWidth={2} aria-hidden />
        ) : (
          <Pause size={17} strokeWidth={2} aria-hidden />
        )}
      </button>

      <button
        type="button"
        onClick={() => setDeleteOpen(true)}
        disabled={isPending || isDeleted}
        aria-label={t('actions.delete')}
        title={t('actions.delete')}
        className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-lg)] text-expense transition-colors enabled:hover:bg-expense/10 disabled:opacity-40"
      >
        <Trash2 size={17} strokeWidth={2} aria-hidden />
      </button>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          if (!isPending) setDeleteOpen(false)
        }}
        ariaLabel={t('actions.delete')}
      >
        <DialogHeader>{t('actions.delete')}</DialogHeader>
        <DialogBody>
          <p>{t('confirmations.delete')}</p>
          {error && <p className="text-sm font-medium text-negative">{error}</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onPress={() => setDeleteOpen(false)} disabled={isPending}>
            {tCommon('cancel')}
          </Button>
          <Button variant="destructive" onPress={handleDelete} loading={isPending}>
            {t('actions.delete_confirm')}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  )
}
