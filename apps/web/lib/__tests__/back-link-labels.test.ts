import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * «VOLVER» NAMES WHERE IT GOES (#301, finding 16).
 *
 * «Resúmenes» showed «← Tarjetas» and went back to the card, not the cards
 * list. Pinned from source, on the web page and the three native screens.
 */

const apps = path.resolve(__dirname, '../../..')
const read = (file: string) => readFileSync(path.join(apps, file), 'utf8')

describe('back labels under a card', () => {
  it('«Resúmenes» on the web names the card', () => {
    const source = read('web/app/(app)/cards/[id]/periods/page.tsx')
    expect(source).toContain("backLink={{ href: `/cards/${id}`, label: cardDetail.name }}")
  })

  it.each([
    'mobile/app/(app)/(tabs)/cards/[id]/periods/index.tsx',
    'mobile/app/(app)/(tabs)/cards/[id]/periods/[periodId]/index.tsx',
    'mobile/app/(app)/(tabs)/cards/[id]/periods/[periodId]/pay.tsx',
  ])('%s does not say «Tarjetas»', (file) => {
    expect(read(file)).not.toContain("t('cards.back_label')")
  })
})
