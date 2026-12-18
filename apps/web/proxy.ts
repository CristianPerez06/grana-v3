import { retryingUnreadPass, userIdOfToken } from '@grana/backend'
import { type NextRequest, NextResponse } from 'next/server'

import { neonAuth } from '@/lib/backend/auth'
import { dataApiUrl, serverConfig } from '@/lib/backend/config'
import { defaultLocale, isLocale, localeCookieName } from '@/lib/i18n/config'

const ONE_YEAR = 60 * 60 * 24 * 365

/**
 * Runs before every matched request, in three steps.
 *
 * 1. Neon's integration renews the session cookie here, where a response can
 *    still set cookies — server components cannot, so without this a session
 *    would end at an arbitrary moment instead of lasting seven days from its
 *    last use. It also sends a request without a session to the login before
 *    any page renders. Public: the auth screens, the web manifest, and
 *    `/api/auth` (always public: it is where the browser asks for its pass).
 * 2. A signed-in person who has not finished onboarding is sent to the wizard
 *    from the app's routes (spec `auth`).
 * 3. The locale cookie is bootstrapped so the first render is deterministic.
 */
const PUBLIC_ROUTES = [
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/manifest.webmanifest',
]

/** Routes the onboarding redirect applies to. Never `/onboarding/*` itself. */
const ONBOARDING_GATED = ['/dashboard', '/account', '/accounts', '/cards']

export async function proxy(request: NextRequest) {
  const response = await neonAuth().middleware({
    loginUrl: '/login',
    publicRoutes: PUBLIC_ROUTES,
  })(request)
  if (response.headers.get('location')) return response

  const { pathname } = request.nextUrl
  if (ONBOARDING_GATED.some((prefix) => pathname.startsWith(prefix))) {
    if (await onboardingPending(request)) {
      const url = request.nextUrl.clone()
      url.pathname = '/onboarding/welcome'
      return NextResponse.redirect(url)
    }
  }

  const locale = request.cookies.get(localeCookieName)?.value
  if (!isLocale(locale)) {
    response.cookies.set(localeCookieName, defaultLocale, {
      maxAge: ONE_YEAR,
      sameSite: 'lax',
      path: '/',
    })
  }
  return response
}

/**
 * Whether this request's person has a profile with onboarding unfinished.
 *
 * Plain `fetch` rather than the shared clients: a proxy runs on every request,
 * and this is one pass and one row. Anything that fails answers `false` — the
 * page renders, and its own guard and reads decide what happens; a proxy that
 * blocked on a hiccup would lock everyone out of the app.
 */
async function onboardingPending(request: NextRequest): Promise<boolean> {
  try {
    // Only the sign-in service's own cookies, like the server bridge: the
    // browser's whole header (other apps on localhost, analytics) is refused.
    const cookie = request.cookies
      .getAll()
      .filter(({ name }) => name.startsWith('__Secure-neon-auth'))
      .map(({ name, value }) => `${name}=${value}`)
      .join('; ')
    if (!cookie) return false
    const tokenResponse = await fetch(`${serverConfig().authUrl}/token`, {
      headers: { cookie, origin: request.nextUrl.origin },
    })
    if (!tokenResponse.ok) return false
    const { token } = (await tokenResponse.json()) as { token?: string }
    const userId = userIdOfToken(token ?? null)
    if (!token || !userId) return false

    // Resent while the database has not read the pass (PT503), like every
    // other Data API request: otherwise the read fails and the wizard is skipped.
    const profileResponse = await retryingUnreadPass(fetch)(
      `${dataApiUrl()}/profiles?select=onboarding_completed_at&id=eq.${userId}`,
      { headers: { authorization: `Bearer ${token}`, accept: 'application/json' } },
    )
    if (!profileResponse.ok) return false
    const rows = (await profileResponse.json()) as { onboarding_completed_at: string | null }[]
    return rows.length > 0 && rows[0].onboarding_completed_at === null
  } catch {
    return false
  }
}

// `api/webhooks` stays out: those calls come from services, not browsers, carry
// their own signature, and must never be redirected to the login (Neon Auth
// does not follow redirects, so its `send.otp` call would fail).
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/webhooks/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
