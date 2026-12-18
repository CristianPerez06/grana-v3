import { Pressable, Text, View } from 'react-native'
import type { SegmentedProps } from '@grana/ui-contracts'

/**
 * Single-select segmented control. Mirrors apps/web/components/ui/segmented.tsx
 * via the shared SegmentedProps contract. Exactly one option is active; a
 * disabled option never fires onValueChange.
 */
export function Segmented({
  value,
  options,
  onValueChange,
  ariaLabel,
  size = 'md',
  activeTone = 'neutral',
  neutralValue,
  allowDeselect = false,
}: SegmentedProps) {
  const sm = size === 'sm'
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={ariaLabel}
      className={`flex-row items-center rounded-xl bg-border-soft ${sm ? 'gap-0.5 p-0.5' : 'gap-1 p-1'}`}
    >
      {options.map((option) => {
        const active = option.value === value
        // Filter selectors: an option that narrows shows in slate; the one that
        // narrows nothing stays white (same rule as web).
        const slate = active && activeTone === 'slate' && option.value !== neutralValue
        return (
          <Pressable
            key={option.value}
            disabled={option.disabled}
            onPress={() => {
              if (option.disabled) return
              if (active) {
                if (allowDeselect) onValueChange('')
                return
              }
              onValueChange(option.value)
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, disabled: option.disabled }}
            className={`flex-1 items-center ${sm ? 'rounded-md px-2.5 py-0.5' : 'rounded-lg px-3 py-1.5'} ${slate ? 'bg-slate' : active ? 'bg-card' : ''} ${option.disabled ? 'opacity-40' : ''}`}
          >
            <Text className={`${sm ? 'text-xs font-semibold' : 'text-sm font-bold'} ${slate ? 'text-white' : active ? 'text-text' : 'text-text-muted'}`}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
