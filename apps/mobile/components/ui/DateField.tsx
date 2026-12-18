import { useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import { Calendar } from 'lucide-react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { useLocale, useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { BottomSheet } from './BottomSheet'

type Props = {
  /** Date-only ISO string (`YYYY-MM-DD`), or `''` when empty. */
  value: string
  onChange: (iso: string) => void
  placeholder?: string
  invalid?: boolean
  /**
   * Controlled open state. Pass together with `onOpenChange` to let a parent
   * own whether the picker is shown — used to keep sibling pickers (e.g. Cierre
   * / Vencimiento) mutually exclusive so opening one closes the other. Omit both
   * for the standalone, self-managed behavior.
   */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /**
   * Borderless trigger (leading calendar icon + text, no pill) for use inside a
   * grouped field card row. Omit for the standalone bordered field.
   */
  bare?: boolean
  /**
   * Earliest / latest selectable day (`YYYY-MM-DD`), same names as web's
   * `DatePicker`. Days outside are disabled by the OS picker itself, never
   * accepted and corrected afterwards. How they look is the platform's: the iOS
   * spinner shows them dimmed and rolls back to the nearest valid day, the
   * Android dialog does not let them be tapped — an allowed divergence (OS date
   * picker) under the Web↔Mobile policy.
   */
  min?: string
  max?: string
  /**
   * The filter panel's look (spec `activity`): calendar icon on the left and the
   * day as «1 dic 2026», in the panel's 16 semi-bold. Mirror of web's
   * `DatePicker filterField`.
   */
  filterField?: boolean
}

// «1 dic 2026» from a hand-rolled table: Hermes has no full `Intl` (same
// approach as MovementList's day headers).
const MONTHS_SHORT: Record<'es' | 'en', readonly string[]> = {
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
}
const shortDay = (iso: string, locale: 'es' | 'en'): string => {
  const [y, m, d] = iso.split('-').map(Number)
  return locale === 'en' ? `${MONTHS_SHORT.en[m - 1]} ${d}, ${y}` : `${d} ${MONTHS_SHORT.es[m - 1]} ${y}`
}

// `YYYY-MM-DD` ⇄ Date using LOCAL components so a date-only value never shifts a
// day across timezones (parsing the ISO string directly would treat it as UTC).
function isoToDate(iso: string): Date {
  if (!iso) return new Date()
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 12, 0, 0)
}

function dateToISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Native date field: a tappable trigger that opens the platform DateTimePicker
// and emits `YYYY-MM-DD`. Reusable across forms (cards, recurrences, movement
// form, reimbursements).
//
// The picker is ALWAYS presented over the layout, never inside it: the trigger
// keeps its size while open, so a host that puts something next to the field
// (the Hoy/Ayer chips of the movement form) never shifts. On iOS that means the
// spinner lives in a `BottomSheet` — the same surface the account/category
// pickers use via `Popover`/`SelectSheet`; on Android the OS dialog is already
// modal and renders outside the tree, so it stays as-is. That per-platform
// placement split is an allowed divergence under the Web↔Mobile policy.
//
// The value commits live as the spinner moves (unchanged from the in-flow
// version), so the sheet's only affordance is "close" — there is no cancel that
// reverts. The header echoes the selection because the scrim covers the trigger.
export function DateField({
  value,
  onChange,
  placeholder,
  invalid,
  open,
  onOpenChange,
  bare,
  min,
  max,
  filterField = false,
}: Props) {
  const t = useT()
  const locale = useLocale()
  const [internalShow, setInternalShow] = useState(false)

  // Controlled when the parent supplies both `open` and `onOpenChange`; else the
  // field manages its own visibility.
  const controlled = open !== undefined && onOpenChange !== undefined
  const show = controlled ? open : internalShow
  const setShow = (next: boolean) => {
    if (controlled) onOpenChange(next)
    else setInternalShow(next)
  }

  const display = value
    ? isoToDate(value).toLocaleDateString(locale === 'en' ? 'en-US' : 'es-AR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : (placeholder ?? t('common.pick_date'))

  // The picker's own listeners (datetimepicker 9.1 deprecates `onChange`):
  // `onValueChange` only fires with a picked day, `onDismiss` when the person
  // closes without picking. The Android dialog closes itself either way, so the
  // field mirrors that; the iOS sheet stays open until «Cerrar».
  const handleValueChange = (_event: unknown, selected: Date) => {
    if (Platform.OS === 'android') setShow(false)
    onChange(dateToISO(selected))
  }
  const handleDismiss = () => {
    if (Platform.OS === 'android') setShow(false)
  }

  const borderClass = invalid ? 'border-error' : 'border-border'
  const minimumDate = min ? isoToDate(min) : undefined
  const maximumDate = max ? isoToDate(max) : undefined

  return (
    <View className="flex-col">
      {filterField ? (
        <Pressable
          onPress={() => setShow(!show)}
          accessibilityRole="button"
          accessibilityLabel={placeholder}
          className={`h-11 w-full flex-row items-center gap-2 rounded-xl border bg-card px-3 ${borderClass}`}
        >
          <Calendar size={16} color={colors.textMuted} />
          <Text
            numberOfLines={1}
            className={`flex-1 text-base ${value ? 'font-semibold text-text' : 'text-text-soft'}`}
          >
            {value ? shortDay(value, locale === 'en' ? 'en' : 'es') : (placeholder ?? t('common.pick_date'))}
          </Text>
        </Pressable>
      ) : bare ? (
        <Pressable
          onPress={() => setShow(!show)}
          accessibilityRole="button"
          className="flex-row items-center gap-2"
        >
          <Calendar size={18} color={colors.textMuted} />
          {/* `leading-[1.5]` explícito: en web este texto hereda el 1.5 del preflight
              de Tailwind y en RN caía en el ~1.2 de la fuente, así que la fila de
              la fecha medía menos que la misma fila en web. */}
          <Text
            className={`text-[13px] font-semibold leading-[1.5] ${value ? 'text-text' : 'text-text-soft'}`}
          >
            {display}
          </Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => setShow(!show)}
          className={`h-11 w-full justify-center rounded-lg border bg-card px-3 ${borderClass}`}
        >
          <Text className={`text-sm ${value ? 'text-text' : 'text-text-soft'}`}>{display}</Text>
        </Pressable>
      )}

      {Platform.OS === 'ios' ? (
        <BottomSheet
          visible={show}
          onClose={() => setShow(false)}
          ariaLabel={t('common.pick_date')}
        >
          <View className="flex-row items-center justify-between border-b border-border px-5 pb-3 pt-1">
            <View className="flex-col">
              <Text className="text-lg font-semibold text-text">{t('common.pick_date')}</Text>
              {!!value && (
                <Text className="text-[13px] tabular-nums text-text-muted">{display}</Text>
              )}
            </View>
            <Pressable onPress={() => setShow(false)} accessibilityRole="button">
              <Text className="text-sm font-medium text-emerald">{t('common.close')}</Text>
            </Pressable>
          </View>

          <View className="px-5 pt-1">
            <DateTimePicker
              value={isoToDate(value)}
              mode="date"
              display="spinner"
              minimumDate={minimumDate}
              maximumDate={maximumDate}
              onValueChange={handleValueChange}
              onDismiss={handleDismiss}
            />
          </View>
        </BottomSheet>
      ) : (
        // Android: the OS dialog presents itself outside the view tree, so
        // mounting it here costs no layout.
        show && (
          <DateTimePicker
            value={isoToDate(value)}
            mode="date"
            display="default"
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onValueChange={handleValueChange}
            onDismiss={handleDismiss}
          />
        )
      )}
    </View>
  )
}
