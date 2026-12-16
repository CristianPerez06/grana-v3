import { redirect } from 'next/navigation'
import { createClient } from '@/lib/backend/server'
import { getCurrentAccount } from '@grana/shared'
import { getAccounts } from '@/lib/accounts/queries'
import { getAppStartDate } from '@/lib/profile/queries'
import { CurrentAccountView } from './_components/current-account-view'

export default async function CuentaCorrientePage() {
  const supabase = await createClient()
  const userId = await supabase.getUserId()
  if (!userId) redirect('/login')

  const [data, accounts, appStartDate] = await Promise.all([
    getCurrentAccount(supabase),
    getAccounts(supabase),
    getAppStartDate(supabase),
  ])
  if (!data) redirect('/shared')

  // Same accounts the hub's «Saldar» drawer offers: the ones money can leave from.
  const settleAccounts = [...accounts.cash, ...accounts.bank].map((a) => ({
    id: a.id,
    name: a.name,
    institutionName: a.institution?.name ?? null,
    balances: a.balances,
    avatar: a.avatar,
  }))

  return <CurrentAccountView data={data} settle={{ accounts: settleAccounts, appStartDate }} />
}
