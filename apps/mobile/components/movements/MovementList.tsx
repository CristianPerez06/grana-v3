import { Pressable, Text, View } from 'react-native'
import type { BalanceCurrency, MovementPerspective } from '@grana/money-logic'
import type { FinancialMovement } from '@grana/transactions'
import { useLocale, useT } from '../../lib/locale-context'
import type { Locale } from '../../lib/locale'
import { Card } from '../ui/Card'
import { MovementRow } from './MovementRow'

/** Date arithmetic on an ISO day string (`todayISO` is injected, no tz "today"). */
const addDaysISO = (iso: string, days: number): string => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

// Hermes has no full `Intl` (no `toLocaleDateString` with weekday/month), so the
// group header is composed from hand-rolled tables — same approach as the
// accounts MovementRow.
const WEEKDAYS: Record<Locale, readonly string[]> = {
  es: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
}
const MONTHS: Record<Locale, readonly string[]> = {
  es: [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ],
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
}

/** Why the list is empty — copy injected by the caller. */
export type MovementEmptyState = {
  title: string
  body: string
  /**
   * Optional way out. The feed's "no movement matches your filters" variant
   * needs one: unlike the welcome, that state is a consequence of what the
   * user just did, so showing it without an undo strands them.
   */
  action?: { label: string; onPress: () => void }
}

type Props = {
  movements: FinancialMovement[]
  perspective: MovementPerspective
  /** Financial "today" (from getTodayAR) — used for the Hoy/Ayer group labels. */
  todayISO: string
  /** Per-movement card installment position (2 of 6), keyed by id. */
  installments?: Map<string, { n: number; total: number }>
  /** Ids of the movements that confirmed a recurring occurrence (↻ on the row). */
  recurrenceLinkedIds?: Set<string>
  /** Card statement: ids of the charges already paid (check beside the amount). */
  paidIds?: Set<string>
  /** Group rows under date headers (Hoy / Ayer / weekday). On by default. */
  groupByDate?: boolean
  /**
   * Each day on its own `Card`, with its label above it (Actividad). Off by
   * default: the account detail and the card statement already sit inside a
   * card of their own and would nest one. Only applies with `groupByDate`.
   */
  dayCards?: boolean
  /** Empty-state copy. Absent ⇒ nothing rendered when there are no movements. */
  emptyState?: MovementEmptyState
  /** Show the owning account in each row's subtitle — the global feed spans accounts. */
  showAccount?: boolean
  /** Navigate to a movement's detail on tap. Absent ⇒ rows render flat. */
  onPressMovement?: (movement: FinancialMovement) => void
  /** Per-movement running balance (account detail, no filters); null hides it. */
  runningBalances?: Map<string, Record<BalanceCurrency, number>> | null
  /** Account detail currency lens: each row shows only its leg and balance in it. */
  currencyLens?: BalanceCurrency | null
  /** Passed to every row; see `MovementRow.sharedViewer`. */
  sharedViewer?: { currentUserId: string | null; otherName: string | null } | null
}

/**
 * Native movement list, mirror of the web `MovementList` (same name + public
 * props), scoped to what the card statement pane uses. Groups rows by date with
 * Hoy/Ayer/weekday headers. Rows are navigable when `onPressMovement` is passed
 * (the global feed opens `/activity/[txId]`); otherwise they render flat.
 */
export function MovementList({
  movements,
  perspective,
  todayISO,
  installments,
  recurrenceLinkedIds,
  paidIds,
  groupByDate = true,
  dayCards = false,
  emptyState,
  showAccount = false,
  onPressMovement,
  runningBalances = null,
  currencyLens = null,
  sharedViewer = null,
}: Props) {
  const t = useT()
  const locale = useLocale()

  if (movements.length === 0) {
    if (!emptyState) return null
    return (
      <View className="rounded-[20px] border border-dashed border-border p-8">
        <Text className="text-center text-sm font-semibold text-text">{emptyState.title}</Text>
        <Text className="mt-1 text-center text-sm text-text-muted">{emptyState.body}</Text>
        {emptyState.action && (
          <Pressable
            onPress={emptyState.action.onPress}
            accessibilityRole="button"
            className="mt-4 items-center self-center rounded-xl bg-emerald px-4 py-2.5"
          >
            <Text className="text-sm font-semibold text-white">{emptyState.action.label}</Text>
          </Pressable>
        )}
      </View>
    )
  }

  const yesterdayISO = addDaysISO(todayISO, -1)
  const tomorrowISO = addDaysISO(todayISO, 1)
  const formatGroupDate = (dateStr: string): string => {
    if (dateStr === todayISO) return t('transactions.list.today')
    if (dateStr === yesterdayISO) return t('transactions.list.yesterday')
    if (dateStr === tomorrowISO) return t('transactions.list.tomorrow_scheduled')
    const [y, m, d] = dateStr.split('-').map(Number)
    const dow = new Date(y, m - 1, d).getDay()
    const weekday = WEEKDAYS[locale][dow]
    const month = MONTHS[locale][m - 1]
    // «Viernes, 13 de noviembre» — same words as web; only the first letter up
    // (a CSS `capitalize` used to turn the «de» into «De»).
    const label = locale === 'es' ? `${weekday}, ${d} de ${month}` : `${weekday}, ${month} ${d}`
    return label.charAt(0).toUpperCase() + label.slice(1)
  }

  const renderRow = (movement: FinancialMovement, rowIndex: number) => (
    <View key={movement.id} className={rowIndex === 0 ? undefined : 'border-t border-border-soft'}>
      <MovementRow
        movement={movement}
        perspective={perspective}
        installment={installments?.get(movement.id) ?? null}
        isRecurrent={recurrenceLinkedIds?.has(movement.id) ?? false}
        isFuture={movement.date > todayISO}
        paid={paidIds?.has(movement.id) ?? false}
        showAccount={showAccount}
        onPress={onPressMovement ? () => onPressMovement(movement) : undefined}
        runningBalanceSnapshot={runningBalances?.get(movement.id) ?? null}
        currencyLens={currencyLens}
        sharedViewer={sharedViewer}
      />
    </View>
  )

  if (!groupByDate) {
    return <View className="flex-col">{movements.map(renderRow)}</View>
  }

  const grouped = new Map<string, FinancialMovement[]>()
  for (const movement of movements) {
    const existing = grouped.get(movement.date) ?? []
    existing.push(movement)
    grouped.set(movement.date, existing)
  }

  // Grouping runs over every loaded page at once, so a page that continues a day
  // already on screen joins that day's card instead of opening a second one.
  if (dayCards) {
    return (
      <View className="flex-col gap-4">
        {Array.from(grouped.entries()).map(([date, dayMovements]) => (
          <View key={date}>
            <Text className="px-1 pb-2 text-sm font-extrabold text-text-muted">
              {formatGroupDate(date)}
            </Text>
            <Card className="overflow-hidden">{dayMovements.map(renderRow)}</Card>
          </View>
        ))}
      </View>
    )
  }

  return (
    <View className="flex-col">
      {Array.from(grouped.entries()).map(([date, dayMovements], dayIndex) => (
        <View key={date} className={dayIndex === 0 ? undefined : 'mt-3 border-t border-border-soft pt-3'}>
          <Text className="px-4 pb-2 text-sm font-extrabold text-text-muted">
            {formatGroupDate(date)}
          </Text>
          <View className="flex-col">{dayMovements.map(renderRow)}</View>
        </View>
      ))}
    </View>
  )
}
