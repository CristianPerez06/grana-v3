'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useQueries, useQuery } from '@tanstack/react-query'
import { computeRunningBalances, type RunningBalanceRow } from '@grana/money-logic'
import {
  clearEmptyState,
  emptyVariant,
  filtersSkipRows,
  movementMatchesFilters,
} from '@grana/transactions'
import { MovementList } from '@/lib/transactions/components/movement-list'
import { MovementListSkeleton } from '@/lib/transactions/components/movement-list-skeleton'
import { Button } from '@/components/ui/button'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { getAccountDetail } from '@/lib/accounts/queries'
import { getAccountMovementsAscending } from '@/lib/transactions/queries'
import { getRecurrenceLinkedTransactionIds } from '@/lib/recurrences/queries'
import { createClient } from '@/lib/backend/client'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { useMovementDrawer } from '@/lib/transactions/movement-drawer-context'
import {
  INITIAL_BALANCE_ID_PREFIX,
  isInitialBalanceMovement,
  toFinancialMovement,
  toInitialBalanceMovement,
  type FinancialMovement,
} from '@/lib/transactions/movements'
import { useTransactionsFilters } from '@/lib/transactions/filters-context'
import { useAccountCurrencyLens } from './use-account-currency-lens'

type Props = {
  accountId: string
}

/**
 * Client container for the account-scoped movement list. One server query
 * loads the full ascending history (the running balance source); the visible
 * page is derived client-side from the same dataset via filter + slice. The
 * running balance is computed once over the unfiltered history and shown only
 * when there are no content filters active (filters skip rows ⇒ a per-row
 * running balance would be misleading).
 */
