import { redirect } from 'next/navigation'

import { currentSession } from '@/lib/backend/server'

/**
 * Session checks for server components.
 *
 * Both ask the sign-in service whether this request's session still stands
 * (`currentSession` in `lib/backend/server.ts`), so a session ended from another
 * device is refused on the next page rather than minutes later. The cost is a
 * round-trip per protected render.
 */

export const currentUserId = async (): Promise<string | null> =>
  (await currentSession())?.user?.id ?? null

export const redirectIfAuthenticated = async (target = '/dashboard') => {
  if (await currentUserId()) redirect(target)
}

/** The same gate, for a layout that also shows which account this is. */
export const requireUser = async (): Promise<{ id: string; email: string | null }> => {
  const user = (await currentSession())?.user
  if (!user) redirect('/login')
  return { id: user.id, email: user.email ?? null }
}

/** Auth gate for authenticated layouts: redirects to login when there is no
 *  valid session, returns the user id otherwise. */
export const requireUserId = async (): Promise<string> => {
  const userId = await currentUserId()
  if (!userId) redirect('/login')
  return userId
}
