import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { createClient } from '@/lib/backend/server'
import { getInstitutions } from '@/lib/accounts/queries'
import { PageHeader } from '@/components/ui/page-header'
import { CreateAccountForm } from './_components/create-account-form'

const NewAccountPage = async () => {
  const supabase = await createClient()
  const userId = await supabase.getUserId()
  if (!userId) redirect('/login')

  const t = await getTranslations('accounts')
  const institutions = await getInstitutions(supabase)

  return (
    <div className="flex flex-col gap-6 max-w-lg">
      <PageHeader
        title={t('actions.create')}
        backLink={{ href: '/accounts', label: t('title') }}
      />
      <CreateAccountForm institutions={institutions} />
    </div>
  )
}

export default NewAccountPage
