'use client'

import { type ReactNode } from 'react'
import { useQueries } from '@tanstack/react-query'
import { getAccountDetail, getInstitutions } from '@/lib/accounts/queries'
import { createClient } from '@/lib/backend/client'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { EditAccountDrawerProvider } from './edit-account-drawer'

type Props = {
  accountId: string
  children: ReactNode
}

/**
 * Mounts `<EditAccountDrawerProvider>` only when both `account` (with
 * institution + currencies — the form needs them prefilled) and the
 * `institutions` catalog are loaded. Renders children directly otherwise so
 * the rest of the shell paints without blocking on the drawer.
 *
 * Until the provider mounts, `useEditAccountDrawer()` consumers return null,
 * which the header reads as "keep the pencil disabled": there is no edit page
 * to fall back to (spec `web-app-shell`).
 */
export function EditAccountDrawerLoader({ accountId, children }: Props) {
  const [accountQ, institutionsQ] = useQueries({
    queries: [
      {
        queryKey: QUERY_KEYS.accountDetail(accountId),
        queryFn: () => getAccountDetail(createClient(), accountId),
      },
      {
        queryKey: QUERY_KEYS.institutions,
        queryFn: () => getInstitutions(createClient()),
      },
    ],
  })

  if (!accountQ.data || !institutionsQ.data) {
    return <>{children}</>
  }

  return (
    <EditAccountDrawerProvider account={accountQ.data} institutions={institutionsQ.data}>
      {children}
    </EditAccountDrawerProvider>
  )
}
