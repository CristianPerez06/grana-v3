import { createGranaClient, type GranaDbClient } from '@grana/backend'

import { dataApiUrl } from './config'

const MARGIN_MS = 60_000

function expiryOf(token: string): number {
  try {
    const payload = token.split('.')[1] ?? ''
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const { exp } = JSON.parse(json) as { exp?: number }
    return typeof exp === 'number' ? exp * 1000 : 0
  } catch {
    return 0
  }
}

type PassStore = {
  held: { token: string; expiresAt: number } | null
  /** A screen opening fires several reads at once; they share one request. */
  asking: Promise<string | null> | null
}

const emptyStore = (): PassStore => ({ held: null, asking: null })

/**
 * The pass of the current session, shared by every client `createClient()`
 * makes. Read paths build a client per query (`queryFn: () => read(createClient())`),
 * so a pass held per client was a pass per query, and the sign-in service
 * rate-limits those (issue #242).
 */
let store: PassStore = emptyStore()

/**
 * Drop the pass held for the session. The authenticated shell calls it when it
 * opens and when it closes (`AppQueryProvider`): signing in and out moves
 * between screens without reloading, and the next person must never read with
 * the previous one's pass. A request for a pass still in flight lands on the
 * store it was asked from, which is no longer the current one.
 */
export function resetBrowserPass(): void {
  store = emptyStore()
}

async function ask(into: PassStore): Promise<string | null> {
  const response = await fetch('/api/auth/token', { credentials: 'same-origin' })
  if (!response.ok) return null
  const { token } = (await response.json()) as { token?: string }
  if (!token) return null
  into.held = { token, expiresAt: expiryOf(token) }
  return token
}

/**
 * The person's pass, as the Data API client sends it. Also what the receipt
 * reader checks (spec `receipt-scan`), so it is exported for that request.
 */
export function getToken(): Promise<string | null> {
  const current = store
  if (current.held && current.held.expiresAt - MARGIN_MS > Date.now()) {
    return Promise.resolve(current.held.token)
  }
  current.held = null
  current.asking ??= ask(current).finally(() => {
    current.asking = null
  })
  return current.asking
}

/**
 * The Data API, for client components (TanStack reads and the few browser
 * writes).
 *
 * The pass comes from this site's own `/api/auth/token`, which the sign-in
 * integration answers from the session cookie, and is kept until a minute
 * before it expires — passes last fifteen minutes. It is kept for the SESSION,
 * not per client: see `store` above.
 */
export function createClient(): GranaDbClient {
  return createGranaClient({ url: dataApiUrl(), getToken })
}
