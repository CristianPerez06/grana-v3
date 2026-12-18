import type { AccountWithBalances } from '@/lib/accounts/types'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { AccountRow } from './account-row'

type Props = {
  title: string
  accounts: AccountWithBalances[]
  archived?: boolean
}

export const AccountSection = ({ title, accounts, archived = false }: Props) => {
  if (accounts.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2 px-1">
        <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-text-soft">
          {title}
        </h2>
        <span className="text-xs font-semibold text-text-soft">· {accounts.length}</span>
      </div>
      {/* The archived list keeps its dashed box, flat: a dashed box is a
          placeholder, not a card (spec `ui-foundations`). */}
      <Card
        className={cn(
          'flex flex-col divide-y divide-border-soft',
          archived && 'border-dashed border-border-soft shadow-none',
        )}
      >
        {accounts.map((account) => (
          <AccountRow key={account.id} account={account} />
        ))}
      </Card>
    </section>
  )
}
