/**
 * Navigation rules shared by the desktop sidebar and the mobile tab bar, so the
 * two never drift on what counts as "the active section".
 */

export const isActive = (pathname: string, href: string) => {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The sections reached from the menu sheet (`AppMenu`) rather than from a tab.
 * On them the tab bar marks «Menú». A new entry in the menu sheet goes here
 * too. Mirrors `MENU_SECTIONS` in `apps/mobile/lib/tab-bar-visibility.ts`.
 */
export const MENU_SECTIONS = ['/accounts', '/savings', '/cards', '/settings'] as const

/**
 * Load screens: full-screen routes whose purpose is to fill a form and confirm
 * it. No create or edit route is among them: on the web those forms open in a
 * panel, never on a page (spec `web-app-shell`). Mirrors `LOAD_SCREENS` in
 * `apps/mobile/lib/tab-bar-visibility.ts` — `/shared/settle` is its `home/settle`, since mobile's `home`
 * section is web's `shared`.
 *
 * A new load screen MUST be added here (spec `web-app-shell`, «La tab bar se ve
 * en toda la app, salvo en las pantallas de carga»). Any other new route shows
 * the bar without doing anything.
 */
const LOAD_SCREEN_PATTERNS: readonly RegExp[] = [
  /^\/cards\/[^/]+\/periods\/[^/]+\/pay$/,
  /^\/settings\/password$/,
  /^\/shared\/settle$/,
]

/** True on a load screen, where the tab bar must not render. */
export const isLoadScreen = (pathname: string) => {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return LOAD_SCREEN_PATTERNS.some((pattern) => pattern.test(path))
}

/** True inside a section reached from the menu: the tab bar marks «Menú». */
export const isMenuSection = (pathname: string) =>
  MENU_SECTIONS.some((section) => isActive(pathname, section))
