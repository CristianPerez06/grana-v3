import { describe, expect, it } from 'vitest'

import {
  LIMIT_MS,
  QUIET_MS,
  recognisingFetch,
  type RecognitionState,
  UNRECOGNISED_CODE,
} from '../src/recognition'

const URL = 'https://db.example/rest/v1'
const CHECK = `${URL}/rpc/current_user_id`
const READ = `${URL}/transactions?select=*`

/**
 * A fake Data API and a fake clock. `answers` is what `current_user_id` says on
 * each successive call: an id, null for nobody, or 'down' for a failed request.
 */
function setup({
  answers = ['someone'],
  lastAnswerAt = -Infinity,
  token = 'pass' as string | null,
}: {
  answers?: (string | null | 'down' | 'missing')[]
  lastAnswerAt?: number
  token?: string | null
} = {}) {
  let clock = 1_000_000
  const calls: string[] = []
  const state: RecognitionState = { lastAnswerAt, checking: null }
  let asked = 0

  const fakeFetch = (async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url === CHECK) {
      const answer = answers[Math.min(asked++, answers.length - 1)]
      if (answer === 'down') throw new TypeError('Network request failed')
      if (answer === 'missing') return new Response('{}', { status: 404 })
      return new Response(JSON.stringify(answer), { status: 200 })
    }
    return new Response('[]', { status: 200 })
  }) as typeof fetch

  const guarded = recognisingFetch({
    url: URL,
    getToken: async () => token,
    fetch: fakeFetch,
    state,
    now: () => clock,
    sleep: async (ms) => {
      clock += ms
    },
  })

  return {
    guarded,
    calls,
    state,
    get clock() {
      return clock
    },
    advance(ms: number) {
      clock += ms
    },
    checks: () => calls.filter((url) => url === CHECK).length,
    reads: () => calls.filter((url) => url === READ).length,
  }
}

describe('recognisingFetch', () => {
  it('does not check while the database has answered recently', async () => {
    const t = setup({ lastAnswerAt: 1_000_000 - 60_000 })
    await t.guarded(READ)
    expect(t.checks()).toBe(0)
    expect(t.reads()).toBe(1)
  })

  it('checks once after a quiet spell, then sends the request', async () => {
    const t = setup()
    const response = await t.guarded(READ)
    expect(response.status).toBe(200)
    expect(t.calls).toEqual([CHECK, READ])

    t.advance(QUIET_MS - 1)
    await t.guarded(READ)
    expect(t.checks()).toBe(1)
  })

  it('checks again once the process has been quiet long enough', async () => {
    const t = setup()
    await t.guarded(READ)
    t.advance(QUIET_MS)
    await t.guarded(READ)
    expect(t.checks()).toBe(2)
  })

  it('asks again while the database sees nobody, and sends once it sees someone', async () => {
    const t = setup({ answers: [null, null, null, 'someone'] })
    const response = await t.guarded(READ)
    expect(response.status).toBe(200)
    expect(t.checks()).toBe(4)
    expect(t.reads()).toBe(1)
  })

  it('gives up after the limit with an error, and does not send the request', async () => {
    const t = setup({ answers: [null] })
    const started = t.clock
    const response = await t.guarded(READ)
    expect(response.status).toBe(503)
    expect(((await response.json()) as { code: string }).code).toBe(UNRECOGNISED_CODE)
    expect(t.reads()).toBe(0)
    expect(t.clock - started).toBeLessThanOrEqual(LIMIT_MS)
  })

  it('does not count a refusal as the database having answered', async () => {
    const t = setup({ answers: [null, null, null, null, null, null, null, null, null, null, null, null, 'someone'] })
    await t.guarded(READ)
    const checksAfterFirst = t.checks()
    await t.guarded(READ)
    expect(t.checks()).toBeGreaterThan(checksAfterFirst)
  })

  it('sends the request without checking when nobody is signed in', async () => {
    const t = setup({ token: null })
    await expect(t.guarded(READ)).rejects.toThrow()
    expect(t.checks()).toBe(0)
  })

  it('sends the request unchanged when the check cannot be made', async () => {
    const t = setup({ answers: ['down'] })
    const response = await t.guarded(READ)
    expect(response.status).toBe(200)
    expect(t.calls).toEqual([CHECK, READ])
  })

  it('sends the request unchanged when the database has no such function yet', async () => {
    const t = setup({ answers: ['missing'] })
    const response = await t.guarded(READ)
    expect(response.status).toBe(200)
    expect(t.reads()).toBe(1)
  })

  it('makes requests arriving during a check wait on that one check', async () => {
    const t = setup({ answers: [null, 'someone'] })
    const responses = await Promise.all([t.guarded(READ), t.guarded(READ), t.guarded(READ)])
    expect(responses.map((each) => each.status)).toEqual([200, 200, 200])
    expect(t.checks()).toBe(2)
    expect(t.reads()).toBe(3)
  })

  it('carries the pass on the check', async () => {
    let authorization: string | null = null
    const guarded = recognisingFetch({
      url: URL,
      getToken: async () => 'the-pass',
      state: { lastAnswerAt: -Infinity, checking: null },
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) === CHECK) {
          authorization = new Headers(init?.headers).get('Authorization')
          return new Response('"someone"', { status: 200 })
        }
        return new Response('[]', { status: 200 })
      }) as typeof fetch,
    })
    await guarded(READ)
    expect(authorization).toBe('Bearer the-pass')
  })
})

describe('recognisingFetch — headers', () => {
  it('sends the extra headers on the check too', async () => {
    let apikey: string | null = null
    const guarded = recognisingFetch({
      url: URL,
      getToken: async () => 'the-pass',
      headers: { apikey: 'public-key' },
      state: { lastAnswerAt: -Infinity, checking: null },
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) === CHECK) {
          apikey = new Headers(init?.headers).get('apikey')
          return new Response('"someone"', { status: 200 })
        }
        return new Response('[]', { status: 200 })
      }) as typeof fetch,
    })
    await guarded(READ)
    expect(apikey).toBe('public-key')
  })
})
