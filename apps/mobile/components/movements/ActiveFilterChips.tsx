import { Pressable, Text, View } from 'react-native'
import { X } from 'lucide-react-native'
import { colors } from '../../lib/colors'

export type ActiveFilterChip = {
  key: string
  label: string
  onRemove: () => void
}

/**
 * Removable active-filter chips, shared by the Movimientos feed and the account
 * detail. A pure renderer on purpose: it does NOT build the chip list. Labels
 * depend on each surface's own option catalog and on which filters that surface
 * offers, so composing the list is the host's job — this only draws it, so the
 * two surfaces can't drift on how a removable chip looks or behaves.
 */
export function ActiveFilterChips({
  chips,
  inline = false,
}: {
  chips: ActiveFilterChip[]
  /** Inside a sideways-scrolling row (Actividad's bar): one line, no wrap. */
  inline?: boolean
}) {
  if (chips.length === 0) return null

  return (
    <View className={inline ? 'flex-row gap-1.5' : 'flex-row flex-wrap gap-2'}>
      {chips.map((chip) => (
        <Pressable
          key={chip.key}
          onPress={chip.onRemove}
          accessibilityRole="button"
          className="h-9 flex-row items-center gap-1 rounded-full border border-border bg-border-soft px-3"
        >
          <Text className="text-sm text-text">{chip.label}</Text>
          <X size={12} color={colors.textMuted} />
        </Pressable>
      ))}
    </View>
  )
}
