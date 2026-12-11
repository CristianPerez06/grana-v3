import { usePreferences } from '../../lib/preferences-context'

/**
 * The eye toggle's state. Lives in the app-wide preferences now, not in a
 * provider of its own: the dashboard spec requires it to survive leaving the
 * screen and closing the app, and a provider mounted under the tab cannot.
 *
 * The consumer API is unchanged on purpose, so the components that mask amounts
 * did not have to be touched. There is no `EyeMaskProvider` any more —
 * `PreferencesProvider` (in `apps/mobile/app/(app)/_layout.tsx`) is what makes
 * this work, and it already wraps the whole app.
 *
 * Only the dashboard masks amounts. Anything outside it that calls this hook
 * would silently start hiding figures with no eye button to show them again.
 */
export const useEyeMask = () => {
  const { eyeMasked, setEyeMasked } = usePreferences()
  return {
    masked: eyeMasked,
    toggle: () => {
      void setEyeMasked(!eyeMasked)
    },
  }
}
