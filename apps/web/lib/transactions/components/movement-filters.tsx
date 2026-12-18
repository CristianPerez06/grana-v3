'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as RadixPopover from '@radix-ui/react-popover'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  CreditCard,
  RotateCw,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import type { ResolvedAccountAvatar } from '@grana/ui-contracts'
import {
  activeFilterChips,
  activeFilterCount,
  clearSheetFilters,
  collapsePaidWith,
  joinNames,
  normalizeFilters,
  offersPaidWith,
  paidWithSummary,
  quickChips,
  setAccountIds,
  setCategory,
  setPaidBy,
  setSharedScope,
  setSubcategory,
  toggleQuickChip,
  wholeMonth,
  type FilterChipKey,
  type MovementFiltersState,
  type QuickChipContext,
  type QuickChipKey,
  type SharedScope,
} from '@grana/transactions'
import { MoneyAmountInput } from '@/components/ui/money-amount-input'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { MultiSelect } from '@/components/ui/multi-select'
import { Segmented } from '@/components/ui/segmented'
import { ToggleChip } from '@/components/ui/toggle-chip'
import { todayISO } from '@/lib/date'
import { FilterSelect } from './filter-select'
import { CategoryDrillPicker } from './category-drill-picker'
import { CategoryGlyph, toGlyphCategory } from './category-glyph'
import { translateCategoryLabel, translateSubcategoryLabel } from '@/lib/categories/display'
import { MOVEMENT_TYPE_KEYS, SUBCATEGORY_NONE_MARKER } from '../filters'

type MovementFiltersProps = {
  /** The applied filters (the shared state of `@grana/transactions`). */
  filters: MovementFiltersState
  /**
   * Replace the applied filters. The panel calls it once, on «Ver N
   * movimientos», with its draft; a chip calls it with its transition.
   */
  onApply: (next: MovementFiltersState) => void
  /**
   * «Limpiar todo» of the chips row (account detail): clear the list's filters.
   * The panel's own «Limpiar todo» only resets its draft.
   */
  onClearAll: () => void
  /** The search, applied right away (debounced) — it lives outside the panel. */
  onSetQuery: (query: string) => void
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
    icon?: string | null
    color?: string | null
  }>
  /** Every subcategory of the catalog; the category choice drills into them. */
  subcategories?: Array<{
    id: string
    name: string
    category_id: string
    canonical_name: string
    user_id: string | null
  }>
  /** The account detail hides «Pagado con» (it is scoped to one account). */
  showAccountFilter?: boolean
  /**
   * The currency is the account's ARS | USD lens (the account detail of a
   * two-currency account): the lens next to the «Movimientos» title owns it, so
   * the panel does not offer it and it has no chip nor count.
   */
  currencyIsLens?: boolean
  /** Offer «Desde / Hasta» in the panel. */
  showDateRange?: boolean
  /** Offer «Recurrencia» (Actividad; the account detail has no recurrence lookup for its whole history). */
  showRecurrence?: boolean
  /**
   * Replaces the left side of the toolbar row. The account detail puts its
   * «Movimientos» title and ARS | USD lens here, so title and tools share one row.
   */
  leading?: ReactNode
  /**
   * `'expandable'` (default): search is an icon that turns the row into a
   * full-width field with «Cancelar» — the account detail, whose row also holds
   * its title. `'inline'`: the field is always in view and takes the width the
   * other controls leave, with a clear control and no «Cancelar» — Actividad.
   */
  searchMode?: 'inline' | 'expandable'
  /** Rendered after the icons (the account detail's «+ Agregar»). */
  trailing?: ReactNode
  /**
   * Actividad's quick chips (spec `activity`: «Los chips de Actividad son
   * atajos de los campos del panel»): which cards the person has and whether
   * there is a household. Absent: no chips (the account detail).
   */
  quickChips?: QuickChipContext
  /**
   * The «Actividad» field (Toda / Solo mía / Compartida) and its «Pagó».
   * `available` says whether the panel offers it (the person has a household);
   * a filter that arrived in the address still has its chip, so it can go.
   */
  sharedFilter?: {
    available: boolean
    /** The other member's name, for «Pagó: {nombre}». */
    otherName: string | null
  }
  /**
   * Reports the panel's draft, as it would be applied, every time it changes
   * while the panel is open — the host counts it for «Ver N movimientos».
   */
  onDraftChange?: (draft: MovementFiltersState) => void
  /**
   * How many movements the draft leaves: `null` while the count is on its way
   * («Ver movimientos»). Absent: the button always says «Ver movimientos».
   */
  draftCount?: number | null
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
 * MovementFilters — the toolbar of a movements list and its filter panel.
 *
 * Toolbar: the search (a field always in view, or an icon that expands —
 * `searchMode`), Actividad's quick chips, and the filters button with its
 * count. Below the phone width the chips go on a second line that scrolls
 * sideways; from `md` they sit on the search's line. Active panel filters with
 * no quick chip follow as removable text chips.
 *
 * The panel works on a DRAFT (spec `activity`): it copies the applied filters
 * when it opens, its controls edit the copy, «Ver N movimientos» hands the copy
 * to the list and closes, and closing any other way discards it. Which chips
 * exist, the count and every transition come from `@grana/transactions`, shared
 * with the native app; only the words and the markup are web's.
 *
 * Type scale (spec `activity`): phone 20 / 16 / 14 / 12, desktop 24 / 14 / 12 / 12
 * — `text-xl md:text-2xl` for the title, `text-base md:text-sm` for values,
 * `text-sm md:text-xs` for labels.
 */
