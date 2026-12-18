import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ChevronRight, Repeat } from 'lucide-react'
import { createClient } from '@/lib/backend/server'
import { countPendingSharedRecurrenceInstances } from '@/lib/recurrences/queries'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { Card } from '@/components/ui/card'

// Non-actionable teaser: flags shared recurrences pending confirmation and links
// to the hub. Counts only what has already arrived (a pending dated after today
// is not overdue to confirm), against the AR financial date. Today-anchored;
// own boundary so it never blocks the month-scoped sections.
export const TeaserSection = async () => {
  const supabase = await createClient()
  const t = await getTranslations('shared')
  const count = await countPendingSharedRecurrenceInstances(supabase, formatDateISO(getTodayAR()))
  if (count <= 0) return null

  return (
    <Card asChild className="flex items-center gap-3.5 px-5 py-4 transition-colors hover:bg-card-hover">
      <Link
        href="/activity/recurring"
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl"
          style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning)' }}
        >
          <Repeat className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-extrabold leading-tight text-text">
            {t('dashboard.recurrence_teaser_title', { count })}
          </p>
          <p className="mt-0.5 text-[12px] font-medium text-text-muted">
            {t('dashboard.recurrence_teaser_hint')}
          </p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-text-soft" aria-hidden />
      </Link>
    </Card>
  )
}
