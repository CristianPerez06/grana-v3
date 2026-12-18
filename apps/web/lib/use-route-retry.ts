'use client'

import { startTransition } from 'react'
import { useRouter } from 'next/navigation'

/**
 * The retry for a route's `error.tsx`.
 *
 * `reset()` alone only draws the segment again with what the browser already
 * holds; when the failure came from a server component (a read that failed),
 * the button looked dead — it repeated the same error without asking the server
 * again. Refreshing first makes the server run the reads again, and resetting
 * inside the same transition swaps the error for the new result once it lands.
 */
export function useRouteRetry(reset: () => void): () => void {
  const router = useRouter()
  return () =>
    startTransition(() => {
      router.refresh()
      reset()
    })
}
