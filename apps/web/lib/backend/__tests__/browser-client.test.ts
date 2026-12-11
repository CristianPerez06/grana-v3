import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createClient, resetBrowserPass } from '../client'

const DATA_API = 'https://data.example/rest/v1'

/** A pass whose `exp` is `minutes` from now. */
function pass(minutes: number): string {
  const payload = btoa(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + minutes * 60 }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  return `h.${payload}.s`
}

describe('browser Data API client', () => {
  let tokenRequests: number
  let token: string

  beforeEach(() => {
    resetBrowserPass()
    vi.stubEnv('NEXT_PUBLIC_NEON_DATA_API_URL', DATA_API)
    tokenRequests = 0
    token = pass(15)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input instanceof Request ? input.url : input)
        if (url === '/api/auth/token') {
          tokenRequests += 1
          await new Promise((resolve) => setTimeout(resolve, 5))
          return new Response(JSON.stringify({ token }), { status: 200 })
        }
        return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } })
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('asks for one pass when five queries start at once', async () => {
    const db = createClient()
    await Promise.all(Array.from({ length: 5 }, () => db.from('profiles').select('id')))
    expect(tokenRequests).toBe(1)
  })

  it('keeps the pass for later queries while it has more than a minute left', async () => {
    const db = createClient()
    await db.from('profiles').select('id')
    await db.from('profiles').select('id')
    expect(tokenRequests).toBe(1)
  })

  it('asks again when the pass is within a minute of expiring', async () => {
    token = pass(0.5)
    const db = createClient()
    await db.from('profiles').select('id')
    await db.from('profiles').select('id')
    expect(tokenRequests).toBe(2)
  })

  // Read paths build a client per query; a pass per client was a pass per
  // query, and the sign-in service rate-limited them (#242).
  it('shares the pass between clients of the same session', async () => {
    await createClient().from('profiles').select('id')
    await createClient().from('profiles').select('id')
    expect(tokenRequests).toBe(1)
  })

  it('asks for a new pass once the session pass is dropped', async () => {
    await createClient().from('profiles').select('id')
    resetBrowserPass()
    await createClient().from('profiles').select('id')
    expect(tokenRequests).toBe(2)
  })
})
