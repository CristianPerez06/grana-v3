import { useCallback } from 'react'
import { useRouter, type Href } from 'expo-router'
import { useT } from '../../lib/locale-context'

/**
 * How a create/edit screen is presented: it rises from the bottom over the
 * current screen instead of pushing in from the side (spec `mobile-app-shell`,
 * "Cada pantalla nativa se presenta según lo que la persona hace en ella").
 * Viewing detail pushes sideways; creating or editing is a task you finish and
 * leave, which is what a modal presentation says on both platforms.
 *
 * `modal`, not `formSheet`: on Android `formSheet` left the status bar over the
 * header (see `components/ui/BottomSheet.tsx`). On iOS `modal` is the native
 * page sheet (strip of the previous screen on top, swipe down to close); on
 * Android it is a full-screen screen that slides up.
 *
 * It is declared ONCE, on the `(forms)` group in `app/(app)/_layout.tsx`: every
 * create/edit screen lives in that group, over the tabs, so it rises the same
 * way from wherever it is opened. Nested inside a tab's own stack instead, a
 * form opened from another tab became that stack's first screen — shown full
 * screen, with nothing to rise over.
 *
 * The header keeps measuring its own top inset (`SafeAreaView`): inside the iOS
 * sheet it measures 0, full screen it clears the status bar. Do not override it.
 */
export const FORM_MODAL_OPTIONS = { presentation: 'modal' } as const

/**
 * The exit of a create/edit screen: it CLOSES the screen, back to wherever it
 * was opened from. The header's default `<Link href>` would instead stack the
 * destination on top of the open sheet. `fallbackHref` is only for a screen
 * opened with nothing under it (a deep link).
 */
export function useCloseForm(fallbackHref: Href): () => void {
  const router = useRouter()
  return useCallback(() => {
    if (router.canGoBack()) router.back()
    else router.replace(fallbackHref)
  }, [router, fallbackHref])
}

/**
 * The header exit of a create/edit screen, ready to hand to `FormScreen`:
 * `backLink={exit.backLink} onBackPress={exit.close}`.
 *
 * The label is always «Volver», never a destination: a sheet can be opened from
 * anywhere (the dashboard's +, a card's detail, the feed), so «← Movimientos»
 * would name a screen the person may never have come from. Closing goes back to
 * wherever that was. `fallbackHref` only matters for a screen opened with
 * nothing under it.
 */
export function useFormExit(fallbackHref: string): {
  backLink: { href: string; label: string }
  close: () => void
} {
  const t = useT()
  const close = useCloseForm(fallbackHref)
  return { backLink: { href: fallbackHref, label: t('common.back') }, close }
}
