import type { ScanCatalogEntry, ScanCategory } from './types'

// The service rejects a request past these limits (`catalogSchema` there).
export const MAX_CATEGORIES = 100
export const MAX_SUBCATEGORIES = 60
export const MAX_TEXT = 80

const isExpense = (c: ScanCategory): boolean => c.type === 'expense' || c.type === 'both'
const isActive = (row: { is_active?: boolean }): boolean => row.is_active !== false

/**
 * The user's active expense categories as the service expects them. A slug
 * that repeats (an own category sharing a system one's `canonical_name`) is
 * sent once, the first one winning; draft-to-prefill resolves the answer the
 * same way, so both ends agree on which row a slug means.
 */
export function toCatalog(categories: ScanCategory[]): ScanCatalogEntry[] {
  const seen = new Set<string>()
  const entries: ScanCatalogEntry[] = []
  for (const category of categories) {
    if (!isActive(category) || !isExpense(category)) continue
    const slug = category.canonical_name?.trim() ?? ''
    const name = category.name.trim().slice(0, MAX_TEXT)
    if (!validSlug(slug) || name === '' || seen.has(slug)) continue
    seen.add(slug)

    const subSeen = new Set<string>()
    const subcategories: ScanCatalogEntry['subcategories'] = []
    for (const sub of category.subcategories) {
      const subSlug = sub.canonical_name.trim()
      const subName = sub.name.trim().slice(0, MAX_TEXT)
      if (!isActive(sub) || !validSlug(subSlug) || subName === '' || subSeen.has(subSlug)) continue
      subSeen.add(subSlug)
      subcategories.push({ slug: subSlug, name: subName })
      if (subcategories.length === MAX_SUBCATEGORIES) break
    }

    entries.push({ slug, name, subcategories })
    if (entries.length === MAX_CATEGORIES) break
  }
  return entries
}

/** A slug is an identifier: it can't be shortened the way a name can. */
function validSlug(slug: string): boolean {
  return slug.length > 0 && slug.length <= MAX_TEXT
}

/** The categories a draft can land on: the same filter `toCatalog` sends. */
export function expenseCategories(categories: ScanCategory[]): ScanCategory[] {
  return categories.filter((c) => isActive(c) && isExpense(c))
}
