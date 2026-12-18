'use client'

import { useState } from 'react'
import * as RadixPopover from '@radix-ui/react-popover'
import { Building2 } from 'lucide-react'
import { FieldIcon, FieldLabel } from '@/components/ui/form-primitives'
import { DatePicker } from '@/components/ui/date-picker'
import { useDrawerContainer } from '@/components/ui/drawer'
import { filterInstitutions } from '@grana/accounts'
import type { Institution } from '@/lib/accounts/types'
import { useComboboxKeys } from '@/lib/use-combobox-keys'

/**
 * Card-specific drawer form pieces (Alta + Editar). The neutral primitives
 * (SectionLabel/FieldLabel/FieldIcon/Hint/FIELD_BG) now live in
 * `components/ui/form-primitives` and are re-exported here so existing card
 * imports keep working; this module keeps only the card-shaped parts.
 */

export { FIELD_BG, FieldIcon, FieldLabel, Hint, SectionLabel } from '@/components/ui/form-primitives'

export const BAR_TRACK = '#EDF0F4'
// README `--faint`; there is no Tailwind token for it, so it stays a literal,
// used only by the preview's ghost (empty) state.
const GHOST_FAINT = '#AEB6C0'
const GHOST_MARK = 'var(--border)' // #E6EAEF — grey avatar/stripe while empty

export const fmtMoney = (n: number) =>
  n.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** "DD/MM" from a `YYYY-MM-DD` ISO date (empty string → null). */
