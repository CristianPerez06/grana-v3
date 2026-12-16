import { useQuery } from '@tanstack/react-query'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import { reviewInboxState } from '@grana/recurrences'
import { getPendingRecurrences, getTopRecurrenceSuggestion } from './queries'
import { getPendingReimbursementsFeed } from '../transactions/queries'

// The three reads behind «Por revisar», under the SAME keys the screen's sections
// use, so the header button and the screen share one cache: resolving a row and
// going back finds the button already up to date, through the invalidations each
// mutation already runs. Web's twin is `apps/web/lib/recurrences/use-review-inbox.ts`.
//
// The two money reads do NOT auto-retry. The vencimientos read has a 15s deadline
// of its own (`withReadTimeout`), and a silent retry on top of a failure is
// seconds of a header that looks like having nothing to review. The retry is the
// person's, on the screen, once they have been told.
export const REVIEW_INBOX_KEYS = {
  instances: ['recurrences', 'pending'] as const,
  reimbursements: ['transactions', 'pending-reimbursements'] as const,
  suggestion: ['recurrences', 'suggestion'] as const,
}

export function useReviewInbox() {
  const instances = useQuery({
    queryKey: REVIEW_INBOX_KEYS.instances,
    queryFn: getPendingRecurrences,
    retry: false,
  })
  const reimbursements = useQuery({
    queryKey: REVIEW_INBOX_KEYS.reimbursements,
    queryFn: getPendingReimbursementsFeed,
    retry: false,
  })
  const suggestion = useQuery({
    queryKey: REVIEW_INBOX_KEYS.suggestion,
    queryFn: getTopRecurrenceSuggestion,
    // The 6-month pattern detection is stable within a session: three headers
    // and the screen read it once.
    staleTime: 30 * 60 * 1000,
  })

  const state = reviewInboxState(
    { instances, reimbursements, suggestion },
    formatDateISO(getTodayAR()),
  )
  return { instances, reimbursements, suggestion, state }
}
