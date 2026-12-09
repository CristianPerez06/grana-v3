import 'server-only'

import { createNeonAuth } from '@neon/neon-js/auth/next/server'

import { serverConfig } from './config'

/**
 * Neon's Next.js integration, for the two jobs it does on this site's own
 * address: the `/api/auth/*` route the browser asks for its Data API pass, and
 * the proxy that renews the session cookie and sends a signed-out request to
 * the login. The browser never talks to the sign-in service directly, which
 * would need third-party cookies that Safari refuses.
 *
 * Account operations and the pages' own session reads do not come through
 * here; `lib/backend/server.ts` says why.
 *
 * One instance per server process, made on first use rather than at import so
 * that a build which never renders a page does not need the secret.
 *
 * `sessionDataTtl: 1`: the integration caches what it knows about the session
 * in a signed cookie, five minutes by default, and the proxy would let a
 * session ended from another device through for that long. One second is the
 * shortest it accepts.
 */
let instance: ReturnType<typeof createNeonAuth> | undefined

export function neonAuth() {
  if (!instance) {
    const { authUrl, cookieSecret } = serverConfig()
    instance = createNeonAuth({
      baseUrl: authUrl,
      cookies: { secret: cookieSecret, sessionDataTtl: 1 },
    })
  }
  return instance
}
