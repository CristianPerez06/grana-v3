'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Repeat, Search, SlidersHorizontal, Users, X } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { ResolvedAccountAvatar } from '@grana/ui-contracts'
import {
  activeFilterChips,
  activeFilterCount,
  normalizeFilters,
  setCategory,
  setPaidBy,
  setShared,
  setSubcategory,
  wholeMonth,
  type FilterChipKey,
  type MovementFiltersState,
} from '@grana/transactions'
import { MoneyAmountInput } from '@/components/ui/money-amount-input'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { todayISO } from '@/lib/date'
import { FilterSelect } from './filter-select'
import { translateCategoryLabel, translateSubcategoryLabel } from '@/lib/categories/display'
import { MOVEMENT_TYPE_KEYS, SUBCATEGORY_NONE_MARKER } from '../filters'

type MovementFiltersProps = {
  /** The applied filters (the shared state of `@grana/transactions`). */
  filters: MovementFiltersState
  /**
   * Replace the applied filters. The panel calls it once, on «Aplicar», with its
   * draft; a removed chip calls it with that chip's transition.
   */
  onApply: (next: MovementFiltersState) => void
  /** «Limpiar todo»: clear the list's filters (the host knows what its surface keeps). */
  onClearAll: () => void
  /** The search, applied right away (debounced) — it lives outside the panel. */
  onSetQuery: (query: string) => void
  /**
   * Reports the category the panel is showing (the draft's while it is open,
   * the applied one once it closes) so the host fetches that category's
   * subcategories for the selector.
   */
  onDraftCategoryChange?: (categoryId: string | null) => void
  accounts: Array<{
    id: string
    name: string
    type: 'cash' | 'bank' | 'credit'
    /** Resolved visual identity; optional so callers that don't fetch it still compile. */
    avatar?: ResolvedAccountAvatar
  }>
  categories: Array<{
    id: string
    name: string
    type: 'income' | 'expense' | 'both'
    canonical_name: string
    user_id: string | null
    /** Set when the category belongs to the household (shown with the "Hogar" mark). */
    household_id?: string | null
    /** Emoji glyph + tint; optional for the same reason as `accounts.avatar`. */
    icon?: string | null
    color?: string | null
  }>
  /** Subcategories of the category the panel is showing. */
  subcategories?: Array<{
    id: string
    name: string
    category_id: string
    canonical_name: string
    user_id: string | null
  }>
  /** Show the account filter only when there are multiple accounts to disambiguate. */
  showAccount: boolean
  /** Account detail view hides the account filter (already scoped to one account). */
  showAccountFilter?: boolean
  /**
   * The currency is the account's ARS | USD lens (the account detail of a
   * two-currency account): the lens next to the «Movimientos» title owns it, so
   * the panel does not offer it and it has no chip nor count.
   */
  currencyIsLens?: boolean
  /** Offer «Desde / Hasta» in the panel. */
  showDateRange?: boolean
  /**
   * Replaces the left side of the toolbar row. The account detail puts its
   * «Movimientos» title and ARS | USD lens here, so title and tools share one row.
   */
  leading?: ReactNode
  /**
   * `'expandable'` (default): search is an icon that turns the row into a
   * full-width field with «Cancelar» — the account detail, whose row also holds
   * its title. `'inline'`: the field is always in view and takes the width the
   * other icons leave, with a clear control and no «Cancelar» — Actividad.
   */
  searchMode?: 'inline' | 'expandable'
  /** Rendered after the icons (the account detail's «+ Agregar»). */
  trailing?: ReactNode
  /**
   * The recurrences shortcut. The account detail hides it: it opens the global
   * recurrences hub, which has nothing to do with the account on screen.
   */
  showRecurrencesLink?: boolean
  /**
   * Optional "show shared movements" toggle, rendered as a toolbar button. Only
   * Actividad passes it. `active` means shared movements are currently shown. It
   * is a persisted view preference, NOT a chip filter, and does not count.
   */
  sharedToggle?: { active: boolean; onToggle: () => void }
  /**
   * The «Compartido» filter and its «Pagó» sub-filter (spec `activity`).
   * Only Actividad passes it. `available` says whether the panel offers it (the
   * person has a household); its chips render whenever the filter is on, so one
   * that arrived in the address can always be removed.
   */
  sharedFilter?: {
    available: boolean
    /** The other member's name, for «Pagó: {nombre}». */
    otherName: string | null
  }
  /**
   * When true the toolbar renders visually disabled and stops accepting clicks
   * (the list is loading). Active chips still render so the current filter
   * state stays legible.
   */
  disabled?: boolean
}

