import { describe, expect, it } from 'vitest'

import { createGranaClient } from '../src/client'
import { userIdOfToken } from '../src/token'

const URL = 'https://db.example/rest/v1'

/** A pass with the given payload. The signature is irrelevant: nothing here checks it. */
function pass(payload: Record<string, unknown>): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'EdDSA', typ: 'JWT' })}.${encode(payload)}.signature`
}

describe('userIdOfToken', () => {
  it('reads the sub of the pass', () => {
    expect(userIdOfToken(pass({ sub: 'a1b2', role: 'authenticated' }))).toBe('a1b2')
  })

  it('reads a payload that carries UTF-8 beside the sub', () => {
    expect(userIdOfToken(pass({ sub: 'a1b2', name: 'Begoña Muñoz' }))).toBe('a1b2')
  })

  it('is nobody without a pass, with a malformed one, or without a sub', () => {
    expect(userIdOfToken(null)).toBeNull()
    expect(userIdOfToken('')).toBeNull()
    expect(userIdOfToken('not-a-jwt')).toBeNull()
    expect(userIdOfToken('a.%%%.c')).toBeNull()
    expect(userIdOfToken(pass({ role: 'authenticated' }))).toBeNull()
    expect(userIdOfToken(pass({ sub: 42 }))).toBeNull()
  })
})

describe('createGranaClient', () => {
  function recording(token: string | null) {
    const requests: { url: string; authorization: string | null; apikey: string | null }[] = []
    const client = createGranaClient({
      url: URL,
      getToken: async () => token,
      headers: { apikey: 'public-key' },
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        const headers = new Headers(init?.headers)
        requests.push({
          url: String(input),
          authorization: headers.get('Authorization'),
          apikey: headers.get('apikey'),
        })
        if (String(input).endsWith('/rpc/current_user_id')) {
          return new Response('"a1b2"', { status: 200 })
        }
        return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })
      }) as typeof fetch,
    })
    return { client, requests }
  }

  it('carries the pass and the extra headers on every request', async () => {
    const { client, requests } = recording(pass({ sub: 'a1b2' }))
    const { error } = await client.from('currencies').select('code')
    expect(error).toBeNull()
    const read = requests.find((r) => r.url.includes('/currencies'))
    expect(read?.authorization).toBe(`Bearer ${pass({ sub: 'a1b2' })}`)
    expect(read?.apikey).toBe('public-key')
  })

  it('getUserId returns the sub of the pass, without a request', async () => {
    const { client, requests } = recording(pass({ sub: 'a1b2' }))
    expect(await client.getUserId()).toBe('a1b2')
    expect(requests).toHaveLength(0)
  })

  it('getUserId returns null when nobody is signed in', async () => {
    const { client } = recording(null)
    expect(await client.getUserId()).toBeNull()
  })
})
