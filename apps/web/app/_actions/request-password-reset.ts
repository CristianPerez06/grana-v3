'use server'

import { requestPasswordReset } from '@grana/backend'
import { forgotSchema, type ForgotInput, validateActionInput } from '@grana/validation'
import { getTranslations } from 'next-intl/server'

import { serverClients } from '@/lib/backend/server'

import type { ActionResult } from './types'

/**
 * Mail a reset code. The service answers the same for registered and unknown
 * addresses, so an error here is about the sending (a rate limit, a mail
 * failure) and never reveals whether the account exists.
 */
export const requestPasswordResetAction = async (
  input: unknown,
): Promise<ActionResult<ForgotInput>> => {
  const validation = await validateActionInput(forgotSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }

  const { auth } = await serverClients()
  const outcome = await requestPasswordReset(auth, validation.data)
  if (!outcome.ok) {
    const t = await getTranslations()
    return { ok: false, formError: t(outcome.errorKey) }
  }
  return { ok: true }
}
