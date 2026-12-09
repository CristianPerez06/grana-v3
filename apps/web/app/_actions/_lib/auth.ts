import { currentUserId } from '@/lib/auth/guards'

/**
 * Resolve the current authenticated user's id, throwing `Unauthorized` when
 * there is no session. Shared by the server actions so the auth gate lives in
 * one place instead of being re-declared per action file.
 *
 * Asks the sign-in service, like the page guards: a session ended from another
 * device cannot run an action. Authorization itself is RLS's, on the pass.
 */
export async function getAuthenticatedUserId(): Promise<string> {
  const userId = await currentUserId()
  if (!userId) throw new Error('Unauthorized')
  return userId
}