export const MovementFilters = ({
  filters,
  onApply,
  onClearAll,
  onSetQuery,
  accounts,
  categories,
  subcategories = [],
  showAccountFilter = true,
  currencyIsLens = false,
  showDateRange = false,
  showRecurrence = false,
  leading,
  searchMode = 'expandable',
  trailing,
  quickChips: quickChipCtx,
  sharedFilter,
  onDraftChange,
  draftCount,
  disabled = false,
}: MovementFiltersProps) => {
  const t = useTranslations('transactions')
  const tRoot = useTranslations()
  const locale = useLocale()
  const today = todayISO()

  // System categories/subcategories render localized; user-owned keep their name.
  const categoryName = (c: { name: string; canonical_name: string; user_id: string | null }) =>
    translateCategoryLabel(c.name, c.canonical_name, c.user_id === null, tRoot) ?? c.name
  const subcategoryLabel = (s: { name: string; canonical_name: string; user_id: string | null }) =>
    translateSubcategoryLabel(s.name, s.canonical_name, s.user_id === null, tRoot) ?? s.name

  const [sheetOpen, setSheetOpen] = useState(false)
  const inlineSearch = searchMode === 'inline'
  const [searchOpen, setSearchOpen] = useState(filters.query.length > 0)
  const [search, setSearch] = useState(filters.query)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // The panel's draft. The money fields keep their TEXT while editing
  // (MoneyAmountInput is controlled; AGENTS.md forbids <input type="number"> for
  // money) and become numbers when the draft is reported or applied.
  const [draft, setDraft] = useState<MovementFiltersState>(filters)
  const [amountMinDraft, setAmountMinDraft] = useState('')
  const [amountMaxDraft, setAmountMaxDraft] = useState('')
  const [categoryOpen, setCategoryOpen] = useState(false)

  // The draft as it would be applied: what «Ver N movimientos» counts.
  const pending = useMemo(
    () =>
      normalizeFilters({
        // Everything marked in «Pagado con» is no filter (`collapsePaidWith`).
        ...collapsePaidWith(draft, accounts),
        // The search is not the panel's: keep the applied one.
        query: filters.query,
        amountMin: parseAmount(amountMinDraft),
        amountMax: parseAmount(amountMaxDraft),
      }),
    [draft, accounts, filters.query, amountMinDraft, amountMaxDraft],
  )
  useEffect(() => {
    if (sheetOpen) onDraftChange?.(pending)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, sheetOpen])

  // Mirror the applied search into the box when it changes from outside (the
  // empty state's clearing, a new arrival).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSearch(filters.query)
    if (filters.query.length > 0) setSearchOpen(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [filters.query])

  // Instant search: debounce the input, then apply it. It is outside the panel,
  // so it never waits for the panel's button.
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
    setSheetOpen(true)
  }

  // Closing without applying discards the draft.
  const dismissSheet = () => setSheetOpen(false)

  const applySheet = () => {
    setSheetOpen(false)
    onApply(pending)
  }

  // «Limpiar todo» of the panel resets the DRAFT and keeps the panel open: the
  // list changes only with «Ver N movimientos» (spec `activity`).
  const clearAllFromSheet = () => {
    setDraft((d) => clearSheetFilters(d, { currencyIsLens }))
    setAmountMinDraft('')
    setAmountMaxDraft('')
  }

  // Escape closes the panel like a tap outside: discarding — unless a popover
  // of the panel is open, which Escape closes first.
  useEffect(() => {
    if (!sheetOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) dismissSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen])

  // «Noviembre 2026» — same words as the native app's date chip.
  const monthName = (of: string) => {
    const [y, m] = of.split('-').map(Number)
    const name = new Date(y, m - 1, 1)
      .toLocaleDateString(locale === 'en' ? 'en-US' : 'es-AR', { month: 'long' })
      .replace('.', '')
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`
  }

  const surface = { currencyIsLens, showAccountFilter, quickChips: quickChipCtx }
  const count = activeFilterCount(filters, surface)
  const otherLabel = sharedFilter?.otherName || t('filters.paid_by_other_fallback')

  // «Pagado con»'s closed text: the shared summary, in this app's words.
  const paidWithText = (state: MovementFiltersState): { text: string; badge?: number } => {
    const summary = paidWithSummary(state, accounts)
    switch (summary.kind) {
      case 'all':
        return { text: t('filters.paid_with_all') }
      case 'allCards':
        return { text: t('filters.paid_with_all_cards') }
      case 'allAccounts':
        return { text: t('filters.paid_with_all_accounts') }
      case 'names': {
        // A complete section is named once, first: «Todas las cuentas, Visa y Amex».
        const whole =
          summary.whole === 'accounts'
            ? [t('filters.paid_with_all_accounts')]
            : summary.whole === 'cards'
              ? [t('filters.paid_with_all_cards')]
              : []
        return { text: joinNames([...whole, ...summary.names], t('filters.and')), badge: summary.count }
      }
    }
  }

  // The words of each text chip; which chips there are comes from the shared module.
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
        return paidWithText(filters).text
      case 'category': {
        const c = categories.find((x) => x.id === filters.categoryId)
        return c ? categoryName(c) : t('filters.category')
      }
      case 'subcategory': {
        const activeSub = subcategories.find((x) => x.id === filters.subcategoryId)
        return filters.subcategoryId === SUBCATEGORY_NONE_MARKER
          ? t('filters.no_subcategory')
          : activeSub
            ? subcategoryLabel(activeSub)
            : t('filters.subcategory')
      }
      case 'currency':
        return filters.currency ?? ''
      case 'recurring':
        return t('filters.recurrence_only')
      case 'sharedScope':
        return filters.sharedScope === 'mine' ? t('filters.activity_mine') : t('filters.activity_shared')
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

  // The quick chips: their drawing, name and colour. The names are also the
  // accessible label and the hover tooltip.
  const quickChipLook: Record<QuickChipKey, { label: string; draw: (on: boolean) => ReactNode }> = {
    out: { label: t('filters.chip_out'), draw: () => <ArrowUpRight size={16} strokeWidth={2.4} /> },
    in: {
      label: t('filters.chip_in'),
      draw: (on) => <ArrowDownLeft size={16} strokeWidth={2.4} className={on ? undefined : 'text-emerald'} />,
    },
    card: { label: t('filters.chip_card'), draw: () => <CreditCard size={16} /> },
    recurring: {
      label: t('filters.chip_recurring'),
      draw: (on) => <RotateCw size={15} strokeWidth={2.4} className={on ? undefined : 'text-account-indigo'} />,
    },
    usd: { label: t('filters.chip_usd'), draw: () => 'US$' },
    shared: {
      label: t('filters.chip_shared'),
      draw: (on) => <Users size={16} className={on ? undefined : 'text-slate'} />,
    },
  }
  const quickChipRow = quickChipCtx
    ? quickChips(filters, quickChipCtx).map((chip) => (
        <ToggleChip
          key={chip.key}
          pressed={chip.on}
          label={quickChipLook[chip.key].label}
          disabled={disabled}
          // Chips apply at once, without the panel's draft.
          onPressedChange={() => onApply(toggleQuickChip(filters, chip.key, quickChipCtx))}
        >
          {quickChipLook[chip.key].draw(chip.on)}
        </ToggleChip>
      ))
    : null

  const textChips = chips.map((chip) => (
    <button
      key={chip.key}
      type="button"
      onClick={chip.clear}
      disabled={disabled}
      className={`inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-muted/50 px-3 text-sm md:text-xs transition-colors ${
        disabled ? 'cursor-not-allowed opacity-60' : 'hover:bg-muted'
      }`}
    >
      {chip.label}
      <X size={12} />
    </button>
  ))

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

  const iconButtonCls =
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-text-muted hover:text-text hover:bg-muted/40 transition-colors'
  const iconButtonDisabledCls =
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-border bg-card text-text-soft opacity-60 cursor-not-allowed'

  // The search box: one markup for both modes. It takes every pixel the other
  // controls of its line leave (spec `activity`).
  const searchField = (sizeCls: string) => (
    <div className={`flex min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-border bg-card px-3 ${sizeCls}`}>
      <Search size={16} className="shrink-0 text-text-soft" />
      <input
        ref={searchInputRef}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('filters.search_placeholder')}
        aria-label={t('filters.search')}
        className="min-w-0 flex-1 bg-transparent text-sm md:text-xs outline-none placeholder:text-text-soft"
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

  const filtersButton = (
    <button
      type="button"
      onClick={openSheet}
      disabled={disabled}
      className={`${disabled ? iconButtonDisabledCls : iconButtonCls} relative`}
      aria-label={t('filters.filters_button')}
    >
      <SlidersHorizontal size={16} />
      {count > 0 && (
        <span className="absolute -top-1 -right-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-text px-1 text-[10px] font-semibold text-card">
          {count}
        </span>
      )}
    </button>
  )

  // ── Panel fields ──────────────────────────────────────────────────────────
  const labelCls = 'text-sm md:text-xs font-bold text-text'
  const fieldValueCls = 'text-base md:text-sm font-semibold'

  const draftCategory = categories.find((c) => c.id === draft.categoryId) ?? null
  const draftSubcategory = subcategories.find((s) => s.id === draft.subcategoryId) ?? null
  const categoryFieldText = draftCategory
    ? draft.subcategoryId
      ? `${categoryName(draftCategory)} › ${
          draft.subcategoryId === SUBCATEGORY_NONE_MARKER
            ? t('filters.no_subcategory')
            : draftSubcategory
              ? subcategoryLabel(draftSubcategory)
              : ''
        }`
      : categoryName(draftCategory)
    : t('filters.all_fem')

  const paidWithDraft = paidWithText(draft)
  const cards = accounts.filter((a) => a.type === 'credit')
  const ownAccounts = accounts.filter((a) => a.type !== 'credit')
  const accountOption = (a: MovementFiltersProps['accounts'][number]) => ({
    value: a.id,
    label: a.name,
    leading: a.avatar ? <AccountAvatar {...a.avatar} size="sm" /> : undefined,
  })

  const buttonLabel =
    draftCount === 0
      ? t('filters.see_none')
      : draftCount === 1
        ? t('filters.see_one')
        : draftCount != null
          ? t('filters.see_count', { count: draftCount.toLocaleString('es-AR') })
          : t('filters.see_pending')

  return (
    <div className="flex flex-col gap-3">
      {/* Top toolbar: the search is a field (inline) or an icon that expands. */}
      {inlineSearch ? (
        <>
          {/* Actividad. Phone: search + filters, chips on the next line.
              Desktop: search, chips and filters on one line. */}
          <div className="flex items-center gap-1.5">
            {searchField('h-9')}
            {quickChipRow && <div className="hidden shrink-0 items-center gap-1.5 md:flex">{quickChipRow}</div>}
            {filtersButton}
            {trailing}
          </div>
          {(quickChipRow || textChips.length > 0) && (
            <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [scrollbar-width:none]">
              {quickChipRow && <div className="flex shrink-0 items-center gap-1.5 md:hidden">{quickChipRow}</div>}
              {textChips}
            </div>
          )}
        </>
      ) : (
        <>
          {searchOpen ? (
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
                {filtersButton}
                {trailing}
              </div>
            </div>
          )}
          {textChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {textChips}
              <button
                type="button"
                onClick={onClearAll}
                disabled={disabled}
                className={`text-xs transition-colors ${
                  disabled ? 'cursor-not-allowed text-muted-foreground opacity-60' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {t('filters.clear_all')}
              </button>
            </div>
          )}
        </>
      )}

      {/* Filter panel: dim overlay + a bottom sheet on a phone, a panel from the
          right from `md`. Built with raw HTML on purpose — keeping it inside
          this component avoids a headless lib for one surface, and the panel
          shares the draft, accounts and categories with the toolbar above. */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-scrim md:items-stretch md:justify-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) dismissSheet()
          }}
          role="dialog"
          aria-modal="true"
          aria-label={t('filters.filters_button')}
        >
          <aside className="flex max-h-[94dvh] w-full flex-col rounded-t-2xl bg-card shadow-xl md:h-full md:max-h-none md:max-w-[440px] md:rounded-none">
            <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4 md:px-6 md:pt-5">
              <h2 className="text-xl font-bold tracking-tight md:text-2xl">{t('filters.filters_button')}</h2>
              <button
                type="button"
                onClick={dismissSheet}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-text-muted transition-colors hover:bg-muted/40 hover:text-text"
                aria-label={t('filters.close')}
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-5 pb-6 pt-2 md:gap-5 md:px-6 md:py-4">
              {/* 1. Fecha — two input-like fields, no label of their own. The
                  calendar only offers days that make sense: none after today
                  (AR financial date), Hasta never before Desde and Desde never
                  after Hasta. */}
              {showDateRange && (
                <div className="grid grid-cols-2 gap-2">
                  <DatePicker
                    id="f-date-from"
                    filterField
                    placeholder={t('filters.from')}
                    value={draft.dateFrom ?? ''}
                    max={draft.dateTo && draft.dateTo < today ? draft.dateTo : today}
                    className={`h-11 ${fieldValueCls}`}
                    onChange={(from) => setDraft((d) => ({ ...d, dateFrom: from || null }))}
                    onClear={() => setDraft((d) => ({ ...d, dateFrom: null }))}
                    clearLabel={t('filters.clear')}
                  />
                  <DatePicker
                    id="f-date-to"
                    filterField
                    placeholder={t('filters.to')}
                    value={draft.dateTo ?? ''}
                    min={draft.dateFrom ?? undefined}
                    max={today}
                    className={`h-11 ${fieldValueCls}`}
                    onChange={(to) => setDraft((d) => ({ ...d, dateTo: to || null }))}
                    onClear={() => setDraft((d) => ({ ...d, dateTo: null }))}
                    clearLabel={t('filters.clear')}
                  />
                </div>
              )}

              {/* 2. Tipo */}
              <div className="flex flex-col gap-1.5">
                <Label className={labelCls}>{t('filters.type')}</Label>
                <FilterSelect
                  ariaLabel={t('filters.type')}
                  allLabel={t('filters.all_masc')}
                  value={draft.type}
                  onChange={(v) => setDraft((d) => ({ ...d, type: v as MovementFiltersState['type'] }))}
                  options={MOVEMENT_TYPE_KEYS.map((value) => ({ value, label: t(`movement_kinds.${value}`) }))}
                />
              </div>

              {/* 3. Categoría — the movement form's choice: the name picks the
                  whole category, the arrow drills into its subcategories. */}
              <div className="flex flex-col gap-1.5">
                <Label className={labelCls}>{t('filters.category')}</Label>
                <RadixPopover.Root open={categoryOpen} onOpenChange={setCategoryOpen}>
                  <RadixPopover.Trigger asChild>
                    <button
                      type="button"
                      aria-label={t('filters.category')}
                      className="flex h-11 w-full items-center gap-2.5 rounded-[12px] border border-input bg-card px-3 text-left transition-colors hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {draftCategory && <CategoryGlyph category={toGlyphCategory(draftCategory)} size="sm" />}
                      <span
                        // Size and weight apart: `font-semibold` and `font-normal` on one
                        // element resolve by stylesheet order, not by the order here.
                        className={`min-w-0 flex-1 truncate text-base md:text-sm ${draftCategory ? 'font-semibold text-text' : 'text-text-soft'}`}
                      >
                        {categoryFieldText}
                      </span>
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
                      <CategoryDrillPicker
                        categories={categories.map((c) => ({
                          id: c.id,
                          label: categoryName(c),
                          leading: <CategoryGlyph category={toGlyphCategory(c)} size="sm" />,
                          badges:
                            c.household_id != null
                              ? [{ label: tRoot('settings.categories.household_badge'), tone: 'household' as const }]
                              : [],
                          subcategories: [
                            ...subcategories
                              .filter((s) => s.category_id === c.id)
                              .map((s) => ({ id: s.id, label: subcategoryLabel(s) })),
                          ],
                        })).map((c) =>
                          // «Sin subcategoría» closes every drillable list.
                          c.subcategories.length > 0
                            ? {
                                ...c,
                                subcategories: [
                                  ...c.subcategories,
                                  { id: SUBCATEGORY_NONE_MARKER, label: t('filters.no_subcategory') },
                                ],
                              }
                            : c,
                        )}
                        categoryId={draft.categoryId}
                        subcategoryId={draft.subcategoryId}
                        onPick={(catId, subId) => {
                          setDraft((d) => setSubcategory(setCategory(d, catId), subId))
                          setCategoryOpen(false)
                        }}
                        wholeCategoryLabel={tRoot('transactions.drawer.whole_category')}
                        drillLabel={(category) => tRoot('transactions.form.category_drill', { category })}
                        header={
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((d) => setCategory(d, null))
                              setCategoryOpen(false)
                            }}
                            className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-sm text-text-muted transition-colors hover:bg-page"
                          >
                            {t('filters.all_fem')}
                          </button>
                        }
                      />
                    </RadixPopover.Content>
                  </RadixPopover.Portal>
                </RadixPopover.Root>
              </div>

              {/* 4. Pagado con — only with two or more accounts and cards. */}
              {showAccountFilter && offersPaidWith(accounts) && (
                <div className="flex flex-col gap-1.5">
                  <Label className={labelCls}>{t('filters.paid_with')}</Label>
                  <MultiSelect
                    value={draft.accountIds}
                    onValueChange={(ids) => setDraft((d) => setAccountIds(d, ids))}
                    sections={[
                      ...(ownAccounts.length
                        ? [{ title: t('filters.section_accounts'), options: ownAccounts.map(accountOption) }]
                        : []),
                      ...(cards.length ? [{ title: t('filters.section_cards'), options: cards.map(accountOption) }] : []),
                    ]}
                    summary={paidWithDraft.text}
                    badge={paidWithDraft.badge}
                    selectAllLabel={t('filters.select_all')}
                    clearAllLabel={t('filters.clear_section')}
                    ariaLabel={t('filters.paid_with')}
                  />
                </div>
              )}

              {/* 5. Moneda — none chosen does not filter; tapping the chosen one clears it. */}
              {!currencyIsLens && (
                <div className="flex flex-col gap-1.5">
                  <Label className={labelCls}>{t('filters.currency')}</Label>
                  <Segmented
                    value={draft.currency ?? ''}
                    activeTone="slate"
                    shape="soft"
                    allowDeselect
                    options={[
                      { value: 'ARS', label: 'ARS' },
                      { value: 'USD', label: 'USD' },
                    ]}
                    onValueChange={(v) =>
                      setDraft((d) => ({ ...d, currency: v === 'ARS' || v === 'USD' ? v : null }))
                    }
                    ariaLabel={t('filters.currency')}
                  />
                </div>
              )}

              {/* 6. Monto */}
              <div className="flex flex-col gap-1.5">
                <Label className={labelCls}>{t('filters.amount')}</Label>
                <div className="grid grid-cols-2 gap-2">
                  <MoneyAmountInput
                    id="f-amount-min"
                    aria-label={t('filters.amount_min')}
                    placeholder={t('filters.amount_min_short')}
                    value={amountMinDraft}
                    onChange={setAmountMinDraft}
                    className={`flex h-11 w-full rounded-[var(--radius-md)] border border-border bg-card px-3 py-2 ${fieldValueCls} text-text transition-colors duration-[var(--duration-fast)] placeholder:font-normal placeholder:text-text-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                  />
                  <MoneyAmountInput
                    id="f-amount-max"
                    aria-label={t('filters.amount_max')}
                    placeholder={t('filters.amount_max_short')}
                    value={amountMaxDraft}
                    onChange={setAmountMaxDraft}
                    className={`flex h-11 w-full rounded-[var(--radius-md)] border border-border bg-card px-3 py-2 ${fieldValueCls} text-text transition-colors duration-[var(--duration-fast)] placeholder:font-normal placeholder:text-text-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                  />
                </div>
              </div>

              {/* 7. Recurrencia */}
              {showRecurrence && (
                <div className="flex flex-col gap-1.5">
                  <Label className={labelCls}>{t('filters.recurrence')}</Label>
                  <Segmented
                    value={draft.recurringOnly ? 'only' : 'all'}
                    activeTone="slate"
                    shape="soft"
                    neutralValue="all"
                    options={[
                      { value: 'all', label: t('filters.all_masc') },
                      { value: 'only', label: t('filters.recurrence_only') },
                    ]}
                    onValueChange={(v) => setDraft((d) => ({ ...d, recurringOnly: v === 'only' }))}
                    ariaLabel={t('filters.recurrence')}
                  />
                </div>
              )}

              {/* 8. Actividad + Pagó — only with a household. */}
              {sharedFilter?.available && (
                <div className="flex flex-col gap-1.5">
                  <Label className={labelCls}>{t('filters.activity')}</Label>
                  <Segmented
                    value={draft.sharedScope}
                    activeTone="slate"
                    shape="soft"
                    neutralValue="all"
                    options={[
                      { value: 'all', label: t('filters.activity_all') },
                      { value: 'mine', label: t('filters.activity_mine') },
                      { value: 'shared', label: t('filters.activity_shared') },
                    ]}
                    onValueChange={(v) => setDraft((d) => setSharedScope(d, v as SharedScope))}
                    ariaLabel={t('filters.activity')}
                  />
                  {draft.sharedScope === 'shared' && (
                    <div className="mt-1 flex items-center gap-3">
                      <span className="shrink-0 text-sm font-semibold text-text-muted md:text-xs">
                        {t('filters.paid_by')}
                      </span>
                      {/* Full size, like the selectors above (Actividad mockups):
                          only the label sits beside it instead of on top. */}
                      <Segmented
                        value={draft.paidBy ?? 'all'}
                        activeTone="slate"
                        shape="soft"
                        neutralValue="all"
                        className="flex-1"
                        options={[
                          { value: 'all', label: t('filters.all_masc') },
                          { value: 'me', label: t('filters.paid_by_me') },
                          { value: 'other', label: otherLabel },
                        ]}
                        onValueChange={(v) =>
                          setDraft((d) => setPaidBy(d, v === 'me' || v === 'other' ? v : null))
                        }
                        ariaLabel={t('filters.paid_by')}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-border-soft px-5 py-3 md:px-6 md:py-4">
              <button
                type="button"
                onClick={clearAllFromSheet}
                className="h-11 flex-1 rounded-[12px] border border-border bg-card text-base font-semibold text-text transition-colors hover:bg-muted/40 md:text-sm"
              >
                {t('filters.clear_all')}
              </button>
              <button
                type="button"
                onClick={applySheet}
                disabled={draftCount === 0}
                className="h-11 flex-[1.4] rounded-[12px] bg-emerald text-base font-semibold text-white transition-colors hover:bg-emerald-deep disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
              >
                {buttonLabel}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
