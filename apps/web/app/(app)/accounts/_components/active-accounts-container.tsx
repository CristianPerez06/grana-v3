import { getTranslations } from 'next-intl/server'
import { getCashAndBankAccounts, getInstitutions } from '@/lib/accounts/queries'
import type { AccountWithBalances, Institution } from '@/lib/accounts/types'
import { SectionFallback } from '@/components/ui/section-fallback'
import { AccountSection } from './account-section'
import { AccountsHint } from './accounts-hint'
import { AccountsEditDrawerProvider } from './accounts-edit-drawer'
import { EmptyAccountsState } from './empty-accounts-state'
import { createClient } from '@/lib/backend/server'

export const ActiveAccountsContainer = async () => {
  let cash: AccountWithBalances[]
  let bank: AccountWithBalances[]
  let institutions: Institution[]
  try {
    const supabase = await createClient()
    ;[{ cash, bank }, institutions] = await Promise.all([
      getCashAndBankAccounts(supabase),
      getInstitutions(supabase),
    ])
  } catch {
    const t = await getTranslations('accounts.route')
    return <SectionFallback message={t('active_error')} className="min-h-[14rem]" />
  }

  const t = await getTranslations('accounts')
  const total = cash.length + bank.length

  if (total === 0) return <EmptyAccountsState institutions={institutions} />

  return (
    <AccountsEditDrawerProvider institutions={institutions}>
      <div className="flex flex-col gap-8">
        {total === 1 && <AccountsHint />}
        <AccountSection title={t('sections.cash')} accounts={cash} />
        <AccountSection title={t('sections.bank')} accounts={bank} />
      </div>
    </AccountsEditDrawerProvider>
  )
}
