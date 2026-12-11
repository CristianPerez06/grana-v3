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
 */
export async function landingFor(): Promise<Landing> {
  const account = await storedAccount()
  if (!account) return '/(auth)/login'
  const { data: profile } = await db
    .from('profiles')
    .select('onboarding_completed_at')
    .eq('id', account.id)
    .maybeSingle()
  return profile?.onboarding_completed_at ? '/(app)/dashboard' : '/(onboarding)/welcome'
}
