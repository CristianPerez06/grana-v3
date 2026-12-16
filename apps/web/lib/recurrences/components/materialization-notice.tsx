'use client'

import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { materializationOutcome } from '@grana/recurrences'
import { Button } from '@/components/ui/button'
import { useRecurrenceMaterialization } from '@/lib/recurrences/materialization-context'

/**
 * A failure, with the one thing the user can do about it. Used INSIDE the
 * «Por revisar» screen, where a section that could not be read has to say so in
 * its place. Never in the header: that one carries no error notices (#258).
 */
export const RecurrenceFailureNotice = ({
  title,
  body,
  onRetry,
  retrying,
  className,
}: {
  title: string
  body: string
  onRetry: () => void
  retrying: boolean
  className?: string
}) => {
  const t = useTranslations('recurrences.materialization')
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 ${className ?? ''}`}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-[13px] font-semibold text-text">{title}</p>
        <p className="text-[12px] text-text-soft">{body}</p>
      </div>
      <Button size="sm" variant="ghost" onClick={onRetry} disabled={retrying}>
        {retrying ? t('running') : t('retry')}
      </Button>
    </div>
  )
}

/**
 * The notice above every screen: a rebuild that still owes occurrences, with
 * the action to show the next ones — a year of daily backlog takes several runs.
 *
 * It says nothing about a FAILED run (#258): an error pinned to the header read
 * as noise, since the person could do nothing useful with it and the rest of the
 * app worked. The provider retries a failed run when the person comes back to
 * the app. Renders nothing when there is nothing to say, and nothing at all
 * outside the provider.
 */
export const MaterializationNotice = ({ className }: { className?: string }) => {
  const t = useTranslations('recurrences.materialization')
  const state = useRecurrenceMaterialization()

  if (!state) return null
  const { running, run } = state
  const outcome = materializationOutcome(state)
  if (outcome.kind === 'quiet') return null

  return (
    // Stacks under `sm`: on a phone-width viewport the sentence and the action
    // side by side leave each other a few characters, and the label is the half
    // that gets clipped. Same shape as native, for the same reason.
    <div
      className={`flex flex-col items-stretch gap-2 rounded-xl border border-border bg-surface-soft px-4 py-3 sm:flex-row sm:items-center sm:gap-3 ${className ?? ''}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <RefreshCw
          className={`size-4 shrink-0 text-text-soft ${running ? 'animate-spin' : ''}`}
          aria-hidden
        />
        <p className="min-w-0 flex-1 text-[12px] text-text-soft">
          {t('remaining', { count: outcome.count })}
        </p>
      </div>
      <Button className="shrink-0" size="sm" variant="ghost" onClick={run} disabled={running}>
        {running ? t('running') : t('continue')}
      </Button>
    </div>
  )
}
