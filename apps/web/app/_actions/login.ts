'use server'

import { EMAIL_NOT_VERIFIED, signIn } from '@grana/backend'
import { loginSchema, type LoginInput, validateActionInput } from '@grana/validation'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { serverClients } from '@/lib/backend/server'

import type { ActionResult } from './types'

/**
 * Sign in. `signIn` also runs the first-sign-in bootstrap (profile and
 * Billetera), so every way in gets it. An unconfirmed address comes back with
 * `errorCode: 'email_not_confirmed'`, which the form turns into «resend the
 * confirmation code».
 */
export const loginAction = async (input: unknown): Promise<ActionResult<LoginInput>> => {
  const validation = await validateActionInput(loginSchema, input)
  if (!validation.ok) return { ok: false, fieldErrors: validation.fieldErrors }

  const outcome = await signIn(await serverClients(), validation.data)
  if (!outcome.ok) {
    const t = await getTranslations()
    return {
      ok: false,
      formError: t(outcome.errorKey),
      ...(outcome.code === EMAIL_NOT_VERIFIED ? { errorCode: 'email_not_confirmed' } : {}),
    }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}