/** A money field's text → its number, or null when empty or not a number. */
const parseAmount = (raw: string): number | null => {
  if (raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

/**
 * MovementFilters — discreet icon buttons at the top-right of the list zone:
 * Search (an always-visible field, or an icon that expands — `searchMode`),
 * Recurrences (link), show/hide shared, and Filters (opens a panel from the
 * right). Active filters render as removable chips below.
 *
 * The panel works on a DRAFT (spec `activity`): it copies the applied
 * filters when it opens, its controls edit the copy, «Aplicar» hands the copy to
 * the list and closes, and closing any other way discards it. Which chips exist,
 * the count and every transition come from `@grana/transactions`, shared with
 * the native app; only the words and the markup are web's.
 */
export const MovementFilters = ({
  filters,
  onApply,
  onClearAll,
  onSetQuery,
  onDraftCategoryChange,
  accounts,
  categories,
  subcategories = [],
  showAccount,
  showAccountFilter = true,
  currencyIsLens = false,
  showDateRange = false,
  leading,
  searchMode = 'expandable',
  trailing,
  showRecurrencesLink = true,
  sharedToggle,
  sharedFilter,
  disabled = false,
}: MovementFiltersProps) => {
  const t = useTranslations('transactions')
  const tRoot = useTranslations()
  const locale = useLocale()
  const today = todayISO()

  // System categories/subcategories render localized; user-owned keep their name.
  // A household category carries the "Hogar" mark so it is not mistaken for an
  // own one with the same name (spec `categories`).
  const categoryLabel = (c: {
    name: string
    canonical_name: string
    user_id: string | null
    household_id?: string | null
  }) => {
    const base = translateCategoryLabel(c.name, c.canonical_name, c.user_id === null, tRoot) ?? c.name
    return c.household_id != null ? `${base} · ${tRoot('settings.categories.household_badge')}` : base
  }
  const subcategoryLabel = (s: { name: string; canonical_name: string; user_id: string | null }) =>
    translateSubcategoryLabel(s.name, s.canonical_name, s.user_id === null, tRoot) ?? s.name

  // Category emoji in a tinted square — same visual vocabulary as the movement
  // row's leading glyph. Falls back to a neutral square when a category has no
  // emoji so every option keeps the same left gutter.
  const categoryGlyph = (icon?: string | null, color?: string | null) => (
    <span
      className="grid size-7 shrink-0 place-items-center rounded-lg text-sm"
      style={{ backgroundColor: `${color ?? '#888'}1A` }}
      aria-hidden
    >
      {icon ?? ''}
    </span>
  )

  const [sheetOpen, setSheetOpen] = useState(false)
  const inlineSearch = searchMode === 'inline'
  const [searchOpen, setSearchOpen] = useState(filters.query.length > 0)
  const [search, setSearch] = useState(filters.query)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // The panel's draft. The money fields keep their TEXT while editing
  // (MoneyAmountInput is controlled; AGENTS.md forbids <input type="number"> for
  // money) and become numbers on «Aplicar».
  const [draft, setDraft] = useState<MovementFiltersState>(filters)
  const [amountMinDraft, setAmountMinDraft] = useState('')
  const [amountMaxDraft, setAmountMaxDraft] = useState('')

  // Mirror the applied search into the box when it changes from outside (the
  // empty state's clearing, a new arrival).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSearch(filters.query)
    if (filters.query.length > 0) setSearchOpen(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [filters.query])

  // Instant search: debounce the input, then apply it. It is outside the panel,
  // so it never waits for «Aplicar».
  useEffect(() => {
    const handler = setTimeout(() => {
      if (search !== filters.query) onSetQuery(search)
    }, 300)
    return () => clearTimeout(handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const openSheet = () => {
    setDraft(filters)
    setAmountMinDraft(filters.amountMin != null ? String(filters.amountMin) : '')
    setAmountMaxDraft(filters.amountMax != null ? String(filters.amountMax) : '')
    onDraftCategoryChange?.(filters.categoryId)
    setSheetOpen(true)
  }

  // Closing without «Aplicar» discards the draft — and the catalog goes back to
  // the applied category.
  const dismissSheet = () => {
    setSheetOpen(false)
    onDraftCategoryChange?.(filters.categoryId)
  }

  const applySheet = () => {
    const next = normalizeFilters({
      ...draft,
      // The search is not the panel's: keep the applied one.
      query: filters.query,
      amountMin: parseAmount(amountMinDraft),
      amountMax: parseAmount(amountMaxDraft),
    })
    setSheetOpen(false)
    onDraftCategoryChange?.(next.categoryId)
    onApply(next)
  }

  const clearAllFromSheet = () => {
    setSheetOpen(false)
    onDraftCategoryChange?.(null)
    onClearAll()
  }

  // Escape closes the panel like a tap outside: discarding.
  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetOpen])

  const pickDraftCategory = (categoryId: string | null) => {
    setDraft((d) => setCategory(d, categoryId))
    onDraftCategoryChange?.(categoryId)
  }

  // «Noviembre 2026» — same words as the native app's date chip.
  const monthName = (of: string) => {
    const [y, m] = of.split('-').map(Number)
    const name = new Date(y, m - 1, 1)
      .toLocaleDateString(locale === 'en' ? 'en-US' : 'es-AR', { month: 'long' })
      .replace('.', '')
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`
  }

  const surface = { currencyIsLens, showAccountFilter }
  const count = activeFilterCount(filters, surface)
  const otherLabel = sharedFilter?.otherName || t('filters.paid_by_other_fallback')

  // The words of each chip; which chips there are comes from the shared module.
  const chipLabel = (key: FilterChipKey): string => {
    switch (key) {
      case 'dateRange': {
        const fmt = (iso: string) => {
          const [y, m, d] = iso.split('-')
          return `${d}/${m}/${y.slice(2)}`
        }
        // Dates covering one whole month read as that month («Diciembre 2026»).
        const whole = wholeMonth(filters)
        if (whole) return monthName(whole)
        if (filters.dateFrom && filters.dateTo) return `${fmt(filters.dateFrom)} – ${fmt(filters.dateTo)}`
        return filters.dateFrom
          ? `${t('filters.from')} ${fmt(filters.dateFrom)}`
          : `${t('filters.to')} ${fmt(filters.dateTo!)}`
      }
      case 'type':
        return t(`movement_kinds.${filters.type}`)
      case 'account':
        return accounts.find((x) => x.id === filters.accountId)?.name ?? t('filters.account')
      case 'category': {
        const c = categories.find((x) => x.id === filters.categoryId)
        return c ? categoryLabel(c) : t('filters.category')
      }
      case 'subcategory': {
        const activeSub = subcategories.find((x) => x.id === filters.subcategoryId)
        const name =
          filters.subcategoryId === SUBCATEGORY_NONE_MARKER
            ? t('filters.no_subcategory')
            : activeSub
              ? subcategoryLabel(activeSub)
              : t('filters.subcategory')
        return t('filters.active_chip_subcategory', { name })
      }
      case 'currency':
        return filters.currency ?? ''
      case 'shared':
        return t('filters.shared')
      case 'paidBy':
        return t('filters.active_chip_paid_by', {
          who: filters.paidBy === 'me' ? t('filters.paid_by_me') : otherLabel,
        })
      case 'amountMin':
        return `≥ ${filters.amountMin}`
      case 'amountMax':
        return `≤ ${filters.amountMax}`
    }
  }

  const chips = activeFilterChips(filters, surface).map((chip) => ({
    key: chip.key,
    label: chipLabel(chip.key),
    clear: () => onApply(chip.clear(filters)),
  }))

  const enterSearch = () => {
    setSearchOpen(true)
    setTimeout(() => searchInputRef.current?.focus(), 0)
  }

  const cancelSearch = () => {
    setSearchOpen(false)
    if (search) {
      setSearch('')
      onSetQuery('')
    }
  }

  // Icon button base styling: 36×36, rounded-lg, subtle border. The same
  // ratios as v2 (`w-9 h-9 rounded-[var(--radius-lg)] border-white/20`) but
  // adapted to the light page surface — border-border + hover bg-muted.
  const iconButtonCls =
    'inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-card text-text-muted hover:text-text hover:bg-muted/40 transition-colors'
  const iconButtonDisabledCls =
    'inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-card text-text-soft opacity-60 cursor-not-allowed'

  // The search box: one markup for both modes. The field wears the icon
  // buttons' border, background and radius; the height comes from the mode.
  const searchField = (sizeCls: string) => (
    <div
      className={`flex flex-1 items-center gap-2 px-3 rounded-[10px] border border-border bg-card ${sizeCls}`}
    >
      <Search size={16} className="shrink-0 text-text-soft" />
      <input
        ref={searchInputRef}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('filters.search_placeholder')}
        aria-label={t('filters.search')}
        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-text-soft"
      />
      {search.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setSearch('')
            onSetQuery('')
            searchInputRef.current?.focus()
          }}
          className="flex items-center text-text-soft hover:text-text"
          aria-label={t('filters.clear_search')}
        >
          <X size={14} />
        </button>
      )}
    </div>
  )

  // Recurrencias · Compartidos · Filtros, shared by both modes.
  const otherIcons = (
    <>
      {showRecurrencesLink &&
        (disabled ? (
          <span className={iconButtonDisabledCls} aria-disabled aria-label={t('header.see_recurrences')}>
            <Repeat size={16} />
          </span>
        ) : (
          <Link
            href="/activity/recurring"
            className={iconButtonCls}
            aria-label={t('header.see_recurrences')}
          >
            <Repeat size={16} />
          </Link>
        ))}
      {sharedToggle && (
        <button
          type="button"
          onClick={sharedToggle.onToggle}
          disabled={disabled}
          aria-pressed={!sharedToggle.active}
          className={
            disabled
              ? iconButtonDisabledCls
              : sharedToggle.active
                ? iconButtonCls
                : 'inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-primary bg-primary text-primary-foreground transition-colors'
          }
          aria-label={
            sharedToggle.active ? t('filters.hide_shared') : t('filters.show_shared')
          }
          title={sharedToggle.active ? t('filters.hide_shared') : t('filters.show_shared')}
        >
          <Users size={16} />
        </button>
      )}
      <button
        type="button"
        onClick={openSheet}
        disabled={disabled}
        className={`${disabled ? iconButtonDisabledCls : iconButtonCls} relative`}
        aria-label={t('filters.filters_button')}
      >
        <SlidersHorizontal size={16} />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
            {count}
          </span>
        )}
      </button>
    </>
  )

  return (
    <div className="flex flex-col gap-3">
      {/* Top toolbar: the search is a field (inline) or an icon that expands. */}
      {inlineSearch ? (
        // Actividad: the field is always in view, the other icons to its right.
        <div className="flex items-center gap-1 md:gap-1.5">
          {searchField('h-9 min-w-0')}
          {otherIcons}
          {trailing}
        </div>
      ) : searchOpen ? (
        <div className="flex items-center gap-2">
          {searchField('h-10')}
          <button
            type="button"
            onClick={cancelSearch}
            className="h-10 px-2 text-sm font-medium text-text-muted hover:text-text"
          >
            {t('filters.cancel')}
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          {/* Left side: the host's own content (account detail title + lens). */}
          {leading ? <div className="min-w-0 flex-1">{leading}</div> : <span />}

          <div className="flex shrink-0 items-center gap-1 md:gap-1.5">
            <button
              type="button"
              onClick={enterSearch}
              disabled={disabled}
              className={disabled ? iconButtonDisabledCls : iconButtonCls}
              aria-label={t('filters.search')}
            >
              <Search size={16} />
            </button>
            {otherIcons}
            {trailing}
          </div>
        </div>
      )}

      {/* Active-filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.clear}
              disabled={disabled}
              className={`inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs transition-colors ${
                disabled ? 'opacity-60 cursor-not-allowed' : 'hover:bg-muted'
              }`}
            >
              {chip.label}
              <X size={12} />
            </button>
          ))}
          <button
            type="button"
            onClick={onClearAll}
            disabled={disabled}
            className={`text-xs transition-colors ${
              disabled
                ? 'text-muted-foreground opacity-60 cursor-not-allowed'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t('filters.clear_all')}
          </button>
        </div>
      )}

      {/* Filter sheet: dim overlay + right-side panel. Built with raw HTML on
          purpose — keeping it inside this component avoids pulling in a
          headless lib for one surface, and the sheet content shares context
          (filters draft, accounts, categories) with the toolbar above. */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-ink/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) dismissSheet()
          }}
          role="dialog"
          aria-modal="true"
          aria-label={t('filters.filters_button')}
        >
          <aside className="flex h-full w-full max-w-[440px] flex-col bg-card shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-border-soft px-6 py-5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-text-soft">
                  {t('filters.refine')}
                </span>
                <h2 className="text-xl font-bold tracking-tight">
                  {t('filters.filters_button')}
                </h2>
              </div>
              <button
                type="button"
                onClick={dismissSheet}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-text-muted hover:text-text hover:bg-muted/40 transition-colors"
                aria-label={t('filters.close')}
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-6">
              <div className="flex flex-col gap-2">
                <Label>{t('filters.type')}</Label>
                <FilterSelect
                  ariaLabel={t('filters.type')}
                  allLabel={t('filters.all_masc')}
                  value={draft.type}
                  onChange={(v) => setDraft((d) => ({ ...d, type: v as MovementFiltersState['type'] }))}
                  options={MOVEMENT_TYPE_KEYS.map((value) => ({
                    value,
                    label: t(`movement_kinds.${value}`),
                  }))}
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label>{t('filters.category')}</Label>
                <FilterSelect
                  ariaLabel={t('filters.category')}
                  allLabel={t('filters.all_fem')}
                  value={draft.categoryId}
                  // Changing the parent category drops the subcategory (shared
                  // `setCategory`): subcategories belong to a single category.
                  onChange={pickDraftCategory}
                  options={categories.map((category) => ({
                    value: category.id,
                    label: categoryLabel(category),
                    leading: categoryGlyph(category.icon, category.color),
                  }))}
                />
              </div>

              {draft.categoryId && (
                <div className="flex flex-col gap-2">
                  <Label>{t('filters.subcategory')}</Label>
                  <FilterSelect
                    ariaLabel={t('filters.subcategory')}
                    allLabel={t('filters.all_fem')}
                    value={draft.subcategoryId}
                    onChange={(v) => setDraft((d) => setSubcategory(d, v))}
                    options={[
                      ...subcategories.map((subcategory) => ({
                        value: subcategory.id,
                        label: subcategoryLabel(subcategory),
                      })),
                      { value: SUBCATEGORY_NONE_MARKER, label: t('filters.no_subcategory') },
                    ]}
                  />
                </div>
              )}

              {showAccount && showAccountFilter && (
                <div className="flex flex-col gap-2">
                  <Label>{t('filters.account')}</Label>
                  <FilterSelect
                    ariaLabel={t('filters.account')}
                    allLabel={t('filters.all_fem')}
                    value={draft.accountId}
                    onChange={(v) => setDraft((d) => ({ ...d, accountId: v }))}
                    options={accounts.map((account) => ({
                      value: account.id,
                      label: account.name,
                      leading: account.avatar ? (
                        <AccountAvatar {...account.avatar} size="sm" />
                      ) : undefined,
                    }))}
                  />
                </div>
              )}

              {!currencyIsLens && (
              <div className="flex flex-col gap-2">
                <Label>{t('filters.currency')}</Label>
                {/* Two chips instead of a dropdown: tapping the active one again
                    clears the filter (back to "both currencies"), which the old
                    <select>'s empty option represented. */}
                <div className="flex items-center gap-2">
                  {(['ARS', 'USD'] as const).map((code) => {
                    const active = draft.currency === code
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraft((d) => ({ ...d, currency: active ? null : code }))}
                        className={`h-11 flex-1 rounded-[12px] border text-sm font-semibold transition-colors ${
                          active
                            ? 'border-emerald bg-emerald text-white'
                            : 'border-border bg-card text-text-muted hover:bg-muted/40'
                        }`}
                      >
                        {code}
                      </button>
                    )
                  })}
                </div>
              </div>
              )}

              {sharedFilter?.available && (
                <div className="flex flex-col gap-2">
                  <Label>{t('filters.shared')}</Label>
                  <button
                    type="button"
                    aria-pressed={draft.shared}
                    onClick={() => setDraft((d) => setShared(d, !d.shared))}
                    className={`h-11 rounded-[12px] border text-sm font-semibold transition-colors ${
                      draft.shared
                        ? 'border-emerald bg-emerald text-white'
                        : 'border-border bg-card text-text-muted hover:bg-muted/40'
                    }`}
                  >
                    {t('filters.shared')}
                  </button>
                </div>
              )}

              {sharedFilter?.available && draft.shared && (
                <div className="flex flex-col gap-2">
                  <Label>{t('filters.paid_by')}</Label>
                  <div className="flex items-center gap-2">
                    {(
                      [
                        [null, t('filters.all_masc')],
                        ['me', t('filters.paid_by_me')],
                        ['other', otherLabel],
                      ] as const
                    ).map(([value, label]) => {
                      const active = draft.paidBy === value
                      return (
                        <button
                          key={value ?? 'all'}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft((d) => setPaidBy(d, value))}
                          className={`h-11 min-w-0 flex-1 truncate rounded-[12px] border px-2 text-sm font-semibold transition-colors ${
                            active
                              ? 'border-emerald bg-emerald text-white'
                              : 'border-border bg-card text-text-muted hover:bg-muted/40'
                          }`}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* The calendar only offers days that make sense: none after
                  today (AR financial date), Hasta never before Desde and Desde
                  never after Hasta. Out-of-range days show disabled — the panel
                  never accepts one to correct it afterwards. */}
              {showDateRange && (
                <div className="grid grid-cols-2 gap-3">
                  <DatePicker
                    id="f-date-from"
                    label={t('filters.from')}
                    value={draft.dateFrom ?? ''}
                    max={draft.dateTo && draft.dateTo < today ? draft.dateTo : today}
                    compact
                    onChange={(from) => setDraft((d) => ({ ...d, dateFrom: from || null }))}
                    onClear={() => setDraft((d) => ({ ...d, dateFrom: null }))}
                    clearLabel={t('filters.clear')}
                  />
                  <DatePicker
                    id="f-date-to"
                    label={t('filters.to')}
                    value={draft.dateTo ?? ''}
                    min={draft.dateFrom ?? undefined}
                    max={today}
                    compact
                    onChange={(to) => setDraft((d) => ({ ...d, dateTo: to || null }))}
                    onClear={() => setDraft((d) => ({ ...d, dateTo: null }))}
                    clearLabel={t('filters.clear')}
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="f-amount-min">{t('filters.amount_min')}</Label>
                  <MoneyAmountInput
                    id="f-amount-min"
                    value={amountMinDraft}
                    onChange={setAmountMinDraft}
                    className="flex h-11 w-full rounded-[var(--radius-md)] border border-border bg-card px-3 py-2 text-sm text-text transition-colors duration-[var(--duration-fast)] placeholder:text-text-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="f-amount-max">{t('filters.amount_max')}</Label>
                  <MoneyAmountInput
                    id="f-amount-max"
                    value={amountMaxDraft}
                    onChange={setAmountMaxDraft}
                    className="flex h-11 w-full rounded-[var(--radius-md)] border border-border bg-card px-3 py-2 text-sm text-text transition-colors duration-[var(--duration-fast)] placeholder:text-text-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-border-soft px-6 py-4">
              <button
                type="button"
                onClick={clearAllFromSheet}
                className="flex-1 h-11 rounded-[12px] border border-border bg-card text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t('filters.clear_all')}
              </button>
              <button
                type="button"
                onClick={applySheet}
                className="flex-1 h-11 rounded-[12px] bg-emerald text-sm font-semibold text-white hover:bg-emerald-deep transition-colors"
              >
                {t('filters.apply')}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
