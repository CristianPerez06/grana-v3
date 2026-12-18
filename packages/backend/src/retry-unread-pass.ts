/**
 * Retrying a request the database refused because it had not read its pass.
 *
 * Not related to Resend, the email service: this module sends nothing but the
 * same Data API request again.
 *
 * On the first request served over a new backend connection, Neon's Data API
 * sometimes switches to `authenticated` without the pass's id reaching
 * Postgres. `current_user_id()` (migration 0003) refuses that request with
 * PT503 instead of letting row-level security answer it as nobody; PostgREST
 * returns HTTP 503 with `"code": "PT503"`, and the request was rolled back
 * whole, so sending it again is safe — writes included.
 *
 * Nothing is asked beforehand ("who am I?"): the check and the real request can
 * travel over different connections, so a yes would say nothing about the next
 * one. Pinpoint built that first and it failed on the phone (#315).
 */

/** The code `current_user_id()` raises when no id was read. */
export const UNREAD_PASS = 'PT503'

export interface RetryTiming {
  /** Pause between attempts. */
  retryMs?: number
  /** After this long the refusal goes back to the caller as an ordinary error. */
  limitMs?: number
  /** For tests: how to wait, and what time it is. */
  wait?: (ms: number) => Promise<void>
  now?: () => number
}

const RETRY_MS = 1_000
const LIMIT_MS = 10_000

export function retryingUnreadPass(send: typeof fetch, timing: RetryTiming = {}): typeof fetch {
  const retryMs = timing.retryMs ?? RETRY_MS
  const limitMs = timing.limitMs ?? LIMIT_MS
  const wait = timing.wait ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)))
  const now = timing.now ?? Date.now

  return async (input, init) => {
    const deadline = now() + limitMs
    for (;;) {
      const response = await send(input, init)
      if (!(await isUnreadPass(response))) return response
      if (now() + retryMs > deadline) return response
      await wait(retryMs)
    }
  }
}

async function isUnreadPass(response: Response): Promise<boolean> {
  if (response.status !== 503) return false
  try {
    const body = (await response.clone().json()) as { code?: unknown }
    return body?.code === UNREAD_PASS
  } catch {
    return false
  }
}
