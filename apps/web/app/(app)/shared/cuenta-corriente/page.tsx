import { redirect } from 'next/navigation'
import { createClient } from '@/lib/backend/server'
import { getCurrentAccount } from '@grana/shared'
import { CurrentAccountView } from './_components/current-account-view'

export default async function CuentaCorrientePage() {
  const supabase = await createClient()
  const userId = await supabase.getUserId()
  if (!userId) redirect('/login')

  const data = await getCurrentAccount(supabase)
  if (!data) redirect('/shared')

  return <CurrentAccountView data={data} />
}
