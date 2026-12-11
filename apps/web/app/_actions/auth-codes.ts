'use server'

import {
  changePassword,
  requestPasswordReset,
  resendSignupCode,
  setNewPassword,
  verifyResetCode,
  verifySignupCode,
} from '@grana/backend'
import {
  changePasswordSchema,
  type ChangePasswordInput,
  forgotSchema,
  otpCodeSchema,
  type OtpCodeInput,
  resetSchema,
  type ResetInput,
  validateActionInput,
} from '@grana/validation'
import { getTranslations } from 'next-intl/server'

import { serverClients, throwawayAuthClient } from '@/lib/backend/server'
import { dropReset, heldReset, holdReset } from '@/lib/backend/reset-cookie'

import type { ActionResult } from './types'

/**
 * The code and password screens' operations. They used to run in the browser
 * against Supabase; every account operation now goes through a server action
 * (spec `auth`), so the browser never talks to the sign-in service.
 */

type CodeKind = 'signup' | 'recovery'

const refusal = async (errorKey: string) => {
  const t = await getTranslations()
  return { ok: false as const, formError: t(errorKey) }
}

/**
 * Check a code. Signup: confirms the address through a client that keeps no
 * cookies, so the session the service opens is ended without touching the
 * visitor's. Recovery: checks the code without spending it and holds address
 * and code in the `httpOnly` reset cookie for `/reset-password`.
 */
export const verifyCodeAction = async (
  kind: CodeKind,
  email: string,
  input: unknown,
): Promise<ActionResult<OtpCodeInput>> => {
  const validation = await validateActionInput(otpCodeSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }
  const { code } = validation.data

  if (kind === 'signup') {
    const outcome = await verifySignupCode(throwawayAuthClient(), { email, code })
    return outcome.ok ? { ok: true } : refusal(outcome.errorKey)
  }

  const { auth } = await serverClients()
  const outcome = await verifyResetCode(auth, { email, code })
  if (!outcome.ok) return refusal(outcome.errorKey)
  await holdReset({ email, code })
  return { ok: true }
}

/** Mail a new code of the screen's kind. */
export const resendCodeAction = async (
  kind: CodeKind,
  input: unknown,
): Promise<ActionResult<{ email: string }>> => {
  const validation = await validateActionInput(forgotSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }

  const { auth } = await serverClients()
  const outcome =
    kind === 'signup'
      ? await resendSignupCode(auth, validation.data)
      : await requestPasswordReset(auth, validation.data)
  return outcome.ok ? { ok: true } : refusal(outcome.errorKey)
}

/**
 * Save the new password with the held reset, then forget it. With nothing
 * held — the cookie expired or the screen was opened directly — it answers
 * `errorCode: 'no_reset'`, and the screen shows the «invalid or expired» card.
 */
export const setNewPasswordAction = async (
  input: unknown,
): Promise<ActionResult<ResetInput>> => {
  const validation = await validateActionInput(resetSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }

  const reset = await heldReset()
  if (!reset) return { ok: false, errorCode: 'no_reset' }

  const { auth } = await serverClients()
  const outcome = await setNewPassword(auth, reset, { password: validation.data.password })
  if (!outcome.ok) return refusal(outcome.errorKey)
  await dropReset()
  return { ok: true }
}

/**
 * Change the signed-in account's password in one request that checks the
 * current one and ends every other session. A wrong current password comes
 * back as `errorCode: 'current_incorrect'`: the form shows it on that field,
 * with copy of its own.
 */
export const changePasswordAction = async (
  input: unknown,
): Promise<ActionResult<ChangePasswordInput>> => {
  const validation = await validateActionInput(changePasswordSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }

  const { auth } = await serverClients()
  const outcome = await changePassword(auth, validation.data)
  if (outcome.ok) return { ok: true }

  if ('currentIncorrect' in outcome) {
    return { ok: false, errorCode: 'current_incorrect' }
  }
  return refusal(outcome.errorKey)
}
