/**
 * When the native tab bar shows and which slot it marks (spec
 * `mobile-app-shell`, «El tab bar se ve en toda la app, salvo en las pantallas
 * de carga»). Pure, so it can be tested without React Native. Web twin:
 * `apps/web/lib/nav.ts`.
 *
 * `segments` is what `useSegments()` returns: route groups like `(app)` are
 * dropped here so the checks do not depend on them.
 */

/**
 * The sections reached from the `AppMenu` rather than from a tab. On them the
 * tab bar marks «Menú». A new entry in the menu goes here too.
 */
export const MENU_SECTIONS: readonly string[] = ['accounts', 'cards', 'savings', 'settings']

/**
 * Load screens that live inside a tab's stack, as [section, screen]: full
 * screens whose purpose is to fill a form and confirm it. Create and edit
 * screens are not listed: they live in `(forms)`, presented over the whole tab
 * layer, so the tab bar is never under them.
 *
 * A new load screen inside a tab MUST be added here. Any other new screen shows
 * the tab bar without doing anything.
 */
const LOAD_SCREENS: readonly (readonly [section: string, screen: string])[] = [
  ['cards', 'pay'],
  ['accounts', 'currency'],
  ['settings', 'password'],
  // Mobile's `home` is web's `/shared`.
  ['home', 'settle'],
]

const routeParts = (segments: readonly string[]) => segments.filter((s) => !s.startsWith('('))

/** True on a load screen, where the tab bar must not render. */
export function isLoadScreen(segments: readonly string[]): boolean {
  const parts = routeParts(segments)
  const section = parts[0]
  const screen = parts[parts.length - 1]
  return LOAD_SCREENS.some(([s, sc]) => section === s && screen === sc)
}

/** True inside a section reached from the menu: the tab bar marks «Menú». */
export function isMenuSection(segments: readonly string[]): boolean {
  const section = routeParts(segments)[0]
  return section !== undefined && MENU_SECTIONS.includes(section)
}
