import { useCallback, useRef, useState } from 'react'
import { Alert } from 'react-native'
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation'
import { useT, type TFn } from '../../lib/locale-context'

/**
 * «¿Descartar los cambios?» (spec `unsaved-changes`), as the phone's own alert —
 * the web asks with Grana's window instead. «Seguir editando» is the cancel
 * button, the safe answer; «Descartar» the destructive one. Same text as the
 * web, from `common.discard_changes`.
 *
 * `cancelable` lets Android's back button and a tap outside close the alert
 * (iOS has neither): closing it without answering is «Seguir editando», as the
 * spec asks, instead of a back button that does nothing.
 */
function askToDiscard(t: TFn, discard: () => void): void {
  Alert.alert(
    t('common.discard_changes.title'),
    t('common.discard_changes.body'),
    [
      { text: t('common.discard_changes.keep_editing'), style: 'cancel' },
      { text: t('common.discard_changes.discard'), style: 'destructive', onPress: discard },
    ],
    { cancelable: true },
  )
}

/**
 * Asks before a create/edit SCREEN — one in `app/(app)/(forms)/` — is left with
 * unsaved changes. Every way out tries to REMOVE the screen: the header's
 * «Volver» (`router.back()`), Android's back button, and the swipe-down on the
 * iOS sheet. `usePreventRemove` stops that removal and this asks instead, so no
 * screen has to wire each path by hand. On iOS it also tells the sheet not to
 * dismiss natively, which is what makes the swipe ask rather than close.
 *
 * Called INSIDE the form, which is what knows whether something changed;
 * `lib/__tests__/discard-guard-coverage.test.ts` fails on a form screen that
 * does not call it. A form that leaves on its own after saving calls
 * `allowLeave()` right before navigating: there is nothing left to lose.
 */
export function useScreenDiscardGuard(dirty: boolean): { allowLeave: () => void } {
  const t = useT()
  const navigation = useNavigation()
  // A ref, not state: the form navigates right after `allowLeave()`, before any
  // re-render could turn the prevention off.
  const leaving = useRef(false)

  usePreventRemove(dirty, ({ data }) => {
    // Dispatching the stopped action again lets it through: React Navigation
    // marks this screen as already asked about that action.
    const leave = () => navigation.dispatch(data.action)
    if (leaving.current) leave()
    else askToDiscard(t, leave)
  })

  const allowLeave = useCallback(() => {
    leaving.current = true
  }, [])
  return { allowLeave }
}

/**
 * Asks before a create/edit PANEL — a form inside a `Drawer` or `BottomSheet` —
 * is closed with unsaved changes; the twin of the web's guard. The host hands
 * `requestClose` to every close path: the panel's `onClose` (scrim tap,
 * Android back) and the form's own close button. The form reports whether it
 * changed through `setDirty`. Saving closes through the host's own handler,
 * never through here.
 */
export function useDiscardGuard(close: () => void): {
  requestClose: () => void
  setDirty: (dirty: boolean) => void
} {
  const t = useT()
  // `useState` setters are stable, so `setDirty` can go straight into the
  // form's `onDirtyChange` effect.
  const [dirty, setDirty] = useState(false)

  const discard = useCallback(() => {
    setDirty(false)
    close()
  }, [close])

  const requestClose = useCallback(() => {
    if (dirty) askToDiscard(t, discard)
    else discard()
  }, [dirty, discard, t])

  return { requestClose, setDirty }
}
