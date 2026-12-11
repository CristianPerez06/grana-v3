import 'server-only'

import { type AuthClient, createGranaClient, type GranaDbClient } from '@grana/backend'
import { createAuthClient } from 'better-auth/client'
import { emailOTPClient } from 'better-auth/client/plugins'
import { cookies, headers as requestHeaders } from 'next/headers'

import { dataApiUrl, serverConfig } from './config'
import { createServerPassCache } from './server-pass'

/** One per server process; see `server-pass.ts`. */
const passes = createServerPassCache()

/**
 * The Data API, for server components, route handlers and server actions.
 *
 * The pass is asked of the sign-in service with this request's cookies, and
 * kept for that SESSION until shortly before it expires. Asking on every query
 * — what this did first — made the service rate-limit whole sections (#242).
 * The pass is tied to the session cookie it was asked with, read at each
 * query, so a request whose action changed the session never carries a pass
 * minted for whoever was signed in before.
 *
 * Async for the callers' sake: they were written against a constructor that
 * had to await the cookie store, and `await createClient()` reads the same.
 */
export async function createClient(): Promise<GranaDbClient> {
  return createGranaClient({
    url: dataApiUrl(),
    getToken: async () => {
      const sessionCookie = (await cookies()).get(SESSION_COOKIE)?.value
      return passes.get(sessionCookie, async () => {
        const { data } = await bridged({ writes: false }).$fetch<{ token: string }>('/token', {
          method: 'GET',
        })
        return data?.token ?? null
      })
    },
  })
}

/**
 * Who is signed in, for a page as it draws or an action as it runs.
 *
 * Read through the bridge rather than Neon's own session read, for two
 * reasons. A page drawn straight after a form action — settings, after the
 * password changes — must see the cookies that action just set, which the
 * bridge reads and Neon's read (from the request's original headers) does not.
 * And Neon's read then tries to clear an ended session's cookies, which Next
 * forbids while a page draws. Reading here never writes; the proxy renews the
 * session on the next request.
 */
export async function currentSession() {
  const { data } = await bridged({ writes: false }).getSession()
  return data
}

/** Every cookie the sign-in service sets starts with this. */
const AUTH_COOKIE_PREFIX = '__Secure-neon-auth'
/** The session itself; the rest of the prefix's cookies are caches of it. */
const SESSION_COOKIE = `${AUTH_COOKIE_PREFIX}.session_token`

/**
 * The account operations' half, as a plain Better Auth client — the same make
 * the phone holds — rather than the Next.js integration's server methods.
 *
 * Those methods rewrite the service's refusals on the way out, and the rewrite
 * is lossy: an address already in use and a wrong code both arrive as a
 * generic failure (learned in Pinpoint). This client hands back the service's
 * own codes, the ones `@grana/backend` maps, so web and native read the same.
 *
 * The price is the cookie bridge below, which the integration would otherwise
 * do: send this request's session cookies, and copy whatever the service sets
 * onto this site's own address, where the proxy and `/api/auth` read them.
 *
 * `fresh` sends no cookies at all and keeps none: a client for one operation
 * whose session must not touch the visitor's (confirming a sign-up code, which
 * the service answers by signing the person in).
 */
function bridged({ writes, fresh = false }: { writes: boolean; fresh?: boolean }) {
  return createAuthClient({
    baseURL: serverConfig().authUrl,
    plugins: [emailOTPClient()],
    fetchOptions: {
      customFetchImpl: async (input, init) => {
        const store = await cookies()
        const headers = new Headers(init?.headers)
        if (!fresh) {
          const sent = store
            .getAll()
            .filter(({ name }) => name.startsWith(AUTH_COOKIE_PREFIX))
            .map(({ name, value }) => `${name}=${value}`)
            .join('; ')
          if (sent) headers.set('cookie', sent)
        }
        // The service accepts requests only from an address it trusts, and a
        // server-to-server call has none of its own: pass on the one the
        // browser sent with the form. The live site's is trusted on
        // `production`; `localhost` only on `development`.
        const origin = (await requestHeaders()).get('origin')
        if (origin) headers.set('origin', origin)

        const response = await fetch(input, { ...init, headers, credentials: 'omit' })
        if (writes && !fresh) {
          for (const line of response.headers.getSetCookie()) writeCookie(store, line)
        }
        return response
      },
    },
  })
}

type CookieStore = Awaited<ReturnType<typeof cookies>>

/** Copy one `set-cookie` line from the service onto this site. */
function writeCookie(store: CookieStore, line: string): void {
  const [pair = '', ...attributes] = line.split(';').map((part) => part.trim())
  const split = pair.indexOf('=')
  if (split <= 0) return
  const name = pair.slice(0, split)
  if (!name.startsWith(AUTH_COOKIE_PREFIX)) return
  const value = pair.slice(split + 1)

  let maxAge: number | undefined
  let expires: Date | undefined
  let httpOnly = false
  for (const attribute of attributes) {
    const [key = '', raw = ''] = attribute.split('=')
    switch (key.toLowerCase()) {
      case 'max-age':
        maxAge = Number(raw)
        break
      case 'expires':
        expires = new Date(raw)
        break
      case 'httponly':
        httpOnly = true
        break
    }
  }

  store.set(name, value, {
    path: '/',
    httpOnly,
    secure: true,
    sameSite: 'lax',
    ...(maxAge !== undefined ? { maxAge } : {}),
    ...(expires !== undefined && maxAge === undefined ? { expires } : {}),
  })
}

/** Both halves, for the shared account operations in `@grana/backend`. */
export async function serverClients(): Promise<{ auth: AuthClient; db: GranaDbClient }> {
  const auth: AuthClient = bridged({ writes: true })
  return { auth, db: await createClient() }
}

/**
 * A sign-in client with no cookies in or out, for confirming a sign-up code:
 * the service signs the person in when the code is right, and that session is
 * ended on the spot through this same client (spec `auth`: after confirming,
 * sign in yourself).
 */
export function throwawayAuthClient(): AuthClient {
  return bridged({ writes: false, fresh: true })
}
