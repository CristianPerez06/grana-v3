import { authErrorKey, type CodedAuthError } from './auth-errors'
import type { GranaDbClient } from './client'

/**
 * The account operations, shared by web and native.
 *
 * Each takes clients the app already built. That is the whole portability
 * trick: web passes a Better Auth client that bridges the browser's cookies
 * through a server action, native passes one that keeps the session in secure
 * storage, and nothing here knows which is which. Inputs arrive already
 * validated: each app runs the `@grana/validation` schema first, because each
 * shows field errors its own way.
 *
 * Every operation answers with an outcome and does not throw for a refusal. A
 * wrong password is an ordinary result of signing in, not an exception.
 */

/** What every sign-in service call resolves to. A refusal is `error`, not a throw. */
export interface AuthResult<T = unknown> {
  data: T | null
  error: (CodedAuthError & { message?: string | null }) | null
}

export interface SessionUser {
  id: string
  email: string
}

/**
 * What the operations need from the sign-in service, described structurally.
 *
 * Neon's sign-in runs Better Auth, and both apps hold a Better Auth client
 * (`createAuthClient` with the email-code plugin). Only the members used below
 * are declared, so a newer client with more on it still fits, and this package
 * does not depend on `better-auth`.
 */
export interface AuthClient {
  signIn: {
    email(input: { email: string; password: string }): Promise<AuthResult>
  }
  signUp: {
    email(input: { email: string; password: string; name: string }): Promise<AuthResult>
  }
  signOut(): Promise<AuthResult>
  getSession(): Promise<AuthResult<{ user: SessionUser } | null>>
  changePassword(input: {
    currentPassword: string
    newPassword: string
    revokeOtherSessions: boolean
  }): Promise<AuthResult>
  emailOtp: {
    sendVerificationOtp(input: {
      email: string
      type: 'email-verification' | 'forget-password'
    }): Promise<AuthResult>
    verifyEmail(input: { email: string; otp: string }): Promise<AuthResult>
    checkVerificationOtp(input: {
      email: string
      otp: string
      type: 'forget-password'
    }): Promise<AuthResult>
    resetPassword(input: { email: string; otp: string; password: string }): Promise<AuthResult>
  }
}

/**
 * What an operation produced. A refusal carries the catalog key to show and the
 * service's own code, for the few screens that branch on it (the login form's
 * «resend the confirmation code»).
 */
export type AuthOutcome = { ok: true } | { ok: false; errorKey: string; code: string | null }

const succeeded: AuthOutcome = { ok: true }

function refused(error: CodedAuthError | null | undefined): AuthOutcome {
  return { ok: false, errorKey: authErrorKey(error), code: error?.code ?? null }
}

/** The service's code for an address that has not confirmed its code yet. */
export const EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED'

/**
 * Sign in, then make sure the account has its profile and its Billetera.
 *
 * `ensure_user_bootstrap()` replaces the triggers the Supabase users table had:
 * Neon allows none on its own. It runs after EVERY sign-in, because it lives
 * here and no path through signing in skips it — not because each app
 * remembered. It is idempotent, so an account that already has both gets
 * nothing new.
 *
 * If it fails the session is closed again and the person sees the generic
 * error: entering an app with no profile would land on screens that cannot
 * draw. Trying again runs it again.
 */
export async function signIn(
  clients: { auth: AuthClient; db: GranaDbClient },
  input: { email: string; password: string },
): Promise<AuthOutcome> {
  const { error } = await clients.auth.signIn.email(input)
  if (error) return refused(error)

  const bootstrapped = await ensureBootstrap(clients.db)
  if (!bootstrapped) {
    await clients.auth.signOut()
    return refused(null)
  }
  return succeeded
}

/** Run the first-sign-in bootstrap. `false` when the database refused or could not be reached. */
export async function ensureBootstrap(db: GranaDbClient): Promise<boolean> {
  try {
    const { error } = await db.rpc('ensure_user_bootstrap')
    return !error
  } catch {
    return false
  }
}

/**
 * Create an account. It starts no session: the address has to be confirmed
 * with the code the service mails.
 *
 * An address that already has an account answers exactly like a new one — the
 * service makes up a user and sends nothing, so nobody can learn which
 * addresses use Grana (spec `auth`, decided 2026-12-09). The code screen says
 * so in a line of its own.
 */
