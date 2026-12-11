import { NextRequest, NextResponse } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The proxy's own decisions, with Neon's integration stood in for: it answers
 * "allow" or "to the login" by whether the request carries a session cookie
 * and the route is public — the integration's own contract.
 */
const PUBLIC = ['/login', '/api/auth']
let lastPublicRoutes: string[] = []

vi.mock('@/lib/backend/auth', () => ({
  neonAuth: () => ({
    middleware:
      ({ publicRoutes }: { publicRoutes: string[] }) =>
      async (request: NextRequest) => {
        lastPublicRoutes = publicRoutes
        const path = request.nextUrl.pathname
        const isPublic = [...PUBLIC, ...publicRoutes].some(
          (route) => path === route || path.startsWith(`${route}/`),
        )
        if (isPublic || request.cookies.has('__Secure-neon-auth.session_token')) {
          return NextResponse.next()
        }
        return NextResponse.redirect(new URL('/login', request.url))
      },
  }),
}))

const { proxy } = await import('@/proxy')

const SESSION = '__Secure-neon-auth.session_token=abc'
const token = `h.${btoa(JSON.stringify({ sub: 'u1' }))}.s`

function request(path: string, { session = false, locale }: { session?: boolean; locale?: string } = {}) {
  const cookies = [session ? SESSION : null, locale ? `NEXT_LOCALE=${locale}` : null].filter(Boolean)
  return new NextRequest(new URL(path, 'https://grana.example'), {
    headers: cookies.length ? { cookie: cookies.join('; ') } : {},
  })
}

function serveProfile(onboardingCompletedAt: string | null) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/token')) return new Response(JSON.stringify({ token }))
      return new Response(JSON.stringify([{ onboarding_completed_at: onboardingCompletedAt }]))
    }),
  )
}

const target = (response: Response) => {
  const location = response.headers.get('location')
  return location ? new URL(location).pathname : null
}

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('NEON_AUTH_URL', 'https://auth.example/auth')
    vi.stubEnv('NEON_AUTH_COOKIE_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_NEON_DATA_API_URL', 'https://data.example/rest/v1')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends a request without a session to the login', async () => {
    serveProfile(null)
    expect(target(await proxy(request('/dashboard')))).toBe('/login')
    expect(target(await proxy(request('/onboarding/initial-balance')))).toBe('/login')
  })

  it('keeps the auth screens public', () => {
    expect(lastPublicRoutes).toEqual(
      expect.arrayContaining(['/signup', '/forgot-password', '/reset-password']),
    )
  })

  it('sends a signed-in person with onboarding pending to the wizard', async () => {
    serveProfile(null)
    expect(target(await proxy(request('/dashboard', { session: true })))).toBe('/onboarding/welcome')
  })

  it('lets a finished onboarding through', async () => {
    serveProfile('2026-01-01T00:00:00Z')
    expect(target(await proxy(request('/dashboard', { session: true })))).toBeNull()
  })

  it('never redirects the onboarding routes, the login or the pass request to the wizard', async () => {
    serveProfile(null)
    for (const path of ['/onboarding/done', '/login', '/api/auth/token']) {
      expect(target(await proxy(request(path, { session: true })))).toBeNull()
    }
  })

  it('lets the page decide when the profile cannot be read', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    expect(target(await proxy(request('/dashboard', { session: true })))).toBeNull()
  })

  it('bootstraps the locale cookie, and resets an unsupported one', async () => {
    serveProfile('2026-01-01T00:00:00Z')
    expect((await proxy(request('/login'))).cookies.get('NEXT_LOCALE')?.value).toBeDefined()
    expect((await proxy(request('/login', { locale: 'xx' }))).cookies.get('NEXT_LOCALE')?.value).not.toBe('xx')
    expect((await proxy(request('/login', { locale: 'es' }))).cookies.get('NEXT_LOCALE')).toBeUndefined()
  })
})
