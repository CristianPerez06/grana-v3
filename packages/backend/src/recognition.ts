import { fetchWithToken } from '@neon/postgrest-js'

import type { GetToken } from './client'

/**
 * Waiting out the seconds after the database wakes in which it does not know
 * who is asking.
 *
 * Neon suspends the database after five minutes without use. For several
 * seconds after it wakes, the Data API accepts a valid pass and answers 200,
 * but `auth.uid()` is null: row-level security hides every row and refuses
 * every insert, and nothing anywhere says so. Pinpoint met it first (its issue
 * #315): a person opening the app after a quiet spell got an empty list. Here
 * it would be worse — an empty ledger reads as a balance of zero.
 *
 * So the first request after a quiet spell first asks `current_user_id()` who
 * the database sees, and goes out only once the answer names somebody. An
 * answer of nobody is asked again every second for up to ten; after that the
 * request is not sent and an ordinary error comes back instead, which every
 * screen already knows how to show. If the question itself cannot be asked —
 * no connection, a database without the function — the request goes out
 * unchanged, so being offline behaves exactly as it did.
 */

/** Under Neon's five-minute suspend, so any request that could meet a sleeping database is checked. */
export const QUIET_MS = 4 * 60_000
/** How long to wait between asking again. */
export const RETRY_MS = 1_000
/** How long to keep asking before giving up. The window Pinpoint saw on `development` was about six seconds. */
export const LIMIT_MS = 10_000

/** The error code the synthetic refusal carries, so it can be told apart in logs. */
export const UNRECOGNISED_CODE = 'GRANA_UNRECOGNISED'

type Answer = 'recognised' | 'nobody' | 'unknown'

export interface RecognitionState {
  /** When a Data API response last arrived from this process, in ms. */
  lastAnswerAt: number
  /** The check under way, which requests arriving meanwhile wait on. */
  checking: Promise<Answer> | null
}

/**
 * Held for the whole process, not per client. Whether the database is reading
 * passes is a fact about the database, not about the person, so one clock can
 * serve every client here — the web server makes one per request, and a clock
 * per client would check on every page.
 */
const shared: RecognitionState = { lastAnswerAt: 0, checking: null }

export interface GuardOptions {
  /** The Data API address, ending in `/rest/v1`. */
  url: string
  getToken: GetToken
  fetch?: typeof fetch
  /** Headers every request carries, the check included. */
  headers?: Record<string, string>
  /** For tests. */
  state?: RecognitionState
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}

/** A `fetch` for the Data API that adds the pass and waits for the database to recognise it. */
export function recognisingFetch(options: GuardOptions): typeof fetch {
  const base = options.fetch ?? fetch
  const state = options.state ?? shared
  const now = options.now ?? Date.now
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)))
  const checkUrl = `${options.url.replace(/\/+$/, '')}/rpc/current_user_id`

  async function ask(token: string): Promise<Answer | null> {
    try {
      const response = await base(checkUrl, {
        method: 'POST',
        headers: {
          ...options.headers,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      })
      if (!response.ok) return 'unknown'
      const id: unknown = await response.json()
      return typeof id === 'string' && id !== '' ? 'recognised' : null
    } catch {
      return 'unknown'
    }
  }

  async function check(token: string): Promise<Answer> {
    const deadline = now() + LIMIT_MS
    for (;;) {
      const answer = await ask(token)
      if (answer) return answer
      if (now() + RETRY_MS > deadline) return 'nobody'
      await sleep(RETRY_MS)
    }
  }

  return async (input, init) => {
    const token = await options.getToken()
    // No pass: nothing to check, and the request fails as it always has.
    const send = fetchWithToken(() => Promise.resolve(token), base)
    if (!token) return send(input, init)

    if (now() - state.lastAnswerAt >= QUIET_MS) {
      state.checking ??= check(token).finally(() => {
        state.checking = null
      })
      const answer = await state.checking
      if (answer === 'nobody') return unrecognised()
      if (answer === 'recognised') state.lastAnswerAt = now()
    }

    const response = await send(input, init)
    state.lastAnswerAt = now()
    return response
  }
}

/** Shaped like a PostgREST error, so the client hands it back as an ordinary `error`. */
function unrecognised(): Response {
  return new Response(
    JSON.stringify({
      code: UNRECOGNISED_CODE,
      message: 'The database did not recognise the signed-in person.',
      details: null,
      hint: null,
    }),
    { status: 503, headers: { 'Content-Type': 'application/json' } },
  )
}
