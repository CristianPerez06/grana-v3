'use client'

import { useEffect, useId, useState, type KeyboardEvent } from 'react'

/**
 * Keyboard support for an inline search field with a dropdown list (the WAI-ARIA
 * combobox pattern): ↓/↑ move through the options while focus stays in the
 * field, Enter picks the highlighted one, and Tab leaves as usual. Escape is
 * left to the dropdown's own popover layer, which closes the list without
 * closing the panel around it.
 *
 * The caller keeps owning open/closed state; this hook only tracks which option
 * is highlighted and hands out the ARIA wiring for the field, the list and each
 * option.
 */
export function useComboboxKeys<T>({
  items,
  open,
  onOpen,
  onPick,
}: {
  items: readonly T[]
  open: boolean
  onOpen: () => void
  onPick: (item: T) => void
}) {
  const listId = useId()
  const [active, setActive] = useState(-1)
  const optionId = (index: number) => `${listId}-option-${index}`

  // A new query or a closed list starts the highlight over (adjusted during
  // render, React's recommended alternative to a resetting effect).
  const resetKey = `${items.length}:${open}`
  const [seenKey, setSeenKey] = useState(resetKey)
  if (seenKey !== resetKey) {
    setSeenKey(resetKey)
    setActive(-1)
  }

  useEffect(() => {
    if (!open || active < 0) return
    document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open])

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (!open) {
        onOpen()
        return
      }
      setActive((i) => Math.min(i + 1, items.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && open) {
      // An open list owns Enter: it never submits the form behind it.
      e.preventDefault()
      const item = items[active]
      if (item !== undefined) onPick(item)
    }
  }

  return {
    active,
    setActive,
    inputProps: {
      role: 'combobox' as const,
      'aria-autocomplete': 'list' as const,
      'aria-expanded': open,
      'aria-controls': listId,
      'aria-activedescendant': open && active >= 0 ? optionId(active) : undefined,
      onKeyDown,
    },
    listProps: { id: listId, role: 'listbox' as const },
    optionProps: (index: number) => ({
      id: optionId(index),
      role: 'option' as const,
      'aria-selected': index === active,
      tabIndex: -1,
      // Hovering moves the highlight too, so mouse and keyboard never show two.
      onMouseEnter: () => setActive(index),
    }),
  }
}
