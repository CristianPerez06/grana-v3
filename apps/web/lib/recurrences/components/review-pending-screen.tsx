'use client'

import { useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Check, Clock, Repeat, Undo2, X } from 'lucide-react'
import { reviewBackHref, reviewFeedState, reviewInboxAllClear } from '@grana/recurrences'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { RecurrenceFailureNotice } from './materialization-notice'
import { PendingRecurrencesList } from './review-pending-list'
import { RecurrenceSuggestionCard } from './recurrence-suggestion-card'
import { PendingReimbursementsList } from '@/lib/transactions/components/pending-reimbursements-list'
import { useReviewInbox } from '@/lib/recurrences/use-review-inbox'
import { createClient } from '@/lib/backend/client'
import { getAccounts } from '@/lib/accounts/queries'
import { toFormAccounts } from '@/lib/accounts/form-accounts'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { formatDateISO, getTodayAR } from '@/lib/date'

type Props = {
  /** The `from` search param: which header's button brought the user here. */
  from?: string
}

type Notice = { message: string; ruleHref?: string }

const ACCENT = {
  gold: 'bg-warning-bg text-warning-deep',
  slate: 'bg-slate-soft text-slate',
  plain: 'bg-border-soft text-text-muted',
} as const

function SectionHead({
  icon,
  accent,
  title,
  count,
  hint,
}: {
  icon: ReactNode
  accent: keyof typeof ACCENT
  title: string
  count?: number
  hint?: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-[9px]', ACCENT[accent])}>
        {icon}
      </span>
      <h2 className="text-[15px] font-extrabold tracking-[-0.01em] text-text">{title}</h2>
      {count != null && (
        <span className={cn('rounded-full px-2 py-0.5 text-[12px] font-bold', ACCENT[accent])}>
          {count}
        </span>
      )}
      {hint && <span className="text-[13px] text-text-muted max-sm:basis-full">{hint}</span>}
    </div>
  )
}

/**
 * The «Por revisar» screen (`/activity/review`): everything waiting for the
 * person's answer, in three sections, always in this order — Vencimientos,
 * Reintegros a confirmar, Sugerencias. A section with nothing to show is not
 * rendered, not even its title, and nothing folds.
 *
 * Reads through `useReviewInbox`, the same cache the header button uses. The
 * screen owns the ONE success notice (each section reports through
 * `onResolved`) and the «todo al día», which needs both money reads arrived and
 * empty. A section whose read failed says so in its place, with a retry; the
 * suggestion section just does not show.
 *
 * Accounts are read too, for the vencimientos' negative-balance warning and the
 * account picker of an edited instance. They are usually cached already.
 */
