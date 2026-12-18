import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { AuthShell } from '@/components/layout/auth-shell'
import { redirectIfAuthenticated } from '@/lib/auth/guards'
import { RecoveryVerifyForm } from './verify-form'

type SearchParams = { email?: string }

const RecoveryVerifyPage = async ({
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
          <Link href="/forgot-password">{t('no_email_back_recovery')}</Link>
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={t('recovery_title')}
      subtitle={t('recovery_description', { email })}
    >
      <RecoveryVerifyForm email={email} />
      <p className="mt-4 text-center text-sm text-text-muted">{t('not_arrived')}</p>
      <div className="mt-6 flex justify-center">
        <Button variant="link" size="sm" asChild>
          <Link href="/login">{t('back_to_login')}</Link>
        </Button>
      </div>
    </AuthShell>
  )
}

export default RecoveryVerifyPage
