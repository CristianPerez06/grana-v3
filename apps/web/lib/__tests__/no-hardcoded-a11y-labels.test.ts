import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * NAMES FOR SCREEN READERS GO THROUGH THE CATALOG (#301, finding 10).
 *
 * A few `aria-label`s (and the month selector's month names) were written in
 * Spanish by hand, so with the app in English a screen reader still read
 * Spanish. This pins the screens that had them: a literal label, or a list of
 * Spanish month names, coming back fails here.
 */

const root = path.resolve(__dirname, '../../..')
const files = [
  'web/app/(app)/_components/app-shell.tsx',
  'web/app/(app)/dashboard/_components/month-navigator.tsx',
  'web/lib/transactions/components/movement-list-skeleton.tsx',
  'mobile/components/ui/MonthNavigator.tsx',
]

describe.each(files)('%s', (file) => {
  const source = readFileSync(path.join(root, file), 'utf8')

  it('has no hand-written screen-reader label', () => {
    expect(source).not.toMatch(/(aria-label|accessibilityLabel)="[A-ZÁÉÍÓÚ¿]/)
  })

  it('has no hand-written month names', () => {
    expect(source).not.toMatch(/'(Enero|Septiembre|Diciembre)'/)
  })
})
