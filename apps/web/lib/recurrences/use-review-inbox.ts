'use client'

import { useQuery } from '@tanstack/react-query'
import { reviewInboxState } from '@grana/recurrences'
import { createClient } from '@/lib/backend/client'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { getPendingRecurrenceInstances, getTopRecurrenceSuggestion } from '@/lib/recurrences/queries'
import { getPendingReimbursements } from '@/lib/transactions/queries'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'

/**
 * The three reads behind «Por revisar», under the SAME keys the screen's
 * sections use, so the header button and the screen share one cache: resolving
 * a row on the screen and going back finds the button already up to date, through
 * the invalidations each mutation already runs.
 *
 * The two money reads do NOT auto-retry. The vencimientos read has a 15s
 * deadline of its own (`withReadTimeout`), and a silent retry on top of a failure
 * is seconds of a header that looks like having nothing to review. The retry is
 * the person's, on the screen, once they have been told.
 */
export function useReviewInbox() {
  const instances = useQuery({
    queryKey: QUERY_KEYS.recurrencesPendingInstances,
    queryFn: () => getPendingRecurrenceInstances(createClient()),
    retry: false,
  })
  const reimbursements = useQuery({
    queryKey: QUERY_KEYS.transactionsPendingReimbursements,
    queryFn: () => getPendingReimbursements(createClient()),
    retry: false,
  })
  const suggestion = useQuery({
    queryKey: QUERY_KEYS.recurrencesTopSuggestion,
    queryFn: () => getTopRecurrenceSuggestion(createClient()),
    // The 6-month pattern detection is stable within a session — cache it so
    // three headers and the screen do not recompute it (web-data-access spec).
    staleTime: 30 * 60 * 1000,
  })

  const state = reviewInboxState(
    { instances, reimbursements, suggestion },
    formatDateISO(getTodayAR()),
  )
  return { instances, reimbursements, suggestion, state }
}
