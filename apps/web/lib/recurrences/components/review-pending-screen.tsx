'use client'

import { useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { reviewBackHref, reviewFeedState } from '@grana/recurrences'
import { PageHeader } from '@/components/ui/page-header'
import { RecurrenceFailureNotice } from './materialization-notice'
import { PendingRecurrencesList } from './review-pending-list'
import { createClient } from '@/lib/supabase/client'
import { getPendingRecurrenceInstances } from '@/lib/recurrences/queries'
import { getAccounts } from '@/lib/accounts/queries'
import { toFormAccounts } from '@/lib/accounts/form-accounts'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'

type Props = {
  /** The `from` search param: which surface's alert brought the user here. */
  from?: string
}

/**
 * The «Vencimientos por revisar» screen (`/transactions/recurring/review`).
 *
 * Reads the pending occurrences on the client, under the SAME key the alerts
 * on the dashboard, Movimientos and the hub use — so resolving here and going
 * back finds those alerts already up to date, with the invalidations that
 * existed before.
 *
 * Accounts are read too, to derive the per-account available balance for the
 * negative-balance warning and the account picker of an edited instance. They
 * are usually cached already (header, drawer loader).
 */
export function ReviewPendingScreen({ from }: Props) {
  const t = useTranslations('recurrences')
  const backHref = reviewBackHref(from)
  const [pendingQ, accountsQ] = useQueries({
    queries: [
      {
        queryKey: QUERY_KEYS.recurrencesPendingInstances,
        queryFn: () => getPendingRecurrenceInstances(createClient()),
        // NO AUTO-RETRY: the read has a 15s deadline of its own
        // (`withReadTimeout`), and a retry on top of it is thirty seconds of a
        // screen that looks exactly like having nothing to review. The retry is
        // the user's, on the button, once we have told them.
        retry: false,
      },
      { queryKey: QUERY_KEYS.accountsList, queryFn: () => getAccounts(createClient()) },
    ],
  })

  const availableByAccount = useMemo(() => {
    if (!accountsQ.data) return undefined
    const map: Record<string, Record<'ARS' | 'USD', number>> = {}
    for (const account of [...accountsQ.data.cash, ...accountsQ.data.bank]) {
      map[account.id] = account.balances
    }
    return map
  }, [accountsQ.data])

  const accounts = useMemo(
    () => (accountsQ.data ? toFormAccounts(accountsQ.data) : undefined),
    [accountsQ.data],
  )

  // A FAILED READ IS NOT AN EMPTY LIST: «todo al día» would be a claim the
  // failed read cannot support. `reviewFeedState` keeps the two apart and is
  // shared with native.
  const feed = reviewFeedState(pendingQ)

  return (
    <div className="flex flex-col gap-6">
      {/* Chrome from first paint: the title and the way back do not wait for data. */}
      <PageHeader
        title={t('pending.title')}
        description={t('pending.subtitle')}
        backLink={{ href: backHref, label: t('pending.back') }}
      />

      {feed.kind === 'loading' ? (
        <div className="flex flex-col gap-3" aria-hidden>
          <div className="h-[120px] animate-pulse rounded-2xl bg-border-soft" />
          <div className="h-[120px] animate-pulse rounded-2xl bg-border-soft" />
        </div>
      ) : feed.kind === 'unreadable' ? (
        <RecurrenceFailureNotice
          title={t('materialization.read_failed_title')}
          body={t('materialization.read_failed_body')}
          onRetry={() => void pendingQ.refetch()}
          retrying={pendingQ.isFetching}
        />
      ) : (
        <>
          {/* Rows are on screen and a refresh failed. They stay, stale and said
              to be so, rather than vanish over a transient failure. */}
          {feed.kind === 'list' && feed.refreshFailed && (
            <RecurrenceFailureNotice
              title={t('materialization.refresh_failed_title')}
              body={t('materialization.refresh_failed_body')}
              onRetry={() => void pendingQ.refetch()}
              retrying={pendingQ.isFetching}
            />
          )}
          <PendingRecurrencesList
            pending={pendingQ.data ?? []}
            accounts={accounts}
            availableByAccount={availableByAccount}
            backHref={backHref}
          />
        </>
      )}
    </div>
  )
}
