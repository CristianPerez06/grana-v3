import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * CONFIRMATIONS COMPOSE THE `Dialog` PRIMITIVE (#301, finding 28).
 *
 * Deleting a movement or a recurrence, archiving a card and reverting a
 * statement payment each built their window straight from Radix, with their
 * own scrim, radius, shadow and button row. Only the overlay primitives in
 * `components/ui/` may talk to the Radix dialog packages.
 */

const web = path.resolve(__dirname, '../..')

describe('confirmations', () => {
  it('no screen imports the Radix dialog packages directly', () => {
    const hits = execFileSync(
      'git',
      ['grep', '-l', '-E', '@radix-ui/react-(alert-)?dialog', '--', 'app', 'lib', 'components', ':!lib/__tests__'],
      { cwd: web, encoding: 'utf8' },
    )
      .split('\n')
      .filter(Boolean)
    expect(hits.every((file) => file.startsWith('components/ui/'))).toBe(true)
  })
})
