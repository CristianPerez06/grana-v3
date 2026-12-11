/**
 * The backend's configuration: the one place the web app reads it.
 *
 * `dataApiUrl` is publishable — it carries no credential; every request to it
 * needs a pass issued to a signed-in person, and row-level security decides
 * what that pass may read. Next inlines only `NEXT_PUBLIC_*` names it can see
 * as literal property accesses, so each one is read as such.
 *
 * `serverConfig()` holds the secret that signs the session cookies: anybody
 * holding it could forge a session for any account, so it MUST NOT carry a
 * `NEXT_PUBLIC_` prefix. It is a function so that a client component importing
 * this module never evaluates it.
 */

function required(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === '') {
    throw new Error(
      `Missing required configuration: ${name}\n` +
        'Copy apps/web/.env.example to apps/web/.env.local and fill it in.',
    )
  }
  return value
}

/** The branch's Data API address, ending in `/rest/v1`. */
export const dataApiUrl = (): string =>
  required('NEXT_PUBLIC_NEON_DATA_API_URL', process.env.NEXT_PUBLIC_NEON_DATA_API_URL)

export function serverConfig() {
  return {
    /** The branch's sign-in address, ending in `/auth`. */
    authUrl: required('NEON_AUTH_URL', process.env.NEON_AUTH_URL),
    /** Signs the session cookies. At least 32 characters. */
    cookieSecret: required('NEON_AUTH_COOKIE_SECRET', process.env.NEON_AUTH_COOKIE_SECRET),
  }
}