export const dayMonth = (iso: string): string | null => {
  if (!iso) return null
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

export const DateField = ({
  label,
  value,
  onChange,
  error,
  dotColor,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  error?: string
  /** Optional colored dot before the label (close = accent, due = terracotta). */
  dotColor?: string
}) => (
  <div className="flex flex-col gap-1">
    <label className="flex items-center gap-[7px] text-[11px] font-bold uppercase tracking-[0.05em] text-text-soft">
      {dotColor && <span className="size-[7px] rounded-full" style={{ backgroundColor: dotColor }} aria-hidden />}
      {label}
    </label>
    <DatePicker value={value} onChange={onChange} label={label} />
    {error && <p className="text-xs text-destructive">{error}</p>}
  </div>
)

/**
 * Bank/institution row: searchable input with a dropdown of institutions, each
 * showing its brand-colour monogram. Presentational — the parent owns the
 * `institutionId` / `search` state (and the "clear selection on mismatch" rule),
 * this component owns only its open/closed focus state.
 */
export const BankSelectorField = ({
  institutions,
  institutionId,
  search,
  onSearchChange,
  onSelect,
  label,
  placeholder,
  noResultsLabel,
}: {
  institutions: Institution[]
  institutionId: string
  search: string
  onSearchChange: (value: string) => void
  onSelect: (institution: Institution) => void
  label: string
  placeholder: string
  noResultsLabel: string
}) => {
  const [focused, setFocused] = useState(false)
  // Inside the card drawer, portal the list into the drawer panel (not body) so
  // the Dialog's scroll-lock lets the wheel scroll it — see `useDrawerContainer`.
  const drawerContainer = useDrawerContainer()
  const filtered = filterInstitutions(institutions, search)
  const showDropdown = focused && !institutionId

  const pick = (inst: Institution) => {
    onSelect(inst)
    setFocused(false)
  }

  // ↓/↑ walk the banks, Enter picks: the list is usable without a mouse
  // (#301, finding 6).
  const combobox = useComboboxKeys({
    items: filtered,
    open: showDropdown,
    onOpen: () => setFocused(true),
    onPick: pick,
  })

  return (
    // Radix Popover (Anchor + portal'd Content) gives the dropdown flip, an adaptive
    // max-height and escape from the drawer's `overflow-hidden` — the absolute list
    // was clipped and never flipped up. The inline search input stays as the anchor;
    // our focus/blur logic still owns open/close (Radix only positions).
    <RadixPopover.Root open={showDropdown} onOpenChange={(o) => { if (!o) setFocused(false) }}>
      <RadixPopover.Anchor asChild>
        <div className="relative flex items-center gap-[13px] bg-card px-4 py-3">
          <FieldIcon>
            <Building2 className="size-[18px]" />
          </FieldIcon>
          <div className="min-w-0 flex-1">
            <FieldLabel>{label}</FieldLabel>
            <input
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              placeholder={placeholder}
              aria-label={label}
              {...combobox.inputProps}
              className="w-full border-none bg-transparent p-0 text-[15px] font-semibold tracking-[-0.01em] text-text outline-none placeholder:font-medium placeholder:text-text-soft"
            />
          </div>
        </div>
      </RadixPopover.Anchor>
      <RadixPopover.Portal container={drawerContainer ?? undefined}>
        <RadixPopover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          style={{ width: 'var(--radix-popover-trigger-width)' }}
          className="z-50 max-h-[min(11rem,var(--radix-popover-content-available-height))] overflow-y-auto rounded-md border border-border bg-card shadow-md"
          {...combobox.listProps}
        >
          {filtered.map((inst, index) => (
            <button
              key={inst.id}
              type="button"
              {...combobox.optionProps(index)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(inst)}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors aria-selected:bg-state-hover"
            >
              <span
                className="inline-flex size-6 shrink-0 items-center justify-center rounded text-[10px] font-semibold text-white"
                style={{ backgroundColor: inst.brand_color ?? 'var(--account-slate)' }}
                aria-hidden
              >
                {(inst.name[0] ?? '?').toUpperCase()}
              </span>
              <span>{inst.name}</span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="px-3 py-2 text-sm text-text-muted">{noResultsLabel}</p>
          )}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  )
}

/**
 * Live card preview shown above both card forms. Mirrors the wallet card: accent
 * stripe, monogram avatar, limit bar and the `Cierra → Vence` cycle line.
 *
 * `ghost` renders the empty state (dashed border, grey "?" avatar, faint text)
 * for the create flow before an institution/network is chosen; edit never sets
 * it, so its rendering is unchanged by the extraction.
 */
export const CardPreview = ({
  caption,
  accent,
  monogram,
  name,
  meta,
  limitLabel,
  limitValue,
  limitPct,
  closeLabel,
  dueLabel,
  cycleUnknownLabel,
  closePrefix,
  duePrefix,
  ghost = false,
}: {
  caption: string
  accent: string
  monogram: string
  name: string
  meta: string
  limitLabel: string
  limitValue: string
  limitPct: number
  closeLabel: string | null
  dueLabel: string | null
  cycleUnknownLabel: string
  closePrefix: string
  duePrefix: string
  ghost?: boolean
}) => {
  const stripe = ghost ? GHOST_MARK : accent
  return (
    <div>
      <p className="mx-0.5 mb-[9px] flex items-center gap-[7px] text-[11px] font-extrabold uppercase tracking-[0.09em] text-text-soft">
        <span className="size-1.5 rounded-full bg-emerald" aria-hidden />
        {caption}
      </p>
      <div
        className={`relative overflow-hidden rounded-[20px] border bg-card px-6 pb-5 pt-[22px] ${
          ghost ? 'border-dashed border-border' : 'border-border'
        }`}
      >
        <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: stripe }} aria-hidden />
        <div className="mb-[18px] flex items-start gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-[12px] text-[19px] font-extrabold"
            style={{ backgroundColor: stripe, color: ghost ? GHOST_FAINT : '#fff' }}
            aria-hidden
          >
            {ghost ? '?' : monogram}
          </span>
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-[17px] font-bold tracking-[-0.015em]"
              style={ghost ? { color: GHOST_FAINT } : undefined}
            >
              {!ghost && <span className="text-text">{name}</span>}
              {ghost && name}
            </p>
            <p
              className="mt-0.5 truncate text-[13px]"
              style={{ color: ghost ? GHOST_FAINT : undefined }}
            >
              <span className={ghost ? '' : 'text-text-muted'}>{meta}</span>
            </p>
          </div>
        </div>
        <div className="mt-0.5">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[12.5px] text-text-muted">
              {limitLabel} <b className="font-bold tabular-nums text-text">{limitValue}</b>
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-[5px]" style={{ backgroundColor: BAR_TRACK }}>
            <div
              className="h-full rounded-[5px]"
              style={{ width: `${limitPct}%`, backgroundColor: accent }}
            />
          </div>
        </div>
        <div className="mt-[15px] flex items-center gap-3 border-t border-dashed border-border pt-3.5 text-[13px] font-semibold text-text-muted">
          {closeLabel && dueLabel ? (
            <>
              <span className="inline-flex items-center gap-[7px]">
                <span className="size-2 rounded-full" style={{ backgroundColor: accent }} aria-hidden />
                {closePrefix} <b className="font-extrabold tabular-nums text-text">{closeLabel}</b>
              </span>
              <span className="font-extrabold text-text-soft" aria-hidden>
                →
              </span>
              <span className="inline-flex items-center gap-[7px]">
                <span className="size-2 rounded-full bg-terracotta" aria-hidden />
                {duePrefix} <b className="font-extrabold tabular-nums text-text">{dueLabel}</b>
              </span>
            </>
          ) : (
            <span>{cycleUnknownLabel}</span>
          )}
        </div>
      </div>
    </div>
  )
}
