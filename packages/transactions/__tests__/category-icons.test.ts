import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { categoryIconBackground, categoryIconKey, SYSTEM_CATEGORY_ICONS } from '../src/category-icons'

// Spec `activity` — the row draws a system category with a line icon and keeps
// the emoji of a category the person created.

const seedPath = fileURLToPath(new URL('../../../database/migrations/0002_seed_catalog.sql', import.meta.url))

/** The canonical names of every system category in the seed. */
function seedCanonicalNames(): string[] {
  const sql = readFileSync(seedPath, 'utf8')
  const block = sql.slice(
    sql.indexOf('INSERT INTO public.categories'),
    sql.indexOf('INSERT INTO public.subcategories'),
  )
  return [...block.matchAll(/^\s+\('[0-9a-f-]+', NULL, '[^']*', '([^']+)'/gm)].map((m) => m[1])
}

describe('categoryIconKey', () => {
  it('covers every system category of the seed', () => {
    const names = seedCanonicalNames()
    expect(names.length).toBeGreaterThan(15)
    for (const name of names) expect(SYSTEM_CATEGORY_ICONS[name], name).toBeDefined()
  })

  it('a category the person created keeps its emoji (no key)', () => {
    expect(categoryIconKey({ canonicalName: 'mi-categoria', isSystem: false })).toBeNull()
  })

  it('an unknown system category falls back to a tag', () => {
    expect(categoryIconKey({ canonicalName: 'nueva', isSystem: true })).toBe('tag')
    expect(categoryIconKey({ canonicalName: 'comida', isSystem: true })).toBe('utensils')
  })

  it('the background is the colour at 38%', () => {
    expect(categoryIconBackground('#F59E0B')).toBe('#F59E0B61')
    expect(categoryIconBackground(null)).toBeNull()
    expect(categoryIconBackground('red')).toBeNull()
  })
})
