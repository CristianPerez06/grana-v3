import { describe, expect, it, vi } from 'vitest'

import { createBackend, type KeyValueStore } from '../backend-core'

/**
 * The phone's cookie jar and pass (spec `auth`): the session cookie is kept in
 * secure storage and forgotten on sign-out, and a pass is never carried from
 * one account to the next. The sign-in service and the Data API are a fake
 * `fetch`; the storage is a map.
 */

const AUTH = 'https://auth.example/neondb/auth'
const DATA = 'https://data.example/neondb/rest/v1'
const COOKIE = '__Secure-neon-auth.session_token'

function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return {
    map,
    getItemAsync: async (key) => map.get(key) ?? null,
    setItemAsync: async (key, value) => void map.set(key, value),
    deleteItemAsync: async (key) => void map.delete(key),
  }
}

const pass = (sub: string) =>
  `h.${btoa(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 900 })).replace(/=+$/, '')}.s`

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json', ...headers },
  })

function fakeService() {
  let signedIn: string | null = null
  const dataAuthorizations: (string | null)[] = []
  const serviceRequests: { path: string; cookie: string | null; origin: string | null }[] = []
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    const headers = new Headers(init?.headers)
    if (url.href.startsWith(DATA)) {
      dataAuthorizations.push(headers.get('authorization'))
      return json([])
    }
    const path = url.pathname.replace('/neondb/auth', '')
    serviceRequests.push({ path, cookie: headers.get('cookie'), origin: headers.get('origin') })
    if (path === '/sign-in/email') {
      const { email } = JSON.parse(String(init?.body)) as { email: string }
      signedIn = email
      return json(
        { user: { id: `id-${email}`, email } },
        { 'set-cookie': `${COOKIE}=tok-${email}; Path=/; HttpOnly; Secure` },
      )
    }
    if (path === '/sign-out') {
      signedIn = null
      return json({ success: true }, { 'set-cookie': `${COOKIE}=; Max-Age=0; Path=/` })
    }
    if (path === '/token') return json({ token: pass(`id-${signedIn}`) })
    return json(null)
  })
  return { fetch, dataAuthorizations, serviceRequests }
}

function setup() {
  const store = memoryStore()
  const service = fakeService()
  const backend = createBackend({
    config: { authUrl: AUTH, dataApiUrl: DATA, origin: 'https://grana.example' },
    store,
    fetch: service.fetch as unknown as typeof fetch,
  })
  return { store, service, backend }
}

const signIn = (backend: ReturnType<typeof setup>['backend'], email: string) =>
  backend.authClient.signIn.email({ email, password: 'secret123' })

describe('the phone backend', () => {
  it('keeps the session cookie in secure storage and sends it back with the web origin', async () => {
    const { store, service, backend } = setup()
    await signIn(backend, 'a@b.c')

    expect(store.map.get('grana.auth.cookies')).toContain('tok-a@b.c')
    await backend.db.from('profiles').select('id')
    const tokenRequest = service.serviceRequests.find(({ path }) => path === '/token')
    expect(tokenRequest?.cookie).toBe(`${COOKIE}=tok-a@b.c`)
    expect(tokenRequest?.origin).toBe('https://grana.example')
  })

  it('remembers who signed in, across a launch', async () => {
    const { store, backend } = setup()
    await signIn(backend, 'a@b.c')
    expect(JSON.parse(store.map.get('grana.auth.account') ?? 'null')).toEqual({
      id: 'id-a@b.c',
      email: 'a@b.c',
    })
  })

  it('forgets the cookie and the account on sign-out', async () => {
    const { store, backend } = setup()
    await signIn(backend, 'a@b.c')
    await backend.authClient.signOut()
    expect(store.map.has('grana.auth.cookies')).toBe(false)
    expect(store.map.has('grana.auth.account')).toBe(false)
  })

  it('never carries a pass from one account to the next', async () => {
    const { service, backend } = setup()
    await signIn(backend, 'a@b.c')
    await backend.db.from('profiles').select('id')
    await backend.authClient.signOut()

    // Signed out: no pass at all, so the Data API is not even asked.
    const asked = service.dataAuthorizations.length
    const { error } = await backend.db.from('profiles').select('id')
    expect(error?.message).toMatch(/Authentication required/)
    expect(service.dataAuthorizations).toHaveLength(asked)

    await signIn(backend, 'x@y.z')
    await backend.db.from('profiles').select('id')

    const [first, last] = [service.dataAuthorizations[0], service.dataAuthorizations.at(-1)]
    expect(first).toBe(`Bearer ${pass('id-a@b.c')}`)
    expect(last).toBe(`Bearer ${pass('id-x@y.z')}`)
  })

  it('announces who is signed in, and only on a change', async () => {
    const { backend } = setup()
    const heard: (string | null)[] = []
    backend.onAccountChange((next) => heard.push(next?.email ?? null))
    await signIn(backend, 'a@b.c')
    await signIn(backend, 'a@b.c')
    await backend.endSessionHere()
    expect(heard).toEqual(['a@b.c', null])
  })

  it('asks for one pass when five reads start at once', async () => {
    const { service, backend } = setup()
    await signIn(backend, 'a@b.c')
    await Promise.all(Array.from({ length: 5 }, () => backend.db.from('profiles').select('id')))
    expect(service.serviceRequests.filter(({ path }) => path === '/token')).toHaveLength(1)
  })
})
