import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { AuthShell } from '@/components/layout/auth-shell'
import { redirectIfAuthenticated } from '@/lib/auth/guards'
import { SignupVerifyForm } from './verify-form'

type SearchParams = { email?: string }

const SignupVerifyPage = async ({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) => {
  await redirectIfAuthenticated()
  const { email } = await searchParams
  const t = await getTranslations('auth.verify')

  if (!email) {
    return (
      <AuthShell title={t('no_email_title')} subtitle={t('no_email_body')}>
        <Button asChild className="w-full">
          <Link href="/signup">{t('no_email_back_signup')}</Link>
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={t('signup_title')}
      subtitle={t('signup_description', { email })}
    >
      <SignupVerifyForm email={email} />
      <p className="mt-4 text-center text-sm text-text-muted">{t('not_arrived')}</p>
      <p className="mt-2 text-center text-sm text-text-muted">{t('signup_existing_account')}</p>
      <div className="mt-6 flex justify-center">
        <Button variant="link" size="sm" asChild>
          <Link href="/login">{t('back_to_login')}</Link>
        </Button>
      </div>
    </AuthShell>
  )
}

export default SignupVerifyPage
