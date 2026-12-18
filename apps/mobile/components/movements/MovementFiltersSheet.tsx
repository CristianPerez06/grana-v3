import { useEffect, useMemo, useState } from 'react'
import { Dimensions, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import { parseMoneyInput } from '@grana/validation'
import {
  clearSheetFilters,
  collapsePaidWith,
  MOVEMENT_TYPE_KEYS,
  normalizeFilters,
  offersPaidWith,
  setAccountIds,
  setCategory,
  setPaidBy,
  setSharedScope,
  setSubcategory,
  SUBCATEGORY_NONE_MARKER,
  type MovementFiltersState,
  type MovementFilterOptions,
  type MovementTypeFilter,
  type SharedScope,
} from '@grana/transactions'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { paidWithText } from '../../lib/transactions/filter-chips'
import { MoneyAmountInput } from '../ui/MoneyAmountInput'
import { DateField } from '../ui/DateField'
import { AccountAvatar } from '../ui/AccountAvatar'
import { MultiSelect } from '../ui/MultiSelect'
import { Segmented } from '../ui/Segmented'
import { SelectField, SheetRow } from '../ui/SelectField'
import { SelectSheet } from '../ui/SelectSheet'
import { FormSheetBody } from '../layout/FormSheetBody'
import { CategoryDrillPicker } from '../transactions/CategoryDrillPicker'
import { CategoryGlyph, toGlyphCategory } from '../transactions/CategoryGlyph'

type Props = {
  visible: boolean
  onClose: () => void
  filters: MovementFiltersState
  onApply: (next: MovementFiltersState) => void
  /** Filter option catalog (`getMovementFilterOptions`), shared with web. */
  options: MovementFilterOptions | undefined
  /**
   * The account detail hides «Pagado con» — it is already scoped to one
   * account. Mirror of web's `showAccountFilter`. Even when true, the field only
   * renders with two or more accounts (`offersPaidWith`).
   */
  showAccountFilter?: boolean
  /**
   * Hide the currency. The account detail of a two-currency account does: its
   * ARS | USD lens next to the «Movimientos» title owns the currency, so the
   * sheet neither offers it nor clears it. Mirror of web's `currencyIsLens`.
   */
  showCurrencyFilter?: boolean
  /** Offer «Desde / Hasta». Mirror of web's `showDateRange`. */
  showDateRange?: boolean
  /** Offer «Recurrencia» (Actividad). Mirror of web's `showRecurrence`. */
  showRecurrence?: boolean
  /**
   * The «Actividad» field (Toda / Solo mía / Compartida) and its «Pagó». Only
   * Actividad passes it; `available` is whether the person has a household.
   */
  sharedFilter?: { available: boolean; otherName: string | null }
  /** Reports the draft, as it would be applied, while the sheet is open. */
  onDraftChange?: (draft: MovementFiltersState) => void
  /**
   * How many movements the draft leaves: `null` while it is on its way
   * («Ver movimientos»). Absent: the button always says «Ver movimientos».
   */
  draftCount?: number | null
}

// Cap for the scrolling body. A ScrollView inside an auto-height panel sizes
// itself to its content, so a percentage cap on the PANEL only clips it — the
// scroller still thinks its viewport is as tall as everything inside it and
// there is nothing left to scroll. The bound has to land on the scroller, in
// real pixels, exactly as `SelectSheet` caps its list.
const BODY_MAX_HEIGHT = Math.round(Dimensions.get('window').height * 0.72)

// Breathing room below the footer, on top of the OS inset — the home-indicator
// inset is 0 on Android phones with button navigation, so the inset alone can
// leave the footer flush against the screen edge.
const BOTTOM_SPACING = 12

/** A field's label: 14 bold, below its content's 16 semi-bold (spec `activity`). */
function FieldLabel({ children }: { children: string }) {
  return <Text className="text-sm font-bold text-text-muted">{children}</Text>
}

/** An empty field's text: the value's size (16), regular and soft, like «Desde». */
function EmptyValue({ children }: { children: string }) {
  return (
    <Text numberOfLines={1} className="text-base text-text-soft">
      {children}
    </Text>
  )
}

/** Money text → number, or null when empty or not a number. */
const parseAmount = (raw: string): number | null => {
  if (!raw.trim()) return null
  const n = parseMoneyInput(raw, { allowNegative: true })
  return Number.isFinite(n) ? n : null
}

// Bottom-of-screen filters form for the movements lists — shared by the global
// Actividad feed and the account detail; mirror of web's panel through the same
// rules of `@grana/transactions` (spec `activity`). Holds a local DRAFT: nothing
// reaches the list until «Ver N movimientos»; closing any other way discards it;
// «Limpiar todo» resets the draft and keeps the sheet open. The search is owned by
// the toolbar and survives both.
//
// The sheet is agnostic about HOW the result is applied: the feed projects it to
// `MovementFilters` and lets the RPC filter, the account detail filters its
// loaded history in memory.
export function MovementFiltersSheet({
  visible,
  onClose,
  filters,
  onApply,
  options,
  showAccountFilter = true,
  showCurrencyFilter = true,
  showDateRange = false,
  showRecurrence = false,
  sharedFilter,
  onDraftChange,
  draftCount,
}: Props) {
  const t = useT()
  const insets = useSafeAreaInsets()
  // The calendar's upper bound: the AR financial date, never the device clock.
  const today = formatDateISO(getTodayAR())

  const [draft, setDraft] = useState<MovementFiltersState>(filters)
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
  const [typeOpen, setTypeOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)

  // The sheet stays mounted so the slide-out animation survives, which means the
  // draft's initializers only ever run once. Re-seed them from the committed
  // filters each time it opens, or a draft abandoned without applying would
  // still be sitting there on the next open.
  useEffect(() => {
    if (!visible) return
    /* eslint-disable react-hooks/set-state-in-effect -- re-seeding the draft on open is the point */
    setDraft(filters)
    setAmountMin(filters.amountMin != null ? String(filters.amountMin) : '')
    setAmountMax(filters.amountMax != null ? String(filters.amountMax) : '')
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  // The draft as it would be applied: what «Ver N movimientos» counts.
  const pending = useMemo(
    () =>
      normalizeFilters({
        // Everything marked in «Pagado con» is no filter (`collapsePaidWith`).
        ...collapsePaidWith(draft, options?.accounts ?? []),
        // The search is not the sheet's: keep the applied one.
        query: filters.query,
        amountMin: parseAmount(amountMin),
        amountMax: parseAmount(amountMax),
        ...(showDateRange ? {} : { dateFrom: filters.dateFrom, dateTo: filters.dateTo }),
      }),
    [draft, options?.accounts, filters.query, filters.dateFrom, filters.dateTo, amountMin, amountMax, showDateRange],
  )
  useEffect(() => {
    if (visible) onDraftChange?.(pending)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, visible])

  const accounts = options?.accounts ?? []
  const categories = options?.categories ?? []
  const subcategories = options?.subcategories ?? []

  // System categories translate via `categories.{canonical}`; user ones use their
  // own name. Same rule as `resolveCategoryLabel`, over the catalog row shape.
  const categoryName = (c: MovementFilterOptions['categories'][number]) =>
    c.user_id === null && c.household_id == null ? t(`categories.${c.canonical_name}`) : c.name
  const subcategoryName = (s: MovementFilterOptions['subcategories'][number]) =>
    s.user_id === null ? t(`subcategories.${s.canonical_name}`) : s.name

  const draftCategory = categories.find((c) => c.id === draft.categoryId) ?? null
  const draftSubcategory = subcategories.find((s) => s.id === draft.subcategoryId) ?? null
  const categoryText = draftCategory
    ? draft.subcategoryId
      ? `${categoryName(draftCategory)} › ${
          draft.subcategoryId === SUBCATEGORY_NONE_MARKER
            ? t('transactions.filters.no_subcategory')
            : draftSubcategory
              ? subcategoryName(draftSubcategory)
              : ''
        }`
      : categoryName(draftCategory)
    : null

  const ownAccounts = accounts.filter((a) => a.type !== 'credit')
  const cards = accounts.filter((a) => a.type === 'credit')
  const accountOption = (a: MovementFilterOptions['accounts'][number]) => ({
    value: a.id,
    label: a.name,
    leading: <AccountAvatar {...a.avatar} size="sm" />,
  })
  const paidWith = paidWithText(draft, accounts, t)
  const otherLabel = sharedFilter?.otherName || t('transactions.filters.paid_by_other_fallback')

  const apply = () => {
    onApply(pending)
    onClose()
  }

  // Resets the DRAFT and keeps the sheet open: the list changes only with «Ver
  // N movimientos». Where the currency is the account's lens, the sheet does
  // not offer it and does not clear it.
  const clearAll = () => {
    setDraft((d) => clearSheetFilters(d, { currencyIsLens: !showCurrencyFilter }))
    setAmountMin('')
    setAmountMax('')
  }

  const buttonLabel =
    draftCount === 0
      ? t('transactions.filters.see_none')
      : draftCount === 1
        ? t('transactions.filters.see_one')
        : draftCount != null
          ? t('transactions.filters.see_count', { count: draftCount.toLocaleString('es-AR') })
          : t('transactions.filters.see_pending')

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      transparent
      animationType="slide"
      // Edge-to-edge like the main window, so the keyboard height the root
      // provider reports lines up with this window's geometry.
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* No `KeyboardProvider` here: the root one tracks the keyboard inside
          this window, and a second one left it paused after closing (#166). */}
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        {/* The scrim is a SIBLING behind the panel, not an ancestor of it (see
            AGENTS.md, «A scrim never wraps a scrolling overlay body»). */}
        <Pressable
          onPress={onClose}
          accessibilityLabel={t('transactions.filters.close')}
          className="bg-scrim"
          style={StyleSheet.absoluteFill}
        />
        {/* The panel hugs its content: the height bound lives on the scrolling
            body below, so a short sheet stays short and a long one scrolls. */}
        <View className="overflow-hidden rounded-t-2xl bg-card">
          <View className="flex-row items-center justify-between px-5 pb-2 pt-4">
            <Text className="text-xl font-bold text-text">
              {t('transactions.filters.filters_button')}
            </Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('transactions.filters.close')}
              hitSlop={10}
              className="h-9 w-9 items-center justify-center"
            >
              <X size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          <FormSheetBody maxHeight={BODY_MAX_HEIGHT} contentClassName="gap-3 px-5 pb-1 pt-1">
            {/* 1. Fecha — two input-like fields, no label of their own. The
                calendar only offers days that make sense, same as web: none
                after today (AR financial date), Hasta never before Desde and
                Desde never after Hasta. */}
            {showDateRange && (
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <DateField
                    filterField
                    value={draft.dateFrom ?? ''}
                    max={draft.dateTo && draft.dateTo < today ? draft.dateTo : today}
                    onChange={(from) => setDraft((d) => ({ ...d, dateFrom: from || null }))}
                    placeholder={t('transactions.filters.from')}
                  />
                </View>
                <View className="flex-1">
                  <DateField
                    filterField
                    value={draft.dateTo ?? ''}
                    min={draft.dateFrom || undefined}
                    max={today}
                    onChange={(to) => setDraft((d) => ({ ...d, dateTo: to || null }))}
                    placeholder={t('transactions.filters.to')}
                  />
                </View>
              </View>
            )}

            {/* 2. Tipo */}
            <View className="gap-1.5">
              <FieldLabel>{t('transactions.filters.type')}</FieldLabel>
              <SelectField
                placeholder={t('transactions.filters.all_masc')}
                value={
                  draft.type ? (
                    <Text className="text-base font-semibold text-text">
                      {t(`transactions.movement_kinds.${draft.type}`)}
                    </Text>
                  ) : (
                    // The panel's empty fields read at the value's size (16),
                    // regular: «Desde», «Todas» and «Mínimo» look the same.
                    <EmptyValue>{t('transactions.filters.all_masc')}</EmptyValue>
                  )
                }
                onPress={() => setTypeOpen(true)}
              />
            </View>

            {/* 3. Categoría — the movement form's choice: the row picks the
                whole category, the chevron drills into its subcategories. */}
            <View className="gap-1.5">
              <FieldLabel>{t('transactions.filters.category')}</FieldLabel>
              <SelectField
                placeholder={t('transactions.filters.all_fem')}
                value={
                  draftCategory ? (
                    <View className="flex-row items-center gap-2.5">
                      <CategoryGlyph category={toGlyphCategory(draftCategory)} size="sm" />
                      <Text numberOfLines={1} className="flex-1 text-base font-semibold text-text">
                        {categoryText}
                      </Text>
                    </View>
                  ) : (
                    <EmptyValue>{t('transactions.filters.all_fem')}</EmptyValue>
                  )
                }
                onPress={() => setCategoryOpen(true)}
              />
            </View>

            {/* 4. Pagado con — only with two or more accounts and cards. */}
            {showAccountFilter && offersPaidWith(accounts) && (
              <View className="gap-1.5">
                <FieldLabel>{t('transactions.filters.paid_with')}</FieldLabel>
                <MultiSelect
                  value={draft.accountIds}
                  onValueChange={(ids) => setDraft((d) => setAccountIds(d, ids))}
                  sections={[
                    ...(ownAccounts.length
                      ? [{ title: t('transactions.filters.section_accounts'), options: ownAccounts.map(accountOption) }]
                      : []),
                    ...(cards.length
                      ? [{ title: t('transactions.filters.section_cards'), options: cards.map(accountOption) }]
                      : []),
                  ]}
                  summary={paidWith.text}
                  badge={paidWith.badge}
                  selectAllLabel={t('transactions.filters.select_all')}
                  clearAllLabel={t('transactions.filters.clear_section')}
                  ariaLabel={t('transactions.filters.paid_with')}
                />
              </View>
            )}

            {/* 5. Moneda — none chosen does not filter; tapping the chosen one clears it. */}
            {showCurrencyFilter && (
              <View className="gap-1.5">
                <FieldLabel>{t('transactions.filters.currency')}</FieldLabel>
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
                  ariaLabel={t('transactions.filters.currency')}
                />
              </View>
            )}

            {/* 6. Monto */}
            <View className="gap-1.5">
              <FieldLabel>{t('transactions.filters.amount')}</FieldLabel>
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <MoneyAmountInput
                    value={amountMin}
                    onChangeText={setAmountMin}
                    placeholder={t('transactions.filters.amount_min_short')}
                    textSize="base"
                    accessibilityLabel={t('transactions.filters.amount_min')}
                  />
                </View>
                <View className="flex-1">
                  <MoneyAmountInput
                    value={amountMax}
                    onChangeText={setAmountMax}
                    placeholder={t('transactions.filters.amount_max_short')}
                    textSize="base"
                    accessibilityLabel={t('transactions.filters.amount_max')}
                  />
                </View>
              </View>
            </View>

            {/* 7. Recurrencia */}
            {showRecurrence && (
              <View className="gap-1.5">
                <FieldLabel>{t('transactions.filters.recurrence')}</FieldLabel>
                <Segmented
                  value={draft.recurringOnly ? 'only' : 'all'}
                  activeTone="slate"
                  shape="soft"
                  neutralValue="all"
                  options={[
                    { value: 'all', label: t('transactions.filters.all_masc') },
                    { value: 'only', label: t('transactions.filters.recurrence_only') },
                  ]}
                  onValueChange={(v) => setDraft((d) => ({ ...d, recurringOnly: v === 'only' }))}
                  ariaLabel={t('transactions.filters.recurrence')}
                />
              </View>
            )}

            {/* 8. Actividad + Pagó — only with a household. */}
            {sharedFilter?.available && (
              <View className="gap-1.5">
                <FieldLabel>{t('transactions.filters.activity')}</FieldLabel>
                <Segmented
                  value={draft.sharedScope}
                  activeTone="slate"
                  shape="soft"
                  neutralValue="all"
                  options={[
                    { value: 'all', label: t('transactions.filters.activity_all') },
                    { value: 'mine', label: t('transactions.filters.activity_mine') },
                    { value: 'shared', label: t('transactions.filters.activity_shared') },
                  ]}
                  onValueChange={(v) => setDraft((d) => setSharedScope(d, v as SharedScope))}
                  ariaLabel={t('transactions.filters.activity')}
                />
                {draft.sharedScope === 'shared' && (
                  <View className="mt-1 flex-row items-center gap-3">
                    <Text className="text-sm font-semibold text-text-muted">
                      {t('transactions.filters.paid_by')}
                    </Text>
                    {/* Full size, like the selectors above (Actividad mockups):
                        only the label sits beside it instead of on top. */}
                    <View className="flex-1">
                      <Segmented
                        value={draft.paidBy ?? 'all'}
                        activeTone="slate"
                        shape="soft"
                        neutralValue="all"
                        options={[
                          { value: 'all', label: t('transactions.filters.all_masc') },
                          { value: 'me', label: t('transactions.filters.paid_by_me') },
                          { value: 'other', label: otherLabel },
                        ]}
                        onValueChange={(v) =>
                          setDraft((d) => setPaidBy(d, v === 'me' || v === 'other' ? v : null))
                        }
                        ariaLabel={t('transactions.filters.paid_by')}
                      />
                    </View>
                  </View>
                )}
              </View>
            )}
            {/* Room below the last field, so it does not sit flush against the
                footer's border. A spacer and not padding on the content
                container (AGENTS.md: NativeWind maps the content class onto
                `contentContainerStyle`). */}
            <View className="h-2" />
          </FormSheetBody>

          {/* Footer — outside the scroller, always in view. */}
          <View
            className="flex-row items-center gap-2 border-t border-border-soft px-5 pt-3"
            style={{ paddingBottom: insets.bottom + BOTTOM_SPACING }}
          >
            <Pressable
              onPress={clearAll}
              accessibilityRole="button"
              className="h-11 flex-1 items-center justify-center rounded-xl border border-border bg-card"
            >
              <Text className="text-base font-semibold text-text">
                {t('transactions.filters.clear_all')}
              </Text>
            </Pressable>
            <Pressable
              onPress={apply}
              disabled={draftCount === 0}
              accessibilityRole="button"
              accessibilityState={{ disabled: draftCount === 0 }}
              className={`h-11 items-center justify-center rounded-xl bg-emerald ${
                draftCount === 0 ? 'opacity-50' : ''
              }`}
              style={{ flex: 1.4 }}
            >
              <Text className="text-base font-semibold text-white">{buttonLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <SelectSheet<MovementTypeFilter | null>
        visible={typeOpen}
        onClose={() => setTypeOpen(false)}
        title={t('transactions.filters.type')}
        items={[null, ...MOVEMENT_TYPE_KEYS]}
        keyExtractor={(item) => item ?? 'all'}
        renderRow={(item) => (
          <SheetRow
            primary={
              item ? t(`transactions.movement_kinds.${item}`) : t('transactions.filters.all_masc')
            }
            selected={draft.type === item}
            onPress={() => {
              setDraft((d) => ({ ...d, type: item }))
              setTypeOpen(false)
            }}
          />
        )}
      />

      <CategoryDrillPicker
        visible={categoryOpen}
        onClose={() => setCategoryOpen(false)}
        title={t('transactions.filters.category')}
        categories={categories.map((c) => {
          const subs = subcategories
            .filter((s) => s.category_id === c.id)
            .map((s) => ({ id: s.id, label: subcategoryName(s) }))
          return {
            id: c.id,
            label: categoryName(c),
            leading: <CategoryGlyph category={toGlyphCategory(c)} size="sm" />,
            badges:
              c.household_id != null
                ? [{ label: t('settings.categories.household_badge'), tone: 'household' as const }]
                : [],
            // «Sin subcategoría» closes every drillable list.
            subcategories: subs.length
              ? [...subs, { id: SUBCATEGORY_NONE_MARKER, label: t('transactions.filters.no_subcategory') }]
              : [],
          }
        })}
        categoryId={draft.categoryId}
        subcategoryId={draft.subcategoryId}
        onPick={(catId, subId) => setDraft((d) => setSubcategory(setCategory(d, catId), subId))}
        wholeCategoryLabel={t('transactions.drawer.whole_category')}
        drillLabel={(category) => t('transactions.form.category_drill', { category })}
        header={
          <SheetRow
            primary={t('transactions.filters.all_fem')}
            selected={draft.categoryId === null}
            onPress={() => {
              setDraft((d) => setCategory(d, null))
              setCategoryOpen(false)
            }}
          />
        }
      />
    </Modal>
  )
}
