'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronRight, Clock } from 'lucide-react'
import {
  reviewAlertTone,
  reviewFeedState,
  reviewScreenHref,
  type ReviewOrigin,
} from '@grana/recurrences'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { createClient } from '@/lib/supabase/client'
import { getPendingRecurrenceInstances } from '@/lib/recurrences/queries'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { RecurrenceFailureNotice } from './materialization-notice'

type Props = {
  /** The surface it sits on, so «Volver» on the review screen comes back here. */
  origin: ReviewOrigin
}

/**
 * One line that says how many occurrences are waiting for review, and leads to
 * the screen where they are resolved. Mounted on the dashboard, Movimientos and
 * the recurrences hub, in place of the collapsible block that used to hold the
 * rows themselves — with many occurrences that block took half of each screen.
 *
 * Gold when anything has already arrived (`reviewAlertTone`), slate when every
 * occurrence is still in the future. Renders nothing when there is nothing to
 * review — but a failed read is NOT nothing, so it shows the failure instead.
 *
 * Same query key as the review screen: resolving there and coming back finds
 * this already up to date.
 */
export function ReviewPendingAlert({ origin }: Props) {
  const t = useTranslations('recurrences')
  const query = useQuery({
    queryKey: QUERY_KEYS.recurrencesPendingInstances,
    queryFn: () => getPendingRecurrenceInstances(createClient()),
    // Same reason as the screen: the read has its own 15s deadline, and a silent
    // retry on top of it is a page that looks like having nothing to review.
    retry: false,
  })
  const feed = reviewFeedState(query)

  if (feed.kind === 'loading') {
    // The alert's own height, so the screen does not jump when it arrives.
    return <div className="h-[62px] animate-pulse rounded-[18px] bg-border-soft" aria-hidden />
  }
  if (feed.kind === 'unreadable') {
    return (
      <RecurrenceFailureNotice
        title={t('materialization.read_failed_title')}
        body={t('materialization.read_failed_body')}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    )
  }
  if (feed.kind === 'empty') return null

  const pending = query.data ?? []
  const due = reviewAlertTone(pending, formatDateISO(getTodayAR())) === 'due'

  return (
    <Link
      href={reviewScreenHref(origin)}
      className={`flex min-h-11 items-center gap-3 rounded-[18px] border bg-card px-3.5 py-3 transition-colors hover:bg-page ${
        due ? 'border-warning-border shadow-[0_0_0_4px_rgba(181,138,30,0.06)]' : 'border-border'
      }`}
    >
      <span
        className={`flex size-[38px] shrink-0 items-center justify-center rounded-xl ${
          due ? 'bg-warning-bg text-warning' : 'bg-slate-soft text-slate'
        }`}
      >
        <Clock className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-[15px] font-bold tracking-[-0.01em] text-text">
        {t('pending.alert', { count: pending.length })}
      </span>
      <ChevronRight className="size-5 shrink-0 text-text-soft" aria-hidden />
    </Link>
  )
}
