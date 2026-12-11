'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import { useTranslations } from 'next-intl'
import { resetSchema, type ResetInput, translateFieldError } from '@grana/validation'

import { setNewPasswordAction } from '@/app/_actions/auth-codes'
import { AuthShell } from '@/components/layout/auth-shell'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { PasswordField } from '@/components/ui/password-field'
import { SubmitButton } from '@/components/ui/submit-button'
import { AUTH_INPUT_CLASS } from '@/lib/auth-class-names'

/**
 * Choose the new password. The action spends the held code; when it ran out
 * while the person was typing, the form gives way to the «invalid or expired»
 * card, the same one shown when the page opens with nothing held.
 */
export const ResetPasswordForm = ({ held }: { held: boolean }) => {
  const t = useTranslations('auth.reset')
  const tv = useTranslations('validation')
  const fieldError = (msg: string | undefined) => translateFieldError(msg, tv)

  const [state, setState] = useState<'form' | 'updated' | 'lost'>(held ? 'form' : 'lost')
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetInput>({
    resolver: yupResolver(resetSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await setNewPasswordAction(values)
    if (result.ok) {
      setState('updated')
      return
    }
    if (result.errorCode === 'no_reset') {
      setState('lost')
      return
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (message) setError(field as keyof ResetInput, { message })
    }
    if (result.formError) setFormError(result.formError)
  })

  if (state === 'updated') {
    return (
      <AuthShell title={t('success_title')} subtitle={t('success_body')}>
        <Button asChild className="w-full">
          <Link href="/login">{t('go_to_login')}</Link>
        </Button>
      </AuthShell>
    )
  }

  if (state === 'lost') {
    return (
      <AuthShell title={t('invalid_link_title')} subtitle={t('invalid_link')}>
        <div className="flex justify-center">
          <Button variant="link" size="sm" asChild>
            <Link href="/forgot-password">{t('go_to_forgot')}</Link>
          </Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('title')} subtitle={t('description')}>
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <PasswordField
        label={t('password_label')}
        autoComplete="new-password"
        className={AUTH_INPUT_CLASS}
        error={fieldError(errors.password?.message)}
        {...register('password')}
      />
      <PasswordField
        label={t('confirm_label')}
        autoComplete="new-password"
        className={AUTH_INPUT_CLASS}
        error={fieldError(errors.confirmPassword?.message)}
        {...register('confirmPassword')}
      />
      {formError && <Alert variant="error">{formError}</Alert>}
      <SubmitButton pending={isSubmitting} className="w-full">
        {t('submit')}
      </SubmitButton>
    </form>
    </AuthShell>
  )
}
