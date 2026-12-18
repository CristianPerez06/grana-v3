import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * A DISABLED CONTROL LOOKS DISABLED (#301, finding 17).
 *
 * The currency chips forced full opacity when disabled (`disabled:opacity-100`),
 * so with a single currency they looked tappable and did nothing. Web: the
 * override is gone everywhere. Native: the chips dim with one currency.
 */

const apps = path.resolve(__dirname, '../../..')

describe('disabled controls', () => {
  it('no web control forces full opacity when disabled', () => {
    let hits = ''
    try {
      hits = execFileSync(
        'git',
        ['grep', '-l', 'disabled:opacity-100', '--', 'web/app', 'web/lib', 'web/components', ':!web/lib/__tests__'],
        { cwd: apps, encoding: 'utf8' },
      )
    } catch {
      // `git grep` exits 1 when nothing matches: that is the passing case.
    }
    expect(hits).toBe('')
  })

  it.each([
    'mobile/components/transactions/MovementForm.tsx',
    'mobile/components/savings/PurposeAllocate.tsx',
    'mobile/components/savings/SavingsDrawer.tsx',
  ])('%s dims the currency chip with a single currency', (file) => {
    expect(readFileSync(path.join(apps, file), 'utf8')).toMatch(/length < 2 \? 'opacity-50' : ''/)
  })
})
