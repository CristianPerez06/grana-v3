'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Clock } from 'lucide-react'
import {
  reviewAlertTone,
  reviewFeedState,
  reviewScreenHref,
  type ReviewAlertTone,
} from '@grana/recurrences'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { createClient } from '@/lib/backend/client'
import { getPendingRecurrenceInstances } from '@/lib/recurrences/queries'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'

// `md` and up: a light outlined button with icon + short label, next to
// «Registrar movimiento». Below `md`: an icon with a count badge on the navy
// header band. 32px tall there — the height of the title's line — so the band
// does not grow when the button shows up; the `::after` gives back the 44px
// touch target, the same device `Button`'s small sizes use.
const SHAPE =
  "relative size-8 gap-1.5 rounded-[10px] border p-0 after:absolute after:inset-x-[-6px] after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] md:h-10 md:w-auto md:px-3 md:text-sm md:font-bold md:after:content-none"

const NAVY_SURFACE = 'border-navy-border bg-navy-soft text-white hover:bg-navy-soft'

const DESKTOP_TONE: Record<ReviewAlertTone, string> = {
  due: 'md:border-warning-border md:bg-warning-bg md:text-warning-deep md:hover:bg-warning-soft',
  upcoming: 'md:border-border md:bg-card md:text-slate md:hover:bg-page',
}

const BADGE_TONE: Record<ReviewAlertTone, string> = {
  due: 'bg-warning text-white',
  upcoming: 'bg-white text-slate',
}

/**
 * The review alert as a header button — Actividad's form of it (spec
 * `recurring-occurrences`). Same query and state as `ReviewPendingAlert`, so
 * the cache is shared with the alert and the review screen: resolving there
 * and coming back finds this already up to date.
 *
 * Unlike the alert it reserves NO space while reading and renders nothing when
 * there is nothing to review: the header's actions are right-aligned, so the
 * button appearing never moves the filters bar or the list.
 *
 * A failed read renders nothing too — on Actividad, failing and having nothing
 * are the same (PO decision, `tidy-activity-screen`). It is not hidden from the
 * person: Inicio and the review screen still say the read failed and offer a
 * retry. A refresh that fails over rows already read keeps showing those rows.
 */
export function ReviewPendingButton() {
  const t = useTranslations('recurrences')
  const query = useQuery({
    queryKey: QUERY_KEYS.recurrencesPendingInstances,
    queryFn: () => getPendingRecurrenceInstances(createClient()),
    // Same reason as the alert: the read has its own deadline, and a silent
    // retry on top of it would look like having nothing to review.
    retry: false,
  })
  const feed = reviewFeedState(query)

  if (feed.kind !== 'list') return null

  const pending = query.data ?? []
  const tone = reviewAlertTone(pending, formatDateISO(getTodayAR()))

  return (
    <Button asChild variant="ghost" className={cn(SHAPE, NAVY_SURFACE, DESKTOP_TONE[tone])}>
      <Link href={reviewScreenHref('transactions')} aria-label={t('pending.alert', { count: pending.length })}>
        <Clock className="size-[18px] md:size-4" aria-hidden />
        <span className="hidden md:inline" aria-hidden>
          {t('pending.count', { count: pending.length })}
        </span>
        <span
          aria-hidden
          data-testid="review-pending-badge"
          className={cn(
            'absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-navy px-1 text-[10px] leading-none font-extrabold md:hidden',
            BADGE_TONE[tone],
          )}
        >
          {pending.length}
        </span>
      </Link>
    </Button>
  )
}