export function MovementListAccountContainer({ accountId }: Props) {
  const { filters, limit, apply, loadMore } = useTransactionsFilters()
  const drawer = useMovementDrawer()
  const tCommon = useTranslations('common')
  const tAccounts = useTranslations('accounts')
  const tTransactions = useTranslations('transactions')
  const tError = useTranslations('error')

  const [ascendingQ, accountQ] = useQueries({
    queries: [
      {
        queryKey: QUERY_KEYS.accountMovementsAscending(accountId),
        queryFn: () => getAccountMovementsAscending(createClient(), accountId),
      },
      {
        queryKey: QUERY_KEYS.accountDetail(accountId),
        queryFn: () => getAccountDetail(createClient(), accountId),
      },
    ],
  })

  // Running balance: needs the FULL ascending history + the account's per-currency
  // initial balances. Both come from cached queries; recompute only when one changes.
  const running = useMemo(() => {
    if (!ascendingQ.data || !accountQ.data) return null
    const account = accountQ.data
    const initial = {
      ARS: Number(
        account.currencies.find((c) => c.currency_code === 'ARS')?.initial_balance ?? 0,
      ),
      USD: Number(
        account.currencies.find((c) => c.currency_code === 'USD')?.initial_balance ?? 0,
      ),
    }
    const snapshots = computeRunningBalances(
      ascendingQ.data as RunningBalanceRow[],
      accountId,
      initial,
    )
    // The synthetic "saldo inicial" rows snapshot the starting balance itself
    // (their row displays the per-currency value before any movement).
    for (const c of account.currencies) {
      if (Number(c.initial_balance) === 0) continue
      snapshots.set(`${INITIAL_BALANCE_ID_PREFIX}${c.currency_code}`, initial)
    }
    return snapshots
  }, [ascendingQ.data, accountQ.data, accountId])

  // Display order (most recent first) + user filters + client-side pagination.
  // The per-currency "saldo inicial" is injected here as a synthetic row (it is
  // NOT a transaction), so it only ever exists in this account-scoped list.
  const allDisplayMovements = useMemo<FinancialMovement[]>(() => {
    if (!ascendingQ.data) return []
    const ascending = ascendingQ.data.map(toFinancialMovement)
    const account = accountQ.data
    if (account) {
      for (const c of account.currencies) {
        const initialBalance = Number(c.initial_balance)
        if (initialBalance === 0) continue
        ascending.push(
          toInitialBalanceMovement({
            accountId,
            accountName: account.name,
            currencyCode: c.currency_code,
            initialBalance,
            date: c.initial_balance_date,
            createdAt: c.created_at,
            label: tAccounts('labels.initialBalance'),
          }),
        )
      }
      // Re-establish calculation order (the server already sorts the real
      // rows; the synthetic ones land by date + created_at, stable otherwise).
      ascending.sort((a, b) =>
        a.date === b.date
          ? a.created_at.localeCompare(b.created_at)
          : a.date.localeCompare(b.date),
      )
    }
    return ascending.reverse()
  }, [ascendingQ.data, accountQ.data, accountId, tAccounts])

  // Currency lens: an account that uses both currencies shows one ledger at a
  // time (ARS by default); the ARS | USD pills next to the «Movimientos» title
  // switch it. A one-currency account has no pills and its lens is that one.
  const { lens, show: currencyIsLens } = useAccountCurrencyLens(accountId)

  // In memory: the full history is already loaded for the running balance. The
  // match is the shared one, the same native's account detail runs.
  const filteredMovements = useMemo(
    () => allDisplayMovements.filter((m) => movementMatchesFilters(m, filters, { accountId, lens })),
    [allDisplayMovements, filters, accountId, lens],
  )

  const pagedMovements = useMemo(
    () => filteredMovements.slice(0, limit),
    [filteredMovements, limit],
  )
  const hasMore = filteredMovements.length > pagedMovements.length

  // Synthetic rows are not transactions — their ids must never reach the
  // server (the recurrence lookup casts them to uuid).
  const movementIds = useMemo(
    () => pagedMovements.filter((m) => !isInitialBalanceMovement(m)).map((m) => m.id),
    [pagedMovements],
  )

  const linkedQ = useQuery({
    queryKey: QUERY_KEYS.transactionsLinkedRecurrenceIds(movementIds),
    queryFn: () => getRecurrenceLinkedTransactionIds(createClient(), movementIds),
    enabled: movementIds.length > 0,
  })

  if (ascendingQ.isPending) return <MovementListSkeleton />
  if (ascendingQ.error || !ascendingQ.data) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center text-sm text-text-muted">
        <p>{tTransactions('route.feed_error')}</p>
        <Button variant="secondary" onPress={() => void ascendingQ.refetch()}>
          {tError('retry_action')}
        </Button>
      </div>
    )
  }

  const surface = { currencyIsLens, showAccountFilter: false }
  const variant = emptyVariant(filters, surface)
  const recurrenceLinkedIds = linkedQ.data ? new Set(linkedQ.data) : undefined
  // Content filters AND a text search skip rows, so a running balance over what
  // is left would be wrong: hide it. The currency is the exception — it is the
  // lens, and it skips no row of the ledger whose balance is shown.
  const showRunningBalance = !filtersSkipRows(filters) ? running : null

  return (
    <div id="movement-list" className="scroll-mt-6 flex flex-col gap-6">
      <MovementList
        movements={pagedMovements}
        perspective={{ kind: 'account', accountId }}
        todayISO={formatDateISO(getTodayAR())}
        showAccount={false}
        recurrenceLinkedIds={recurrenceLinkedIds}
        runningBalances={showRunningBalance}
        currencyLens={lens}
        emptyState={{
          variant,
          query: filters.query,
          onAdd: drawer ? () => drawer.openCreate({ accountId }) : undefined,
          // Shared clearing; the ARS | USD lens is not a filter and stays.
          onClear: variant === 'none' ? undefined : () => apply(clearEmptyState(filters, surface)),
          // Welcome / month-empty differentiation requires a separate "has any
          // ever" probe; the legacy /accounts/[id] never offered it either,
          // so the MovementList component's default copy applies.
        }}
      />

      {hasMore && (
        <div className="flex justify-center">
          <Button asChild variant="secondary">
            <Link
              href="#"
              onClick={(e) => {
                e.preventDefault()
                loadMore()
              }}
            >
              {tCommon('load_more')}
            </Link>
          </Button>
        </div>
      )}
    </div>
  )
}

