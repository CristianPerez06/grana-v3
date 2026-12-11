import { describe, expect, it } from 'vitest'

import { createServerPassCache } from '../server-pass'

/** A pass whose `exp` is `minutes` after `nowMs`. */
function pass(minutes: number, nowMs: number, sub = 'u1'): string {
  const payload = Buffer.from(JSON.stringify({ sub, exp: Math.floor(nowMs / 1000) + minutes * 60 }))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
  return `h.${payload}.s`
}

function setup(minutes = 15) {
  let clock = 1_800_000_000_000
  let calls = 0
  const cache = createServerPassCache({ now: () => clock })
  const fetchPass = async () => {
    calls += 1
    await new Promise((resolve) => setTimeout(resolve, 2))
    return pass(minutes, clock)
  }
  return {
    cache,
    fetchPass,
    calls: () => calls,
    advance: (ms: number) => {
      clock += ms
    },
  }
}

describe('server Data API pass cache', () => {
  it('asks once for a render that makes several queries in one session', async () => {
    const { cache, fetchPass, calls } = setup()
    await Promise.all(Array.from({ length: 6 }, () => cache.get('cookie-a', fetchPass)))
    await cache.get('cookie-a', fetchPass)
    expect(calls()).toBe(1)
  })

  it('never hands one session the pass of another', async () => {
    const { cache, fetchPass, calls } = setup()
    const a = await cache.get('cookie-a', fetchPass)
    const b = await cache.get('cookie-b', fetchPass)
    expect(calls()).toBe(2)
    expect(a).not.toBeNull()
    expect(b).not.toBeNull()
  })

  it('asks again when the pass is within a minute of expiring', async () => {
    const { cache, fetchPass, calls, advance } = setup()
    await cache.get('cookie-a', fetchPass)
    advance(14.5 * 60_000)
    await cache.get('cookie-a', fetchPass)
    expect(calls()).toBe(2)
  })

  it('keeps nothing without a session cookie', async () => {
    const { cache, fetchPass, calls } = setup()
    await cache.get(undefined, fetchPass)
    await cache.get(undefined, fetchPass)
    expect(calls()).toBe(2)
    expect(cache.size()).toBe(0)
  })

  it('does not keep a refused pass', async () => {
    const cache = createServerPassCache()
    let calls = 0
    const refused = async () => {
      calls += 1
      return null
    }
    await cache.get('cookie-a', refused)
    await cache.get('cookie-a', refused)
    expect(calls).toBe(2)
  })

  it('bounds how many sessions it keeps', async () => {
    const cache = createServerPassCache({ maxSessions: 3 })
    const fetchPass = async () => pass(15, Date.now())
    for (const c of ['a', 'b', 'c', 'd', 'e']) await cache.get(c, fetchPass)
    expect(cache.size()).toBe(3)
  })
})
