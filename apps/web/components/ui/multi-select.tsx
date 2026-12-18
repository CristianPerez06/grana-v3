'use client'

import { useState } from 'react'
import * as RadixPopover from '@radix-ui/react-popover'
import { Check, ChevronDown } from 'lucide-react'
import type { MultiSelectProps } from '@grana/ui-contracts'
import { cn } from '@/lib/utils'

/**
 * A closed field that opens a list where several options can be marked, in
 * sections. Each section has a green «mark all», which turns into «clear all»
 * once the section is complete; each row carries a circle on the right that
 * fills green with a tick when marked. Generic: the caller writes the closed
 * field's text (`summary`) and the optional count `badge`.
 *
 * Portals to `document.body`, so it renders above a host panel's overlay.
 */
export function MultiSelect({
  value,
  sections,
  onValueChange,
  summary,
  badge,
  selectAllLabel,
  clearAllLabel,
  ariaLabel,
  className,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const marked = new Set(value)

  const toggle = (v: string) =>
    onValueChange(marked.has(v) ? value.filter((x) => x !== v) : [...value, v])

  return (
    <RadixPopover.Root open={open} onOpenChange={setOpen}>
      <RadixPopover.Trigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            'flex h-11 w-full items-center gap-2.5 rounded-[12px] border border-input bg-card px-3 text-left text-base md:text-sm transition-colors hover:bg-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            className,
          )}
        >
          <span className={cn('min-w-0 flex-1 truncate', value.length ? 'font-semibold text-text' : 'text-text-soft')}>
            {summary}
          </span>
          {badge != null && badge > 0 && (
            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-text px-1.5 text-xs font-semibold text-card">
              {badge}
            </span>
          )}
          <ChevronDown className="size-4 shrink-0 text-text-soft" aria-hidden />
        </button>
      </RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          style={{ width: 'var(--radix-popover-trigger-width)' }}
          className="z-[60] max-h-[min(20rem,var(--radix-popover-content-available-height))] overflow-y-auto rounded-md border border-border bg-card p-1 shadow-md"
        >
          {sections.map((section) => {
            const complete = section.options.length > 0 && section.options.every((o) => marked.has(o.value))
            const ids = section.options.map((o) => o.value)
            return (
              <div key={section.title} className="flex flex-col pb-1">
                <div className="flex items-center justify-between px-2.5 pb-1 pt-2">
                  <span className="text-xs font-bold uppercase tracking-[0.06em] text-text-soft">{section.title}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onValueChange(
                        complete
                          ? value.filter((v) => !ids.includes(v))
                          : [...value, ...ids.filter((v) => !marked.has(v))],
                      )
                    }
                    className="text-xs font-semibold text-emerald hover:text-emerald-deep"
                  >
                    {complete ? clearAllLabel : selectAllLabel}
                  </button>
                </div>
                {section.options.map((option) => {
                  const on = marked.has(option.value)
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggle(option.value)}
                      className="flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-sm transition-colors hover:bg-state-hover"
                    >
                      {option.leading}
                      <span className="min-w-0 flex-1 truncate font-medium text-text">{option.label}</span>
                      <span
                        aria-hidden
                        className={cn(
                          'grid size-5 shrink-0 place-items-center rounded-full border-2',
                          on ? 'border-emerald bg-emerald text-white' : 'border-border',
                        )}
                      >
                        {on && <Check className="size-3" strokeWidth={3} />}
                      </span>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  )
}
