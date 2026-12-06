import { redirect } from 'next/navigation'
import { ReviewPendingAlert } from '@/lib/recurrences/components/review-pending-alert'
import { RecurringTabs } from './_components/recurring-tabs'
import { UpcomingRecurrences } from './_components/upcoming-recurrences'
import { createClient } from '@/lib/supabase/server'
import { getRecurrences } from '@/lib/recurrences/queries'
import type { RecurrenceSummary } from '@/lib/recurrences/types'

/**
 * The three groups come from the DERIVED state, not from `status` and not from
 * `end_date`.
 *
 * This used to be `end_date < today`, which answered a narrower question than
 * the tab claims: a rule that spent its `max_occurrences` has no future either,
 * and it sat among the active ones announcing a next date it was never going to
 * produce. That is how a plan with a limit of 1 read as «Activa · mensual, sin
 * fecha de fin» while it had already stopped reminding (#142).
 */
const isFinished = (rule: RecurrenceSummary) =>
  rule.lifecycle.state === 'finished' || rule.lifecycle.state === 'finished-with-pending'

const RecurringPage = async () => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const allRules = await getRecurrences(supabase, { statuses: ['active', 'paused'] })

  const active = allRules.filter((r) => r.lifecycle.state === 'active')
  const paused = allRules.filter((r) => r.lifecycle.state === 'paused')
  const finished = allRules.filter(isFinished)

  return (
    <>
      {/* The pending occurrences are resolved on their own screen; the hub only
          says how many there are, like the dashboard and Movimientos. */}
      <ReviewPendingAlert origin="hub" />

      <UpcomingRecurrences rules={active} />

      <RecurringTabs active={active} paused={paused} finished={finished} />
    </>
  )
}

export default RecurringPage
