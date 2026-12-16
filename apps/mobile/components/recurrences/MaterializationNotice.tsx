import type { ReactNode } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlertTriangle } from 'lucide-react-native'
import { materializationOutcome } from '@grana/recurrences'
import { useT } from '../../lib/locale-context'
import { useRecurrenceMaterialization } from '../../lib/recurrences/materialization-context'
import { TopInsetTakenProvider } from '../../lib/top-inset'
import { colors } from '../../lib/colors'
import { Button } from '../ui/Button'

/**
 * A failure, with the one thing the user can do about it. Used INSIDE the
 * «Por revisar» screen, where a section that could not be read has to say so in
 * its place. Never above the screens: that notice carries no errors (#258). Web
 * parity: `apps/web/lib/recurrences/components/materialization-notice.tsx`.
 */
export function RecurrenceFailureNotice({
  title,
  body,
  onRetry,
  retrying,
}: {
  title: string
  body: string
  onRetry: () => void
  retrying: boolean
}) {
  const t = useT()
  return (
    <View accessibilityRole="alert" style={failureStyle}>
      <AlertTriangle size={16} color={colors.error} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{title}</Text>
        <Text style={{ fontSize: 12, color: colors.textSoft }}>{body}</Text>
      </View>
      {/* Wide enough for the RETRYING label, not just for "Reintentar": at 104
          "Actualizando…" did not fit the button's fixed height and got cut. */}
      <View style={{ width: 140 }}>
        <Button
          variant="ghost"
          size="sm"
          onPress={onRetry}
          disabled={retrying}
          title={
            retrying
              ? t('recurrences.materialization.running')
              : t('recurrences.materialization.retry')
          }
        />
      </View>
    </View>
  )
}

/**
 * A rebuild that still owes occurrences, with the action to show the next ones:
 * a year of backlog takes several runs and nobody is going to reopen the app
 * eight times to see their own history.
 *
 * It says nothing about a FAILED run (#258): an error pinned above every screen
 * read as noise, since the person could do nothing useful with it and the rest
 * of the app worked. The provider retries a failed run when the person comes
 * back to the app. The decision lives in `materializationOutcome`, shared with
 * web, so the two platforms cannot answer it differently.
 */
function MaterializationNotice({
  count,
  running,
  run,
}: {
  count: number
  running: boolean
  run: () => void
}) {
  const t = useT()

  // Stacked, not side by side: the sentence names what was found and the button
  // names what pressing it does, and neither survives being squeezed into half a
  // phone width — the label would clip inside the button's fixed height and the
  // sentence would run four lines deep. The action sits under its own sentence,
  // where it cannot be cut off.
  return (
    <View style={pendingStyle}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {running ? <ActivityIndicator size="small" color={colors.textSoft} /> : null}
        <Text style={{ flex: 1, minWidth: 0, fontSize: 12, color: colors.textSoft }}>
          {t('recurrences.materialization.remaining', { count })}
        </Text>
      </View>
      {/* Right-aligned, sized to its label: full width the action reads like a
          second card rather than a button. Fixed width because `Button` is
          `w-full`, so an auto-width parent would have nothing to resolve against. */}
      <View style={{ alignSelf: 'flex-end', width: 200 }}>
        <Button
          variant="ghost"
          size="sm"
          onPress={run}
          disabled={running}
          title={
            running
              ? t('recurrences.materialization.running')
              : t('recurrences.materialization.continue')
          }
        />
      </View>
    </View>
  )
}

/**
 * The notice's place in the app, above every screen — and the top inset that
 * comes with standing there.
 *
 * The notice belongs to the LAYOUT, not to a screen: generation runs on every
 * screen now, so a rebuild that still owes occurrences can be found while the
 * user is in Cuentas, Tarjetas or Ahorros. Rendering it only on
 * Inicio and Movimientos meant the error was invisible exactly where it had just
 * occurred.
 *
 * THE NAVY IS NOT DECORATION. The status bar is drawn `light` (white clock, white
 * wifi) because everything says it sits on the navy header band. Pushing that
 * band down with a page-colored strip put white text on a near-white background
 * and made the notice look detached from the app. So the notice paints the inset
 * navy itself — the band simply starts higher — and tells the headers below, via
 * `TopInsetTakenProvider`, that the inset is already dealt with. Without that
 * second half each `PageHeader` clears it a SECOND time, which is the tall empty
 * navy band QA found.
 *
 * Renders nothing, and takes nothing, when there is nothing to say — a failed
 * run included (#258), so the headers below clear the inset themselves and look
 * exactly as with no notice: the decision
 * is made once, here, and the padding lives with the notice rather than in the
 * layout, where it would leave a permanent gap at the top of the app for a
 * notice that is not there.
 */
export function MaterializationNoticeSlot({ children }: { children: ReactNode }) {
  const state = useRecurrenceMaterialization()
  const insets = useSafeAreaInsets()
  const outcome = state == null ? null : materializationOutcome(state)

  if (state == null || outcome == null || outcome.kind === 'quiet') return <>{children}</>

  return (
    <TopInsetTakenProvider value>
      <View className="bg-navy px-4 pb-3" style={{ paddingTop: insets.top + 8 }}>
        <MaterializationNotice count={outcome.count} running={state.running} run={state.run} />
      </View>
      {children}
    </TopInsetTakenProvider>
  )
}

const baseStyle = {
  gap: 12,
  borderRadius: 12,
  borderWidth: 1,
  paddingHorizontal: 14,
  paddingVertical: 12,
} as const

// The failure keeps its icon + text + retry on one row.
const failureStyle = {
  ...baseStyle,
  flexDirection: 'row',
  alignItems: 'center',
  borderColor: colors.error,
  // OPAQUE: this same red composited over the card once, so it reads the same on
  // a white surface and on navy, where a 6%-alpha red once made the title vanish.
  backgroundColor: '#FCF4F3',
} as const

// The pending notice stacks its own row over the action.
const pendingStyle = {
  ...baseStyle,
  flexDirection: 'column',
  alignItems: 'stretch',
  gap: 10,
  borderColor: colors.border,
  backgroundColor: colors.borderSoft,
} as const
