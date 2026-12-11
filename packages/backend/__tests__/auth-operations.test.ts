import { describe, expect, it, vi } from 'vitest'

import {
  type AuthClient,
  type AuthResult,
  changePassword,
  confirmSession,
  requestPasswordReset,
  resendSignupCode,
  setNewPassword,
  signIn,
  signUp,
  verifyResetCode,
  verifySignupCode,
} from '../src/auth-operations'
import type { GranaDbClient } from '../src/client'

const ok: AuthResult = { data: {}, error: null }
const no = (code: string, status = 400): AuthResult => ({ data: null, error: { code, status } })

/** A sign-in service double: every call answers `ok` unless overridden. */
function fakeAuth(overrides: Partial<Record<string, AuthResult>> = {}) {
  const answer = (name: string) => vi.fn(async () => overrides[name] ?? ok)
  const auth = {
    signIn: { email: answer('signIn') },
    signUp: { email: answer('signUp') },
    signOut: answer('signOut'),
    getSession: vi.fn(async () => overrides.getSession ?? { data: { user: { id: 'u1', email: 'a@b.c' } }, error: null }),
    changePassword: answer('changePassword'),
    emailOtp: {
      sendVerificationOtp: answer('sendVerificationOtp'),
      verifyEmail: answer('verifyEmail'),
      checkVerificationOtp: answer('checkVerificationOtp'),
      resetPassword: answer('resetPassword'),
    },
  }
  return auth as typeof auth & AuthClient
}

function fakeDb(rpc: () => Promise<{ error: unknown }>) {
  return { rpc: vi.fn(rpc) } as unknown as GranaDbClient & { rpc: ReturnType<typeof vi.fn> }
}

const credentials = { email: 'a@b.c', password: 'secret123' }

describe('signIn', () => {
  it('signs in and runs the bootstrap', async () => {
    const auth = fakeAuth()
    const db = fakeDb(async () => ({ error: null }))
    expect(await signIn({ auth, db }, credentials)).toEqual({ ok: true })
    expect(db.rpc).toHaveBeenCalledWith('ensure_user_bootstrap')
  })

  it('maps a wrong password and does not bootstrap', async () => {
    const auth = fakeAuth({ signIn: no('INVALID_EMAIL_OR_PASSWORD', 401) })
    const db = fakeDb(async () => ({ error: null }))
    expect(await signIn({ auth, db }, credentials)).toEqual({
      ok: false,
      errorKey: 'auth.errors.invalid_credentials',
      code: 'INVALID_EMAIL_OR_PASSWORD',
    })
    expect(db.rpc).not.toHaveBeenCalled()
  })

  it('keeps the unconfirmed-address code, so the form can offer a new code', async () => {
    const auth = fakeAuth({ signIn: no('EMAIL_NOT_VERIFIED', 403) })
    const outcome = await signIn({ auth, db: fakeDb(async () => ({ error: null })) }, credentials)
    expect(outcome).toMatchObject({ ok: false, code: 'EMAIL_NOT_VERIFIED' })
  })

  it('signs out again and answers generic when the bootstrap fails', async () => {
    const auth = fakeAuth()
    const db = fakeDb(async () => ({ error: { message: 'down' } }))
    expect(await signIn({ auth, db }, credentials)).toEqual({
      ok: false,
      errorKey: 'auth.errors.generic',
      code: null,
    })
    expect(auth.signOut).toHaveBeenCalledOnce()
  })

  it('treats a bootstrap that throws like one that failed', async () => {
    const auth = fakeAuth()
    const db = fakeDb(async () => {
      throw new TypeError('Network request failed')
    })
    expect(await signIn({ auth, db }, credentials)).toMatchObject({ ok: false })
    expect(auth.signOut).toHaveBeenCalledOnce()
  })
})

describe('signUp', () => {
  it('sends the full name as the account name', async () => {
    const auth = fakeAuth()
    await signUp(auth, { fullName: 'Ana Pérez', ...credentials })
    expect(auth.signUp.email).toHaveBeenCalledWith({ name: 'Ana Pérez', ...credentials })
  })

  it('maps a refusal', async () => {
    const auth = fakeAuth({ signUp: no('PASSWORD_TOO_SHORT') })
    expect(await signUp(auth, { fullName: 'Ana', ...credentials })).toMatchObject({
      ok: false,
      errorKey: 'auth.errors.weak_password',
    })
  })
})

