'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/lib/query-client'
import { resetBrowserPass } from '@/lib/backend/client'

type Props = {
  children: ReactNode
}

/**
 * Mounts a single TanStack QueryClient for the entire authenticated app shell.
 * Lives at the (app) layout level so any component rendered under it — from
 * server-rendered routes that mount client mutation forms, to the fully
 * client-driven /activity shell — can call `useQueryClient()` without
 * having to know whether their host route opted into TanStack.
 *
 * One client per user session, kept stable across re-renders via lazy init.
 */
export function AppQueryProvider({ children }: Props) {
  // It also bounds the Data API pass (`lib/backend/client.ts`): dropped as the
  // shell opens — in the initializer, so before any child's query reads — and
  // again as it closes, which is what signing out does.
  const [client] = useState(() => {
    resetBrowserPass()
    return createQueryClient()
  })
  useEffect(() => () => resetBrowserPass(), [])
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
