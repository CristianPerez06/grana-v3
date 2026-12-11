import { describe, expect, it } from 'vitest'

import en from '../../i18n-messages/src/en.json'
import es from '../../i18n-messages/src/es.json'
import { authErrorKey, GENERIC_AUTH_ERROR_KEY } from '../src/auth-errors'

describe('authErrorKey', () => {
  // The rejections spec `auth` requires the mapping to tell apart.
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'auth.errors.invalid_credentials'],
    ['USER_ALREADY_EXISTS', 'auth.errors.user_already_exists'],
    ['EMAIL_NOT_VERIFIED', 'auth.errors.email_not_confirmed'],
    ['INVALID_OTP', 'auth.errors.invalid_otp'],
    ['OTP_EXPIRED', 'auth.errors.otp_expired'],
    ['TOO_MANY_REQUESTS', 'auth.errors.over_email_send_rate_limit'],
  ])('maps %s to %s', (code, key) => {
    expect(authErrorKey({ code })).toBe(key)
  })

  it('maps a bare 429 to the rate-limit message', () => {
    expect(authErrorKey({ status: 429 })).toBe('auth.errors.over_email_send_rate_limit')
  })

  it('falls back to the generic key for an unknown code, no code, or no error', () => {
    expect(authErrorKey({ code: 'SOMETHING_NEW', status: 400 })).toBe(GENERIC_AUTH_ERROR_KEY)
    expect(authErrorKey({})).toBe(GENERIC_AUTH_ERROR_KEY)
    expect(authErrorKey(null)).toBe(GENERIC_AUTH_ERROR_KEY)
  })

  it('never answers with a key the catalogs lack', () => {
    const codes = [
      'INVALID_EMAIL_OR_PASSWORD', 'INVALID_PASSWORD', 'USER_ALREADY_EXISTS',
      'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'PASSWORD_TOO_SHORT', 'PASSWORD_TOO_LONG',
      'EMAIL_NOT_VERIFIED', 'INVALID_OTP', 'OTP_EXPIRED', 'TOO_MANY_ATTEMPTS',
      'TOO_MANY_REQUESTS', 'UNKNOWN',
    ]
    for (const catalog of [es, en]) {
      const errors = (catalog as { auth: { errors: Record<string, string> } }).auth.errors
      for (const code of codes) {
        const leaf = authErrorKey({ code }).replace('auth.errors.', '')
        expect(errors[leaf], `${code} → ${leaf}`).toBeTypeOf('string')
      }
    }
  })
})
