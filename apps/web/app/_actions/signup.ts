'use server'

import { signUp } from '@grana/backend'
import { signupSchema, type SignupInput, validateActionInput } from '@grana/validation'
import { getTranslations } from 'next-intl/server'

import { serverClients } from '@/lib/backend/server'

import type { ActionResult } from './types'

/**
 * Create an account. An address that already has one answers like a new one:
 * the service sends nothing and says nothing, so nobody can learn which
 * addresses use Grana. The code screen explains it in a line of its own.
 */
export const signupAction = async (input: unknown): Promise<ActionResult<SignupInput>> => {
  const validation = await validateActionInput(signupSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }

  const { auth } = await serverClients()
  const outcome = await signUp(auth, validation.data)
  if (!outcome.ok) {
    const t = await getTranslations()
    return { ok: false, formError: t(outcome.errorKey) }
  }
  return { ok: true }
}
