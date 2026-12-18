import { Text, View } from 'react-native'
import type { AccountWithBalances } from '@grana/accounts'
import { Card } from '../ui/Card'
import { AccountRow } from './AccountRow'

type Props = {
  title: string
  accounts: AccountWithBalances[]
  /** Archived sections render with a dashed border to read as subordinate. */
  archived?: boolean
}

// A titled group of account rows (Efectivo / Cuentas bancarias / Archivadas).
// Renders nothing when empty so the caller can drop it unconditionally.
export function AccountSection({ title, accounts, archived = false }: Props) {
  if (accounts.length === 0) return null

  const rows = accounts.map((account, index) => (
    <View key={account.id} className={index === 0 ? '' : 'border-t border-border-soft'}>
      <AccountRow account={account} />
    </View>
  ))

  return (
    <View className="flex-col gap-2.5">
      <View className="flex-row items-baseline gap-2 px-1">
        <Text className="text-xs font-extrabold uppercase tracking-[0.08em] text-text-muted">
          {title}
        </Text>
        <Text className="text-xs font-semibold text-text-soft">· {accounts.length}</Text>
      </View>
      {/* The archived list keeps its dashed box, flat: a dashed box is a
          placeholder, not a card (spec `ui-foundations`). As on the web. */}
      {archived ? (
        <View className="overflow-hidden rounded-2xl border border-dashed border-border-soft bg-card">
          {rows}
        </View>
      ) : (
        <Card className="overflow-hidden">{rows}</Card>
      )}
    </View>
  )
}