export function ReviewPendingScreen({ from }: Props) {
  const t = useTranslations('recurrences')
  const tTx = useTranslations('transactions')
  const backHref = reviewBackHref(from)
  const { instances, reimbursements, suggestion } = useReviewInbox()
  const accountsQ = useQuery({
    queryKey: QUERY_KEYS.accountsList,
    queryFn: () => getAccounts(createClient()),
  })
  const [notice, setNotice] = useState<Notice | null>(null)
  const todayISO = formatDateISO(getTodayAR())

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

  // A FAILED READ IS NOT AN EMPTY LIST: «todo al día» would be a claim a failed
  // read cannot support. `reviewFeedState` keeps the two apart, shared with native.
  const instancesFeed = reviewFeedState(instances)
  const reimbursementsFeed = reviewFeedState(reimbursements)
  const allClear = reviewInboxAllClear({ instances, reimbursements })
  const loading = instancesFeed.kind === 'loading' || reimbursementsFeed.kind === 'loading'

  const onResolved = (message: string) => setNotice({ message })

  return (
    <div className="flex flex-col gap-6">
      {/* Chrome from first paint: the title and the way back do not wait for data. */}
      <PageHeader
        title={t('review_inbox.title')}
        description={t('review_inbox.subtitle')}
        backLink={{ href: backHref, label: t('review_inbox.back') }}
      />

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-[12px] border border-emerald/30 bg-[var(--emerald-soft)] px-3 py-2 text-sm font-medium text-emerald-deep">
          <span className="flex items-center gap-2">
            <Check className="size-4" aria-hidden />
            {notice.message}
            {notice.ruleHref && (
              <Link href={notice.ruleHref} className="font-bold underline underline-offset-2">
                {t('review_inbox.view_rule')}
              </Link>
            )}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-deep/70 hover:text-emerald-deep"
            aria-label={t('review_inbox.close_notice')}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3" aria-hidden>
          <div className="h-[120px] animate-pulse rounded-2xl bg-border-soft" />
          <div className="h-[120px] animate-pulse rounded-2xl bg-border-soft" />
        </div>
      ) : (
        <>
          {allClear && (
            // NOT an empty screen and NOT a redirect: resolving the last one
            // leaves the notice above and says the person is caught up, with
            // the way back in reach. A suggestion, if any, stays below.
            <Card className="flex flex-col items-center gap-2.5 px-6 py-10 text-center">
              <span className="flex size-[52px] items-center justify-center rounded-full bg-[var(--emerald-soft)] text-emerald-deep">
                <Check className="size-[26px]" aria-hidden />
              </span>
              <h2 className="text-[17px] font-extrabold text-text">
                {t('review_inbox.all_clear_title')}
              </h2>
              <p className="text-sm text-text-muted">{t('review_inbox.all_clear')}</p>
              <Button asChild variant="secondary" size="sm" className="mt-1.5">
                <Link href={backHref}>{t('review_inbox.back')}</Link>
              </Button>
            </Card>
          )}

          {instancesFeed.kind === 'unreadable' ? (
            <section className="flex flex-col gap-3">
              <SectionHead
                icon={<Clock className="size-4" aria-hidden />}
                accent="gold"
                title={t('review_inbox.sections.instances')}
              />
              <RecurrenceFailureNotice
                title={t('materialization.read_failed_title')}
                body={t('materialization.read_failed_body')}
                onRetry={() => void instances.refetch()}
                retrying={instances.isFetching}
              />
            </section>
          ) : instancesFeed.kind === 'list' ? (
            <section className="flex flex-col gap-3">
              <SectionHead
                icon={<Clock className="size-4" aria-hidden />}
                accent="gold"
                title={t('review_inbox.sections.instances')}
                count={instances.data?.length}
                hint={t('pending.subtitle')}
              />
              {/* Rows are on screen and a refresh failed. They stay, stale and
                  said to be so, rather than vanish over a transient failure. */}
              {instancesFeed.refreshFailed && (
                <RecurrenceFailureNotice
                  title={t('materialization.refresh_failed_title')}
                  body={t('materialization.refresh_failed_body')}
                  onRetry={() => void instances.refetch()}
                  retrying={instances.isFetching}
                />
              )}
              <PendingRecurrencesList
                pending={instances.data ?? []}
                accounts={accounts}
                availableByAccount={availableByAccount}
                onResolved={onResolved}
              />
            </section>
          ) : null}

          {reimbursementsFeed.kind === 'unreadable' ? (
            <section className="flex flex-col gap-3">
              <SectionHead
                icon={<Undo2 className="size-4" aria-hidden />}
                accent="slate"
                title={t('review_inbox.sections.reimbursements')}
              />
              <RecurrenceFailureNotice
                title={t('review_inbox.reimbursements_failed_title')}
                body={t('review_inbox.reimbursements_failed_body')}
                onRetry={() => void reimbursements.refetch()}
                retrying={reimbursements.isFetching}
              />
            </section>
          ) : reimbursementsFeed.kind === 'list' ? (
            <section className="flex flex-col gap-3">
              <SectionHead
                icon={<Undo2 className="size-4" aria-hidden />}
                accent="slate"
                title={t('review_inbox.sections.reimbursements')}
                count={reimbursements.data?.length}
                hint={tTx('reimbursement.pending.subtitle')}
              />
              {reimbursementsFeed.refreshFailed && (
                <RecurrenceFailureNotice
                  title={t('materialization.refresh_failed_title')}
                  body={t('materialization.refresh_failed_body')}
                  onRetry={() => void reimbursements.refetch()}
                  retrying={reimbursements.isFetching}
                />
              )}
              <Card className="overflow-hidden">
                <PendingReimbursementsList
                  pending={reimbursements.data ?? []}
                  todayISO={todayISO}
                  onResolved={onResolved}
                />
              </Card>
            </section>
          ) : null}

          {/* A hint, not money: a failed read just leaves the section out. */}
          {suggestion.data && !suggestion.error && (
            <section className="flex flex-col gap-3">
              <SectionHead
                icon={<Repeat className="size-4" aria-hidden />}
                accent="plain"
                title={t('review_inbox.sections.suggestions')}
              />
              <Card className="overflow-hidden">
                <RecurrenceSuggestionCard
                  suggestion={suggestion.data}
                  onResolved={(message, ruleId) =>
                    setNotice({
                      message,
                      ruleHref: ruleId ? `/activity/recurring/${ruleId}` : undefined,
                    })
                  }
                />
              </Card>
            </section>
          )}
        </>
      )}
    </div>
  )
}