export async function signUp(
  auth: AuthClient,
  input: { fullName: string; email: string; password: string },
): Promise<AuthOutcome> {
  const { error } = await auth.signUp.email({
    email: input.email,
    password: input.password,
    name: input.fullName,
  })
  return error ? refused(error) : succeeded
}

/**
 * Confirm an address with its code, and leave nobody signed in.
 *
 * The service signs the person in when the code is right; the spec wants them
 * to sign in themselves after confirming, so the session is closed on the
 * spot. Pass a client whose cookies are kept nowhere — the session is ended
 * through it, and nothing it held should outlive this call.
 */
export async function verifySignupCode(
  throwaway: AuthClient,
  input: { email: string; code: string },
): Promise<AuthOutcome> {
  const { error } = await throwaway.emailOtp.verifyEmail({ email: input.email, otp: input.code })
  if (error) return refused(error)
  await throwaway.signOut()
  return succeeded
}

/** Mail a new confirmation code. */
export async function resendSignupCode(
  auth: AuthClient,
  input: { email: string },
): Promise<AuthOutcome> {
  const { error } = await auth.emailOtp.sendVerificationOtp({
    email: input.email,
    type: 'email-verification',
  })
  return error ? refused(error) : succeeded
}

/**
 * Mail a reset code. Succeeds for any well-formed address, registered or not:
 * the service answers the same for both. An error that does come back — a rate
 * limit, a mail failure — is about the sending, never about the account.
 */
export async function requestPasswordReset(
  auth: AuthClient,
  input: { email: string },
): Promise<AuthOutcome> {
  const { error } = await auth.emailOtp.sendVerificationOtp({
    email: input.email,
    type: 'forget-password',
  })
  return error ? refused(error) : succeeded
}

/**
 * Check a reset code without spending it. A right code signs nobody in: it
 * opens the new-password screen, and `setNewPassword` checks it again and
 * spends it. The app holds the address and the code in between.
 */
export async function verifyResetCode(
  auth: AuthClient,
  input: { email: string; code: string },
): Promise<AuthOutcome> {
  const { error } = await auth.emailOtp.checkVerificationOtp({
    email: input.email,
    otp: input.code,
    type: 'forget-password',
  })
  return error ? refused(error) : succeeded
}

/** The address and code a reset was verified with, held by the app between two screens. */
export interface VerifiedReset {
  email: string
  code: string
}

/**
 * Save the new password with the code that opened the screen. The service ends
 * every session of the account when a password is reset (Neon's «revoke
 * sessions on password reset»). A code that ran out meanwhile comes back as
 * expired or wrong, and the screen asks to start again.
 */
export async function setNewPassword(
  auth: AuthClient,
  reset: VerifiedReset,
  input: { password: string },
): Promise<AuthOutcome> {
  const { error } = await auth.emailOtp.resetPassword({
    email: reset.email,
    otp: reset.code,
    password: input.password,
  })
  return error ? refused(error) : succeeded
}

/**
 * What changing the password produced: the current password being wrong is its
 * own case, because the form shows it on that field with copy of its own.
 */
export type ChangePasswordOutcome = AuthOutcome | { ok: false; currentIncorrect: true }

/**
 * Change the signed-in account's password in ONE request: the service checks
 * the current one, refuses if it is wrong, and ends every other session of the
 * account. This one stays. Nothing here opens a second session to test the
 * current password.
 */
export async function changePassword(
  auth: AuthClient,
  input: { currentPassword: string; password: string },
): Promise<ChangePasswordOutcome> {
  const { error } = await auth.changePassword({
    currentPassword: input.currentPassword,
    newPassword: input.password,
    revokeOtherSessions: true,
  })
  if (!error) return succeeded
  return error.code === 'INVALID_PASSWORD' ? { ok: false, currentIncorrect: true } : refused(error)
}

export async function signOut(auth: AuthClient): Promise<AuthOutcome> {
  const { error } = await auth.signOut()
  return error ? refused(error) : succeeded
}

/**
 * What asking the service about this session found.
 *
 * - `present`: it still stands.
 * - `gone`: the service answered, and there is no session — ended from another
 *   device, by a password change or a reset.
 * - `unknown`: the service could not be asked, or answered with an error. No
 *   connection is the common case, and it must not sign anybody out.
 */
export type SessionState = 'present' | 'gone' | 'unknown'

export async function confirmSession(auth: AuthClient): Promise<SessionState> {
  try {
    const { data, error } = await auth.getSession()
    if (error) return 'unknown'
    return data?.user ? 'present' : 'gone'
  } catch {
    return 'unknown'
  }
}
