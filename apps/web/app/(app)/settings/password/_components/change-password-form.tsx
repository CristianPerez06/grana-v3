'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import { CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  changePasswordSchema,
  translateFieldError,
  type ChangePasswordInput,
} from '@grana/validation'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { PasswordField } from '@/components/ui/password-field'
import { SubmitButton } from '@/components/ui/submit-button'
import { changePasswordAction } from '@/app/_actions/auth-codes'

export const ChangePasswordForm = () => {
  const t = useTranslations('settings.security.change_password')
  const tv = useTranslations('validation')
  const fieldError = (msg: string | undefined) => translateFieldError(msg, tv)

  // False while the form is live; once true, the form unmounts and the success
  // card takes its place.
  const [changed, setChanged] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: yupResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  })

  // One request: the service checks the current password, changes it and ends
  // every other session. This one stays; nothing opens a second session.
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await changePasswordAction(values)
    if (result.ok) {
      setChanged(true)
      return
    }
    if (result.errorCode === 'current_incorrect') {
      // Not the shared «incorrect email or password»: there is no email on this
      // screen, and the only thing to fix is this one field.
      setError('currentPassword', { message: t('errors.current_incorrect') })
      return
    }
    for (const [field, message] of Object.entries(result.fieldErrors ?? {})) {
      if (message) setError(field as keyof ChangePasswordInput, { message })
    }
    if (result.formError) setFormError(result.formError)
  })

  if (changed) {
    return (
      <Card className="max-w-md">
        <CardHeader className="flex-row items-center gap-3">
          <CheckCircle2 className="size-6 shrink-0 text-emerald-deep" aria-hidden />
          <CardTitle>{t('success_title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-text-muted">{t('success_body')}</p>
        </CardContent>
        <CardFooter>
          <Button variant="secondary" asChild className="w-auto">
            <Link href="/settings">{t('back_cta')}</Link>
          </Button>
        </CardFooter>
      </Card>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-md flex-col gap-4" noValidate>
      <PasswordField
        label={t('current_label')}
        autoComplete="current-password"
        toggleLabelShow={t('toggle_show')}
        toggleLabelHide={t('toggle_hide')}
        error={fieldError(errors.currentPassword?.message)}
        {...register('currentPassword')}
      />
      <PasswordField
        label={t('new_label')}
        autoComplete="new-password"
        toggleLabelShow={t('toggle_show')}
        toggleLabelHide={t('toggle_hide')}
        error={fieldError(errors.password?.message)}
        {...register('password')}
      />
      <PasswordField
        label={t('confirm_label')}
        autoComplete="new-password"
        toggleLabelShow={t('toggle_show')}
        toggleLabelHide={t('toggle_hide')}
        error={fieldError(errors.confirmPassword?.message)}
        {...register('confirmPassword')}
      />
      {formError && <Alert variant="error">{formError}</Alert>}
      <SubmitButton pending={isSubmitting} className="w-auto self-start">
        {t('submit')}
      </SubmitButton>
    </form>
  )
}
