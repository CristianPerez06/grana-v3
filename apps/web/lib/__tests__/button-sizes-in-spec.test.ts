import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * THE BUTTON SPEC LISTS EVERY SIZE THE CONTRACT HAS (#301, finding 29).
 *
 * `ui-foundations` said `sm | md | lg | icon` long after `2xs` and `xs`
 * existed. This reads both and fails when a size is added to one only.
 */

const root = path.resolve(__dirname, '../../../..')
const read = (file: string) => readFileSync(path.join(root, file), 'utf8')

describe('Button sizes', () => {
  it('the spec names every ButtonSize, in order', () => {
    const contract = read('packages/ui-contracts/src/index.ts').match(/export type ButtonSize = ([^\n]+)/)?.[1] ?? ''
    const sizes = [...contract.matchAll(/'([^']+)'/g)].map((m) => m[1])
    expect(sizes.length).toBeGreaterThan(0)
    expect(read('openspec/specs/ui-foundations/spec.md')).toContain(`× \`${sizes.join(' | ')}\``)
  })
})
