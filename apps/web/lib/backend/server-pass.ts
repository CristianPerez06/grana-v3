import { createHash } from 'node:crypto'

/** Ask for a new pass a minute before the one held runs out. */
const MARGIN_MS = 60_000
/** Sessions kept at once; past it, expired ones go first, then the oldest. */
const MAX_SESSIONS = 500

function expiryOf(token: string): number {
  try {
    const payload = token.split('.')[1] ?? ''
    const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
    const { exp } = JSON.parse(json) as { exp?: number }
    return typeof exp === 'number' ? exp * 1000 : 0
  } catch {
    return 0
  }
}

type Held = { token: string; expiresAt: number }

/**
 * The server's Data API passes, one per session (spec `web-data-access`: «El
 * servidor reusa el pase de datos mientras la sesión sea la misma»).
 *
 * Keyed by a hash of the session cookie, never the cookie itself: a request
 * with another cookie — another person, or the same one after an action in that
 * request changed the session — gets its own pass. Lives in this process's
 * memory only. Kept apart from `server.ts` so it can be tested without Next.
 */
export function createServerPassCache({
  now = () => Date.now(),
  maxSessions = MAX_SESSIONS,
}: { now?: () => number; maxSessions?: number } = {}) {
  const held = new Map<string, Held>()
  const asking = new Map<string, Promise<string | null>>()

  const keyOf = (sessionCookie: string) => createHash('sha256').update(sessionCookie).digest('hex')

  function remember(key: string, pass: Held) {
    held.delete(key)
    held.set(key, pass)
    if (held.size <= maxSessions) return
    for (const [k, v] of held) if (v.expiresAt - MARGIN_MS <= now()) held.delete(k)
    while (held.size > maxSessions) held.delete(held.keys().next().value as string)
  }

  /**
   * The pass for this session cookie. `fetchPass` asks the sign-in service; it
   * only runs when there is no usable pass, and concurrent queries of one
   * session share a single call. Without a session cookie nothing is kept.
   */
  function get(
    sessionCookie: string | undefined,
    fetchPass: () => Promise<string | null>,
  ): Promise<string | null> {
    if (!sessionCookie) return fetchPass()
    const key = keyOf(sessionCookie)
    const current = held.get(key)
    if (current && current.expiresAt - MARGIN_MS > now()) return Promise.resolve(current.token)
    held.delete(key)

    const inFlight = asking.get(key)
    if (inFlight) return inFlight
    const request = fetchPass()
      .then((token) => {
        if (token) remember(key, { token, expiresAt: expiryOf(token) })
        return token
      })
      .finally(() => asking.delete(key))
    asking.set(key, request)
    return request
  }

  return { get, size: () => held.size }
}
