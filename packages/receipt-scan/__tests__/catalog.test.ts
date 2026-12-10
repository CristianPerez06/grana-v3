import { describe, expect, it } from 'vitest'
import { MAX_CATEGORIES, MAX_SUBCATEGORIES, MAX_TEXT, toCatalog } from '../src/catalog'
import type { ScanCategory } from '../src/types'
import { categories, comida } from './fixtures'

describe('toCatalog', () => {
  it('sends active expense categories and their active subcategories by canonical_name', () => {
    expect(toCatalog(categories)).toEqual([
      {
        slug: 'comida',
        name: 'Comida',
        subcategories: [
          { slug: 'supermercado', name: 'Supermercado' },
          { slug: 'rappi', name: 'Rappi' },
        ],
      },
      { slug: 'transporte', name: 'Transporte', subcategories: [{ slug: 'nafta', name: 'Nafta' }] },
    ])
  })

  it('includes "both" categories and skips archived ones', () => {
    const both: ScanCategory = { ...comida, id: 'b', canonical_name: 'otros', type: 'both', subcategories: [] }
    const archived: ScanCategory = { ...comida, id: 'a', canonical_name: 'viejo', is_active: false }
    expect(toCatalog([both, archived]).map((e) => e.slug)).toEqual(['otros'])
  })

  it('sends a repeated canonical_name once, the first one winning', () => {
    const own: ScanCategory = { ...comida, id: 'own', name: 'Mi comida' }
    expect(toCatalog([comida, own])).toHaveLength(1)
    expect(toCatalog([own, comida])[0]?.name).toBe('Mi comida')
  })

  it('stays inside the service limits', () => {
    const many: ScanCategory[] = Array.from({ length: MAX_CATEGORIES + 5 }, (_, i) => ({
      ...comida,
      id: `c${i}`,
      canonical_name: `c${i}`,
      name: 'x'.repeat(MAX_TEXT + 10),
      subcategories: Array.from({ length: MAX_SUBCATEGORIES + 5 }, (_, j) => ({
        id: `s${j}`,
        name: `S${j}`,
        canonical_name: `s${j}`,
        is_active: true,
      })),
    }))
    const catalog = toCatalog(many)
    expect(catalog).toHaveLength(MAX_CATEGORIES)
    expect(catalog[0]?.name).toHaveLength(MAX_TEXT)
    expect(catalog[0]?.subcategories).toHaveLength(MAX_SUBCATEGORIES)
  })
})
