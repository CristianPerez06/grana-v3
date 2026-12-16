import { redirect } from 'next/navigation'
import { createClient } from '@/lib/backend/server'
import { ReviewPendingScreen } from '@/lib/recurrences/components/review-pending-screen'

type Props = {
  /**
   * `from` says which header's button brought the user here, so «Volver»
   * returns there (`reviewBackHref`). Absent or unknown → Actividad.
   */
  searchParams: Promise<{ from?: string }>
}

/**
 * «Por revisar». A thin server shell: auth only. The sections are interactive
 * and read under the same client query keys as the header button that leads
 * here, so everything else mounts under the client screen.
 */
const ReviewPage = async ({ searchParams }: Props) => {
  const supabase = await createClient()
  const userId = await supabase.getUserId()
  if (!userId) redirect('/login')

  const { from } = await searchParams
  return <ReviewPendingScreen from={from} />
}

export default ReviewPage
