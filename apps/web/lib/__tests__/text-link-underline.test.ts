import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * TEXT LINKS UNDERLINE ON HOVER, NEVER THE OTHER WAY ROUND (#301, finding 21).
 *
 * «Reactivar», on an archived card, was underlined at rest and lost it under
 * the mouse — the opposite of every other text link.
 */

const web = path.resolve(__dirname, '../..')

describe('text link underline', () => {
  it('no class list removes the underline on hover', () => {
    let hits = ''
    try {
      hits = execFileSync(
        'git',
        ['grep', '-l', 'hover:no-underline', '--', 'app', 'lib', 'components', ':!lib/__tests__'],
        { cwd: web, encoding: 'utf8' },
      )
    } catch {
      // `git grep` exits 1 when nothing matches: that is the passing case.
    }
    expect(hits).toBe('')
  })

  it('«Reactivar» underlines on hover', () => {
    const source = readFileSync(path.join(web, 'app/(app)/cards/_components/inactive-card-banner.tsx'), 'utf8')
    expect(source).toContain('enabled:hover:underline')
  })
})
