import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { colors as tokens } from '@grana/ui-tokens/tokens'
import { accountColors, catPalette, colors } from '../colors'

/**
 * THE NATIVE COLOURS ARE READ FROM THE TOKENS, NOT COPIED (#301, finding 15).
 *
 * `lib/colors.ts` was a hand copy of `@grana/ui-tokens`: a colour changed in
 * `theme.css` would reach the web and never the native app. It now reads the
 * codegen's values, and this pins that no literal colour comes back.
 */

describe('lib/colors.ts', () => {
  it('writes no colour by hand', () => {
    const source = readFileSync(path.join(__dirname, '../colors.ts'), 'utf8')
    expect(source).not.toMatch(/['"](#[0-9a-fA-F]{3,8}|rgba?\()/)
  })

  it('hands out the tokens’ own values', () => {
    expect(colors.navy).toBe(tokens.navy.DEFAULT)
    expect(colors.textSoft).toBe(tokens['text-soft'].DEFAULT)
    expect(accountColors.teal).toBe(tokens['account-teal'].DEFAULT)
    expect(catPalette[0]).toBe(tokens['cat-1'].DEFAULT)
  })

  it('has a value for every name', () => {
    for (const value of [...Object.values(colors), ...catPalette, ...Object.values(accountColors)]) {
      expect(value).toMatch(/^(#|rgba?\()/)
    }
  })
})
