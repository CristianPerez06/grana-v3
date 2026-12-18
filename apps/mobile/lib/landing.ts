import { db, storedAccount } from './backend'

export type Landing = '/(app)/dashboard' | '/(auth)/login' | '/(onboarding)/welcome'

/**
 * Where the app takes whoever it is opened by, or whoever just signed in (spec
 * `auth`, «El gate de mobile…»): the login without an account, the wizard while
 * onboarding is unfinished, the dashboard otherwise.
 *
 * The account comes from what the phone keeps beside its session, so this asks
 * no network to know *who*; only the profile is read. A reset in progress opens
 * no session, so there is no recovery case to send anywhere.
 *
 * Only a profile that was READ and says onboarding is unfinished sends to the
 * wizard. A read that failed (the database still refusing an unread pass after
 * the retries, no network, a session not ready yet) or came back without a row
 * says nothing about onboarding, so it lands on the dashboard, whose own reads
 * decide what happens — the same way the web proxy fails. Treating a failed read
 * as "unfinished" put people who had finished onboarding back in the wizard
 * (#297).
 */
export async function landingFor(): Promise<Landing> {
  const account = await storedAccount()
  if (!account) return '/(auth)/login'
  const { data: profile, error } = await db
    .from('profiles')
    .select('onboarding_completed_at')
    .eq('id', account.id)
    .maybeSingle()
  if (error || !profile) return '/(app)/dashboard'
  return profile.onboarding_completed_at === null ? '/(onboarding)/welcome' : '/(app)/dashboard'
}
