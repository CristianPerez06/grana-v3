import { redirect } from 'next/navigation'
import { createClient } from '@/lib/backend/server'
import { getCurrentAccount } from '@grana/shared'
import type { BalanceCurrency } from '@grana/money-logic'
import { PastMonthsView } from '../_components/past-months-view'

export default async function PastMonthsPage({
  searchParams,
}: {
  searchParams: Promise<{ currency?: string }>
}) {
  const supabase = await createClient()
  const userId = await supabase.getUserId()
  if (!userId) redirect('/login')

  const data = await getCurrentAccount(supabase)
  if (!data) redirect('/shared')

  const { currency } = await searchParams
  const initial: BalanceCurrency = currency === 'USD' ? 'USD' : currency === 'ARS' ? 'ARS' : data.initialCurrency
  return <PastMonthsView data={data} initialCurrency={initial} />
}
