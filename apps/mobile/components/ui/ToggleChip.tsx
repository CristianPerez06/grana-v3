import { Pressable, Text } from 'react-native'
import type { ToggleChipProps } from '@grana/ui-contracts'

/**
 * A chip that turns on and off with one tap, drawn with an icon or a short
 * text. On: ink background and white drawing; off: subtle border on white.
 * Mirror of web's `ToggleChip` through the shared contract. `label` is the
 * accessible name (web also shows it on hover; there is no hover here).
 *
 * The caller draws an icon in the colour of the state: pass `pressed` to it.
 */
export function ToggleChip({ pressed, onPressedChange, label, children, disabled }: ToggleChipProps) {
  return (
    <Pressable
      onPress={() => onPressedChange(!pressed)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: pressed, disabled }}
      // 36px drawn, 44px touchable — the platform-forced touch target.
      hitSlop={4}
      className={`h-9 min-w-9 flex-row items-center justify-center rounded-full border px-2.5 ${
        pressed ? 'border-text bg-text' : 'border-border bg-card'
      } ${disabled ? 'opacity-60' : ''}`}
    >
      {typeof children === 'string' ? (
        <Text className={`text-xs font-bold ${pressed ? 'text-card' : 'text-text'}`}>{children}</Text>
      ) : (
        children
      )}
    </Pressable>
  )
}
