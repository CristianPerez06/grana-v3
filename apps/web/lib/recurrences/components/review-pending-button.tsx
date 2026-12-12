'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Clock } from 'lucide-react'
import {
  reviewInboxLabel,
  reviewScreenHref,
  type ReviewInboxState,
  type ReviewOrigin,
} from '@grana/recurrences'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useReviewInbox } from '@/lib/recurrences/use-review-inbox'

// `md` and up: a light outlined button with icon + short label, left of the
// header's main action. Below `md`: an icon with a badge on the navy header
// band. 32px tall there — the height of the title's line — so the band does not
// grow when the button shows up; the `::after` gives back the 44px touch target,
// the same device `Button`'s small sizes use (native uses `hitSlop`).
const SHAPE =
  "relative size-8 gap-1.5 rounded-[10px] border p-0 after:absolute after:inset-x-[-6px] after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] md:h-10 md:w-auto md:px-3 md:text-sm md:font-bold md:after:content-none"

const NAVY_SURFACE = 'border-navy-border bg-navy-soft text-white hover:bg-navy-soft'

type Look = 'due' | 'neutral' | 'quiet' | 'failed'

const DESKTOP_TONE: Record<Look, string> = {
  due: 'md:border-warning-border md:bg-warning-bg md:text-warning-deep md:hover:bg-warning-soft',
  neutral: 'md:border-border md:bg-card md:text-slate md:hover:bg-page',
  quiet: 'md:size-10 md:px-0 md:border-border md:bg-card md:text-text-muted md:hover:bg-page',
  failed: 'md:border-error md:bg-error-bg md:text-error-deep md:hover:bg-error-soft',
}

const BADGE_TONE: Record<Exclude<Look, 'quiet'>, string> = {
  due: 'bg-warning text-white',
  neutral: 'bg-white text-slate',
  failed: 'bg-error text-white',
}

function lookOf(state: Exclude<ReviewInboxState, { kind: 'hidden' }>): Look {
  if (state.kind === 'failed') return 'failed'
  if (state.kind === 'suggestion-only') return 'quiet'
  return state.tone === 'due' ? 'due' : 'neutral'
}

type Props = {
  /** The header it sits on, carried as `from` so «Volver» returns there. */
  origin: ReviewOrigin
}

/**
 * The «Por revisar» button: the one announcement of what is waiting for an
 * answer, the same on Actividad, the dashboard and the hub (spec
 * `recurring-occurrences`). What it shows is decided by `reviewInboxState`,
 * shared with native.
 *
 * It reserves NO space while reading and renders nothing when nothing is pending
 * or suggested: the header's actions are right-aligned, so it appearing never
 * moves the rest of the screen. A failed money read is NOT hidden — with the old
 * one-line notices gone, hiding it would hide the failure.
 */
export function ReviewPendingButton({ origin }: Props) {
  const t = useTranslations('recurrences')
  const { state } = useReviewInbox()
  if (state.kind === 'hidden') return null

  const look = lookOf(state)
  const label = reviewInboxLabel(state)
  const badge = state.kind === 'count' ? String(state.total) : state.kind === 'failed' ? '!' : null
  const text =
    state.kind === 'count'
      ? t('review_inbox.count', { count: state.total })
      : state.kind === 'failed'
        ? t('review_inbox.failed')
        : null

  return (
    <Button asChild variant="ghost" className={cn(SHAPE, NAVY_SURFACE, DESKTOP_TONE[look])}>
      <Link
        href={reviewScreenHref(origin)}
        aria-label={label ? t(label.key as 'review_inbox.aria.both', label.params) : undefined}
        data-look={look}
      >
        <Clock className="size-[18px] md:size-4" aria-hidden />
        {text && (
          <span className="hidden md:inline" aria-hidden>
            {text}
          </span>
        )}
        {badge && look !== 'quiet' && (
          <span
            aria-hidden
            data-testid="review-pending-badge"
            className={cn(
              'absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-navy px-1 text-[10px] leading-none font-extrabold md:hidden',
              BADGE_TONE[look],
            )}
          >
            {badge}
          </span>
        )}
      </Link>
    </Button>
  )
}
