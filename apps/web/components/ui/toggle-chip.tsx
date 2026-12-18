'use client'

import type { ToggleChipProps } from '@grana/ui-contracts'
import { cn } from '@/lib/utils'

/**
 * A chip that turns on and off with one click, drawn with an icon or a short
 * text. On: ink background and white drawing; off: subtle border on white. Its
 * `label` is the accessible name and the hover tooltip (`title`).
 */
export function ToggleChip({ pressed, onPressedChange, label, children, disabled, className }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        'inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full border px-2.5 text-xs font-bold transition-colors',
        pressed ? 'border-text bg-text text-card' : 'border-border bg-card text-text hover:bg-muted/40',
        disabled && 'cursor-not-allowed opacity-60',
        className,
      )}
    >
      {children}
    </button>
  )
}
