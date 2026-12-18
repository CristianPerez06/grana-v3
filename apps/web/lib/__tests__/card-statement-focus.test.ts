import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * THE STATEMENT CARDS SHOW KEYBOARD FOCUS (#301, finding 8).
 *
 * «En curso», «A pagar» and «Próximo» are buttons with `outline-none` and no
 * focus mark, so Tab landed on them invisibly. The mark is an outline because
 * the cards' selection ring is an inline box-shadow that would hide a ring.
 * Read from source: the classes are the behavior, and happy-dom draws nothing.
 */

const dir = path.resolve(__dirname, '../../app/(app)/cards/_components')

describe.each(['en-curso-card.tsx', 'pay-hero-card.tsx', 'proximo-mini-row.tsx'])('%s', (file) => {
  it('marks keyboard focus with an outline', () => {
    const source = readFileSync(path.join(dir, file), 'utf8')
    expect(source).toContain('focus-visible:outline-2')
    expect(source).toContain('focus-visible:outline-ring')
  })
})
