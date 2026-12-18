import { describe, expect, it } from 'vitest'

import { createGranaClient } from '../src/client'
import { retryingUnreadPass } from '../src/retry-unread-pass'

const unread = () =>
  new Response(
    JSON.stringify({ code: 'PT503', message: "The database has not read this request's pass yet." }),
    { status: 503, headers: { 'content-type': 'application/json' } },
  )
const rows = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })

/** A clock that only moves when the code under test waits. */
function clock() {
  let t = 0
  const waits: number[] = []
  return {
    waits,
    now: () => t,
    wait: async (ms: number) => {
      waits.push(ms)
      t += ms
    },
  }
}

function scripted(answers: (() => Response)[]) {
  const sent: { url: string; body: unknown }[] = []
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ url: String(input), body: init?.body })
    // The last answer repeats once the script runs out.
    const next = answers.length > 1 ? answers.shift()! : answers[0]!
    return next()
  }) as typeof fetch
  return { send, sent }
}

describe('retryingUnreadPass', () => {
  it('sends again, a second apart, until the database reads the pass', async () => {
    const c = clock()
    const { send, sent } = scripted([unread, unread, () => rows([{ id: 1 }])])
    const response = await retryingUnreadPass(send, c)('https://db/rest/v1/accounts', {
      method: 'POST',
      body: '{"name":"Banco"}',
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([{ id: 1 }])
    expect(sent).toHaveLength(3)
    // A write goes again whole: the refused one was rolled back.
    expect(sent.every((s) => s.body === '{"name":"Banco"}')).toBe(true)
    expect(c.waits).toEqual([1000, 1000])
  })

  it('gives up after ten seconds and hands the refusal back as an ordinary error', async () => {
    const c = clock()
    const { send, sent } = scripted([unread])
    const response = await retryingUnreadPass(send, c)('https://db/rest/v1/accounts')
    expect(response.status).toBe(503)
    expect(((await response.json()) as { code: string }).code).toBe('PT503')
    expect(sent).toHaveLength(11)
  })

  it('leaves every other answer alone, errors included, without waiting', async () => {
    const c = clock()
    for (const answer of [
      () => rows([]),
      () => new Response('{"code":"42501"}', { status: 403 }),
      () => new Response('{"code":"PGRST000"}', { status: 503 }),
      () => new Response('upstream down', { status: 503 }),
    ]) {
      const { send, sent } = scripted([answer])
      await retryingUnreadPass(send, c)('https://db/rest/v1/x')
      expect(sent).toHaveLength(1)
    }
    expect(c.waits).toEqual([])
  })
})

describe('createGranaClient resends a refused request', () => {
  it('reads the rows the second attempt brings, asking for the pass each time', async () => {
    let asked = 0
    const answers = [unread, () => rows([{ id: 'acc-1' }])]
    const client = createGranaClient({
      url: 'https://db/rest/v1',
      getToken: async () => {
        asked += 1
        return 'a.b.c'
      },
      fetch: (async () => answers.shift()!()) as typeof fetch,
    })
    const { data, error } = await client.from('accounts').select('id')
    expect(error).toBeNull()
    expect(data).toEqual([{ id: 'acc-1' }])
    expect(asked).toBe(2)
  }, 5_000)
})
