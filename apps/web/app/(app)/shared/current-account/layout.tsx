import { redirect } from 'next/navigation'
import { getHousehold } from '@grana/shared'
import { createClient } from '@/lib/backend/server'

// Guard only: each screen draws its own header, because the currency toggle in
// it is state of the screen (client), not of this server layout.
const CuentaCorrienteLayout = async ({ children }: { children: React.ReactNode }) => {
  const household = await getHousehold(await createClient())
  if (!household || household.members.length < 2) redirect('/shared')
  return children
}

export default CuentaCorrienteLayout
