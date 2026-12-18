import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * THE PROFILES SPEC DESCRIBES THE DATABASE THAT EXISTS (#301, finding 32).
 *
 * It still said a `handle_new_user` trigger created the profile and that
 * deletes cascaded from `auth.users`. Since the move to Neon the profile is
 * created by `ensure_user_bootstrap()` at sign-in, and accounts live in
 * `neon_auth."user"`.
 */

const spec = readFileSync(
  path.resolve(__dirname, '../../../../openspec/specs/profiles/spec.md'),
  'utf8',
)

describe('profiles spec', () => {
  it('names no Supabase-era trigger or table', () => {
    expect(spec).not.toMatch(/handle_new_user|auth\.users/)
  })

  it('says who creates the profile', () => {
    expect(spec).toContain('ensure_user_bootstrap()')
    expect(spec).toContain('neon_auth."user"')
  })
})
