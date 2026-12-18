'use client'

import * as ToggleGroup from '@radix-ui/react-toggle-group'
import type { SegmentedProps } from '@grana/ui-contracts'
import { cn } from '@/lib/utils'

/**
 * Single-select segmented control on Radix ToggleGroup. The active option gets
 * an elevated white surface — or, with `activeTone="slate"`, slate with white
 * text unless it is the `neutralValue`. Disabled options never become active.
 * Re-clicking the active option keeps it, unless `allowDeselect`.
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
  shape = 'default',
  className,
}: SegmentedProps) {
  const soft = shape === 'soft'
  const sm = size === 'sm'
  const slate = (optionValue: string) => activeTone === 'slate' && optionValue !== neutralValue
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      aria-label={ariaLabel}
      onValueChange={(next) => {
        // ToggleGroup emits '' when the active item is re-clicked: keep the
        // current selection, unless the control allows none.
        if (next || allowDeselect) onValueChange(next)
      }}
      className={cn(
        'flex w-full items-center bg-[#EEF1F5]',
        soft ? (sm ? 'rounded-[12px]' : 'rounded-[16px]') : 'rounded-[var(--radius-lg)]',
        sm ? 'gap-0.5 p-0.5' : 'gap-1 p-1',
        className,
      )}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            'flex flex-1 cursor-pointer items-center justify-center gap-[9px] text-text-muted transition-colors duration-[var(--duration-fast)]',
            sm
              ? cn('whitespace-nowrap px-2.5 py-0.5 text-xs font-semibold', soft ? 'rounded-[10px]' : 'rounded-[8px]')
              : cn('px-3 py-1.5 text-sm font-bold', soft ? 'rounded-[12px]' : 'rounded-[10px]'),
            slate(option.value)
              ? 'data-[state=on]:bg-slate data-[state=on]:text-white'
              : 'data-[state=on]:bg-card data-[state=on]:text-text data-[state=on]:shadow-[0_1px_3px_rgba(11,26,43,0.10),0_0_0_0.5px_rgba(11,26,43,0.04)]',
            'disabled:cursor-not-allowed disabled:opacity-40',
          )}
        >
          {option.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
