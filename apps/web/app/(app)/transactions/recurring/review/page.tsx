import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ReviewPendingScreen } from '@/lib/recurrences/components/review-pending-screen'

type Props = {
  /**
   * `from` says which surface's alert brought the user here, so «Volver»
   * returns there (`reviewBackHref`). Absent or unknown → the hub.
   */
  searchParams: Promise<{ from?: string }>
}

/**
 * «Vencimientos por revisar». A thin server shell: auth only. The rows are
 * interactive (confirm, link, skip, edit before confirming) and read under the
 * same client query key as the alerts that lead here, so everything else mounts
 * under the client screen.
 */
const ReviewPendingPage = async ({ searchParams }: Props) => {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { from } = await searchParams
  return <ReviewPendingScreen from={from} />
}

export default ReviewPendingPage
