'use client'

import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { useQueries } from '@tanstack/react-query'
import { getAccountDetail } from '@/lib/accounts/queries'
import { getAccountMovementsAscending } from '@/lib/transactions/queries'
import { createClient } from '@/lib/backend/client'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import {
  toFinancialMovement,
  toInitialBalanceMovement,
  type FinancialMovement,
} from '@/lib/transactions/movements'

/**
 * The account detail's whole history as rows, most recent first, with the
 * per-currency «Saldo inicial» rows. The list filters and pages it in memory,
 * and the filters panel counts its draft over it («Ver N movimientos»), so both
 * read the same rows. Both queries are shared by key: no extra fetch.
 */
export function useAccountDisplayMovements(accountId: string) {
  const tAccounts = useTranslations('accounts')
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

  return { ascendingQ, accountQ, allDisplayMovements }
}
