/**
 * Sign-in rejections, as keys of the message catalog (`auth.errors.*`).
 *
 * One mapping for web and native (spec `auth`, «Los errores del servicio de
 * autenticación se muestran localizados»). Two rules hold it together:
 *
 *   - It branches on the service's error CODE, never on its message. Message
 *     text is not a contract, and Neon's sign-in sends it in English whatever
 *     the reader's language.
 *   - What is shown comes from the catalog, never from the service. A raw
 *     message can leak whether an address is registered, and reads like an
 *     internal error even when the cause is ordinary.
 *
 * The catalog keys are the ones Grana used under Supabase; what changed in the
 * move to Neon is which code each one comes from. The codes are Better Auth's,
 * which Neon's sign-in runs: stable, uppercase identifiers.
 *
 * An unknown code maps to `auth.errors.generic`, on purpose: a rejection we
 * have not classified should say less, not more.
 */

export const GENERIC_AUTH_ERROR_KEY = 'auth.errors.generic'

const BY_CODE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'auth.errors.invalid_credentials',
  // What changing a password answers when the current one is wrong.
  INVALID_PASSWORD: 'auth.errors.invalid_credentials',
  USER_ALREADY_EXISTS: 'auth.errors.user_already_exists',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'auth.errors.user_already_exists',
  PASSWORD_TOO_SHORT: 'auth.errors.weak_password',
  PASSWORD_TOO_LONG: 'auth.errors.weak_password',
  EMAIL_NOT_VERIFIED: 'auth.errors.email_not_confirmed',
  INVALID_OTP: 'auth.errors.invalid_otp',
  OTP_EXPIRED: 'auth.errors.otp_expired',
  // A code tried too many times is spent: asking for a new one is the way out,
  // the same thing the expired message says.
  TOO_MANY_ATTEMPTS: 'auth.errors.otp_expired',
  TOO_MANY_REQUESTS: 'auth.errors.over_email_send_rate_limit',
}

/** A refusal for asking too often can come as a bare status, with no code. */
const RATE_LIMITED_STATUS = 429

export interface CodedAuthError {
  code?: string | null
  status?: number | null
}

/** The catalog key for a sign-in rejection. */
export function authErrorKey(error: CodedAuthError | null | undefined): string {
  const code = error?.code
  const byCode = code ? BY_CODE[code] : undefined
  if (byCode) return byCode
  if (error?.status === RATE_LIMITED_STATUS) return 'auth.errors.over_email_send_rate_limit'
  return GENERIC_AUTH_ERROR_KEY
}
