import 'server-only'

import type { VerifiedReset } from '@grana/backend'
import { cookies } from 'next/headers'

/**
 * The reset in progress: the address and the code the person verified on the
 * code screen, held until they choose a new password on the next one.
 *
 * In a cookie, never in the URL (spec `auth`): `httpOnly`, so the page's own
 * code cannot read it; scoped to `/reset-password`, the only screen that needs
 * it; and short-lived — the code itself expires five minutes after it was sent,
 * so ten minutes is plenty and a forgotten one does not linger.
 */
const NAME = 'grana-reset'
const PATH = '/reset-password'
const TEN_MINUTES = 60 * 10

export async function holdReset(reset: VerifiedReset): Promise<void> {
  const store = await cookies()
  store.set(NAME, JSON.stringify(reset), {
    path: PATH,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: TEN_MINUTES,
  })
}

export async function heldReset(): Promise<VerifiedReset | null> {
  const raw = (await cookies()).get(NAME)?.value
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<VerifiedReset>
    return typeof parsed.email === 'string' && typeof parsed.code === 'string'
      ? { email: parsed.email, code: parsed.code }
      : null
  } catch {
    return null
  }
}

export async function dropReset(): Promise<void> {
  ;(await cookies()).delete({ name: NAME, path: PATH })
}
