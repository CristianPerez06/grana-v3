'use client'

import { useRouter } from 'next/navigation'
import { OtpVerifyForm } from '@/app/(auth)/_components/otp-verify-form'

export const SignupVerifyForm = ({ email }: { email: string }) => {
  const router = useRouter()

  // The action already ended the session the service opened on confirming:
  // the person signs in themselves, proving they know their password.
  const onVerified = () => {
    router.replace('/login?message=account_confirmed')
  }

  return <OtpVerifyForm email={email} type="signup" onVerified={onVerified} />
}
