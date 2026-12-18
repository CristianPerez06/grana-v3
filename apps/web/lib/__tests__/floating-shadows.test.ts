import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * WHAT FLOATS TAKES ITS SHADOW FROM THE TOKENS, IN THE BRAND NAVY (#301, finding 26).
 *
 * `--shadow-md/lg/xl` still carried a warm black from an older palette, while
 * the menu, the confirmation, the panels and the calendar each wrote their own
 * navy shadow by hand. The overlays now read `shadow-popover`, `shadow-dialog`
 * and `shadow-sheet(-side)`, defined once in `theme.css`.
 */

const root = path.resolve(__dirname, '../../../..')
const read = (file: string) => readFileSync(path.join(root, file), 'utf8')

describe('floating shadows', () => {
  it('every shadow token is tinted with the navy, none with the old warm black', () => {
    const theme = read('packages/ui-tokens/src/theme.css')
    expect(theme).not.toMatch(/rgba\(26,\s*23,\s*20/)
    for (const name of ['popover', 'dialog', 'sheet', 'sheet-side']) {
      expect(theme).toMatch(new RegExp(`--shadow-${name}: [^;]*rgba\\(11, 26, 43`))
    }
  })

  it.each([
    ['apps/web/components/ui/popover.tsx', 'shadow-popover'],
    ['apps/web/components/ui/dropdown-menu.tsx', 'shadow-popover'],
    ['apps/web/components/ui/money-calculator-popover.tsx', 'shadow-popover'],
    ['apps/web/components/ui/dialog.tsx', 'shadow-dialog'],
    ['apps/web/components/ui/drawer.tsx', 'shadow-sheet'],
  ])('%s uses %s and writes no shadow by hand', (file, token) => {
    const source = read(file)
    expect(source).toContain(token)
    expect(source).not.toContain('shadow-[')
  })
})
