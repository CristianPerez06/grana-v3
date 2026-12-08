import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * CREATE/EDIT SCREENS RISE FROM THE BOTTOM, OVER THE TABS, AND CLOSE BACK TO
 * WHERE THEY CAME FROM.
 *
 * Spec `mobile-app-shell`, "Cada pantalla nativa se presenta según lo que la
 * persona hace en ella". Nothing renders here — these are React Native screens
 * and this harness runs on Node — so the wiring is read from source. It catches
 * the omissions that would actually happen:
 * - a form put back inside a tab's own stack: opened from another tab it would
 *   become that stack's first screen and show full screen, not rise (it did);
 * - the `(forms)` group losing its modal presentation, or being declared before
 *   `(tabs)` (the first declared screen is the initial route);
 * - a screen whose header exit goes back to being a `<Link>` (it would stack
 *   the destination on top of the open sheet) or names a destination instead of
 *   «Volver» (a sheet opens from anywhere);
 * - the header's top inset being overridden again: the iOS sheet measures its
 *   own, and forcing 0 left «Volver» under the status bar when full screen.
 */

const APP = path.resolve(__dirname, '../../../app/(app)')
const read = (rel: string) => readFileSync(path.join(APP, rel), 'utf8')

const FORM_SCREENS = [
  'transactions/new',
  'transactions/[txId]/edit',
  'transactions/recurring/new',
  'accounts/new',
  'accounts/[id]/edit',
  'cards/new',
  'cards/[id]/edit',
  'settings/categories/new',
  'settings/categories/[id]/edit',
  'settings/categories/[id]/subcategories/new',
] as const

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  )

describe('the authenticated area stacks the forms over the tabs', () => {
  const layout = read('_layout.tsx')

  it('declares (tabs) first, then (forms) as a modal', () => {
    const tabsAt = layout.indexOf('<Stack.Screen name="(tabs)" />')
    const formsAt = layout.indexOf('<Stack.Screen name="(forms)" options={FORM_MODAL_OPTIONS} />')
    expect(tabsAt).toBeGreaterThan(-1)
    expect(formsAt).toBeGreaterThan(tabsAt)
  })

  it('keeps (tabs) under a form opened by link', () => {
    expect(layout).toMatch(/unstable_settings\s*=\s*\{\s*initialRouteName:\s*'\(tabs\)'\s*\}/)
  })

  it('leaves the header inset alone', () => {
    const options = readFileSync(
      path.resolve(__dirname, '../../../components/layout/form-modal-options.tsx'),
      'utf8',
    )
    expect(options).not.toContain('TopInsetTakenProvider')
    expect(layout).not.toContain('screenLayout')
  })
})

describe('every create/edit screen lives in (forms)', () => {
  for (const screen of FORM_SCREENS) {
    it(`${screen} is in (forms), not in (tabs)`, () => {
      expect(existsSync(path.join(APP, '(forms)', `${screen}.tsx`))).toBe(true)
      expect(existsSync(path.join(APP, '(tabs)', `${screen}.tsx`))).toBe(false)
    })

    it(`${screen} exits through useFormExit («Volver», closes back)`, () => {
      const source = read(`(forms)/${screen}.tsx`)
      expect(source).toMatch(/useFormExit\(/)
      expect(source).toContain('backLink={backLink}')
      expect(source).toMatch(/onBackPress=\{/)
    })
  }

  it('no new/edit screen was left inside a tab', () => {
    const stray = walk(path.join(APP, '(tabs)'))
      .map((f) => path.basename(f))
      .filter((name) => name === 'new.tsx' || name === 'edit.tsx')
    expect(stray).toEqual([])
  })
})
