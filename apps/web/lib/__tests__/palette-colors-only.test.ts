import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * WARNINGS AND STATES USE THE PALETTE, NOT TAILWIND'S OWN COLOURS (#301, finding 27).
 *
 * The archived-card notice, the statement states, the edit-dates window and a
 * rule's pending occurrences painted with Tailwind's amber, red, green and blue,
 * which the palette does not have: next to a `warning`/`terracotta` sibling they
 * read as a different product. Both apps, every class list.
 */

const apps = path.resolve(__dirname, '../../..')
const FOREIGN = '(amber|red|yellow|orange|rose|green|blue|lime|sky|indigo|violet|purple|pink|fuchsia|cyan|teal)-[0-9]{2,3}'

describe('palette colours only', () => {
  it('no class uses a Tailwind colour family the palette does not define', () => {
    let hits = ''
    try {
      hits = execFileSync(
        'git',
        [
          'grep', '-nE', `(^|[^a-z-])(text|bg|border|ring|fill|stroke|decoration|from|to|outline|divide)-${FOREIGN}`,
          '--', 'web/app', 'web/lib', 'web/components', 'mobile/app', 'mobile/components',
          ':!web/lib/__tests__',
        ],
        { cwd: apps, encoding: 'utf8' },
      )
    } catch {
      // `git grep` exits 1 when nothing matches: that is the passing case.
    }
    expect(hits).toBe('')
  })
})