describe('verifySignupCode', () => {
  it('confirms and closes the session the service opened', async () => {
    const auth = fakeAuth()
    expect(await verifySignupCode(auth, { email: 'a@b.c', code: '123456' })).toEqual({ ok: true })
    expect(auth.emailOtp.verifyEmail).toHaveBeenCalledWith({ email: 'a@b.c', otp: '123456' })
    expect(auth.signOut).toHaveBeenCalledOnce()
  })

  it.each([
    ['INVALID_OTP', 'auth.errors.invalid_otp'],
    ['OTP_EXPIRED', 'auth.errors.otp_expired'],
  ])('maps %s and opens nothing', async (code, key) => {
    const auth = fakeAuth({ verifyEmail: no(code) })
    expect(await verifySignupCode(auth, { email: 'a@b.c', code: '123456' })).toMatchObject({
      ok: false,
      errorKey: key,
    })
    expect(auth.signOut).not.toHaveBeenCalled()
  })
})

describe('codes', () => {
  it('asks for a confirmation code and a reset code of the right kind', async () => {
    const auth = fakeAuth()
    await resendSignupCode(auth, { email: 'a@b.c' })
    await requestPasswordReset(auth, { email: 'a@b.c' })
    expect(auth.emailOtp.sendVerificationOtp.mock.calls).toEqual([
      [{ email: 'a@b.c', type: 'email-verification' }],
      [{ email: 'a@b.c', type: 'forget-password' }],
    ])
  })

  it('maps a rate limit on a resend', async () => {
    const auth = fakeAuth({ sendVerificationOtp: { data: null, error: { status: 429 } } })
    expect(await resendSignupCode(auth, { email: 'a@b.c' })).toMatchObject({
      ok: false,
      errorKey: 'auth.errors.over_email_send_rate_limit',
    })
  })

  it('checks a reset code without spending it, then spends it with the new password', async () => {
    const auth = fakeAuth()
    await verifyResetCode(auth, { email: 'a@b.c', code: '654321' })
    await setNewPassword(auth, { email: 'a@b.c', code: '654321' }, { password: 'nueva1234' })
    expect(auth.emailOtp.checkVerificationOtp).toHaveBeenCalledWith({
      email: 'a@b.c',
      otp: '654321',
      type: 'forget-password',
    })
    expect(auth.emailOtp.resetPassword).toHaveBeenCalledWith({
      email: 'a@b.c',
      otp: '654321',
      password: 'nueva1234',
    })
  })
})

describe('changePassword', () => {
  it('changes it in one request that ends the other sessions', async () => {
    const auth = fakeAuth()
    expect(await changePassword(auth, { currentPassword: 'old12345', password: 'new12345' })).toEqual({ ok: true })
    expect(auth.changePassword).toHaveBeenCalledWith({
      currentPassword: 'old12345',
      newPassword: 'new12345',
      revokeOtherSessions: true,
    })
    expect(auth.signIn.email).not.toHaveBeenCalled()
  })

  it('tells a wrong current password apart', async () => {
    const auth = fakeAuth({ changePassword: no('INVALID_PASSWORD') })
    expect(await changePassword(auth, { currentPassword: 'x', password: 'new12345' })).toEqual({
      ok: false,
      currentIncorrect: true,
    })
  })

  it('maps any other refusal', async () => {
    const auth = fakeAuth({ changePassword: { data: null, error: { status: 429 } } })
    expect(await changePassword(auth, { currentPassword: 'x', password: 'new12345' })).toMatchObject({
      ok: false,
      errorKey: 'auth.errors.over_email_send_rate_limit',
    })
  })
})

describe('confirmSession', () => {
  it('is present, gone or unknown', async () => {
    expect(await confirmSession(fakeAuth())).toBe('present')
    expect(await confirmSession(fakeAuth({ getSession: { data: null, error: null } }))).toBe('gone')
    expect(await confirmSession(fakeAuth({ getSession: no('X', 500) }))).toBe('unknown')
    const throwing = fakeAuth()
    throwing.getSession.mockRejectedValueOnce(new TypeError('offline'))
    expect(await confirmSession(throwing)).toBe('unknown')
  })
})
