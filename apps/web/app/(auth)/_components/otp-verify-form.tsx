'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import { useTranslations } from 'next-intl'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SubmitButton } from '@/components/ui/submit-button'
import { AUTH_INPUT_CLASS } from '@/lib/auth-class-names'
import { resendCodeAction, verifyCodeAction } from '@/app/_actions/auth-codes'
import {
  otpCodeSchema,
  type OtpCodeInput,
  translateFieldError,
} from '@grana/validation'

const RESEND_COOLDOWN_SECONDS = 60

type OtpVerifyFormProps = {
  email: string
  type: 'signup' | 'recovery'
  onVerified: () => Promise<void> | void
}

export const OtpVerifyForm = ({ email, type, onVerified }: OtpVerifyFormProps) => {
  const t = useTranslations()
  const tv = useTranslations('validation')
  const fieldError = (msg: string | undefined) => translateFieldError(msg, tv)

  const [formError, setFormError] = useState<string | null>(null)
  const [resendNotice, setResendNotice] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState<number>(RESEND_COOLDOWN_SECONDS)
  const [resending, setResending] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<OtpCodeInput>({
    resolver: yupResolver(otpCodeSchema),
    defaultValues: { code: '' },
  })

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [cooldown])

  const onSubmit = handleSubmit(async ({ code }) => {
    setFormError(null)
    setResendNotice(null)
    const result = await verifyCodeAction(type, email, { code })
    if (!result.ok) {
      if (result.fieldErrors?.code) setError('code', { message: result.fieldErrors.code })
      setFormError(result.formError ?? null)
      return
    }
    await onVerified()
  })

  const handleResend = async () => {
    setFormError(null)
    setResendNotice(null)
    setResending(true)
    const result = await resendCodeAction(type, { email })
    setResending(false)
    if (!result.ok) {
      setFormError(result.formError ?? t('auth.errors.generic'))
      return
    }
    setResendNotice(t('auth.resend.sent_notice'))
    setCooldown(RESEND_COOLDOWN_SECONDS)
  }

  const resendLabel =
    cooldown > 0
      ? t('auth.resend.button_cooldown', { seconds: cooldown })
      : t('auth.resend.button')

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <FormField
        label={t('auth.verify.code_label')}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder={t('auth.verify.code_placeholder')}
        className={AUTH_INPUT_CLASS}
        error={fieldError(errors.code?.message)}
        {...register('code')}
      />
      {formError && <Alert variant="error">{formError}</Alert>}
      {resendNotice && <Alert variant="success">{resendNotice}</Alert>}
      <SubmitButton pending={isSubmitting} className="w-full">
        {t('auth.verify.submit')}
      </SubmitButton>
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={handleResend}
        disabled={cooldown > 0 || resending}
      >
        {resendLabel}
      </Button>
    </form>
  )
}
