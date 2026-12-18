'use client'

import { useCallback, useRef, useState } from 'react'

/**
 * Guards a panel close against losing unsaved form edits (spec
 * `unsaved-changes`). Every create/edit form shown in a `Drawer` goes through
 * it, and `lib/__tests__/discard-guard-coverage.test.ts` fails on one that
 * does not.
 *
 * The host is the single funnel for every close path — the form's ✕ and
 * «Cancelar» call the host's `onClose`, and Radix routes Esc and scrim clicks to
 * that same handler — so wrapping it once here covers all of them. The form only
 * reports whether it is dirty (`onDirtyChange`); it does not own the decision.
 * A successful save closes through the host's own `onSuccess`, never through
 * here: there is nothing left to lose.
 *
 * A form can also leave its panel for another screen — «Agregar nueva cuenta»
 * in the movement form goes to Cuentas. That is one more way out, so it goes
 * through `requestLeave(then)`: `then` (the navigation) runs right after the
 * panel closes, straight away when nothing changed, and only after «Descartar»
 * when something did. «Seguir editando» drops it. Navigating first and asking
 * second would leave the question on top of the new screen, with two panels
 * open.
 *
 * This hook holds state only. The confirmation UI is `<DiscardChangesDialog>`,
 * which the host renders INSIDE the `<Drawer>` on purpose — see that file.
 *
 * Usage:
 *   const guard = useDiscardGuard(useCallback(() => setOpen(false), []))
 *   <Drawer onClose={guard.requestClose}>
 *     <SomeForm onClose={guard.requestClose} onDirtyChange={guard.setDirty}
 *       onLeave={guard.requestLeave} … />
 *     <DiscardChangesDialog open={guard.asking} onDiscard={guard.discard}
 *       onKeepEditing={guard.keepEditing} />
 *   </Drawer>
 *
 * On the web every create/edit form lives in a panel, never on a page of its
 * own (spec `web-app-shell`), so a host always exists.
 */
export const useDiscardGuard = (close: () => void) => {
  // `useState` setters are referentially stable, so `setDirty` can be handed to
  // the form's `onDirtyChange` effect directly without a `useCallback` wrapper.
  const [dirty, setDirty] = useState(false)
  const [asking, setAsking] = useState(false)
  // Where `requestLeave` was headed, parked while the question is up.
  const leaveTo = useRef<(() => void) | null>(null)

  const discard = useCallback(() => {
    setAsking(false)
    // Hosts unmount or remount the form on close, so the next open starts
    // pristine — but reset anyway, in case a host keeps it mounted.
    setDirty(false)
    close()
    const then = leaveTo.current
    leaveTo.current = null
    then?.()
  }, [close])

  const keepEditing = useCallback(() => {
    leaveTo.current = null
    setAsking(false)
  }, [])

  // Takes no argument on purpose: hosts hand it straight to `onClick`, which
  // passes the click event.
  const requestClose = useCallback(() => {
    leaveTo.current = null
    if (dirty) setAsking(true)
    else discard()
  }, [dirty, discard])

  const requestLeave = useCallback(
    (then: () => void) => {
      leaveTo.current = then
      if (dirty) setAsking(true)
      else discard()
    },
    [dirty, discard],
  )

  return { requestClose, requestLeave, setDirty, asking, discard, keepEditing }
}
