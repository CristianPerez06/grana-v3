import type { GranaDbClient } from '@grana/backend'
import { resolveAccountAvatar, type ResolvedAccountAvatar } from '@grana/ui-contracts'

// Option catalog for the movement filters sheet, shared by every surface that
// offers one: the web `/activity` feed, the web account detail, the mobile
// Movimientos tab and the mobile account detail.
//
// The options come from the CATALOG (active accounts + active categories), not
// from the rows a surface happens to have loaded. On the paginated feed that is
// the only correct source: deriving them from the loaded page would grow the
// filter menu every time the user pressed "load more". The trade-off is that an
// option may yield zero rows on a given surface — which is what the
// no-results empty state exists to explain.

export type MovementFilterOptions = {
  accounts: Array<{
    id: string
    name: string
    type: 'cash' | 'bank' | 'credit'
    avatar: ResolvedAccountAvatar
  }>
  categories: Array<{
    id: string
    name: string
    type: 'income' | 'expense' | 'both'
    canonical_name: string
    user_id: string | null
    household_id: string | null
    icon: string | null
    color: string | null
  }>
  /**
   * Every active subcategory the person can use, of every category. The panel's
   * category choice drills into them without a second read (spec `activity`:
   * «Categoría: se elige como en el alta de movimiento»).
   */
  subcategories: Array<{
    id: string
    name: string
    category_id: string
    canonical_name: string
    user_id: string | null
  }>
}

export async function getMovementFilterOptions(supabase: GranaDbClient): Promise<MovementFilterOptions> {
  const [accountsResult, categoriesResult, subcategoriesResult] = await Promise.all([
    supabase
      .from('accounts')
      .select('id, name, type, color_key, icon_key, institution:institutions(brand_color, icon_type)')
      .eq('is_active', true)
      .order('type')
      .order('name'),
    supabase
      .from('categories')
      .select('id, name, type, canonical_name, user_id, household_id, icon, color')
      .eq('is_active', true)
      .order('type')
      .order('name'),
    // All of them, not only the filtered category's: the category choice
    // drills into any category. A small catalog (a few dozen system rows plus
    // the person's own), so one read beats one per drill.
    supabase
      .from('subcategories')
      .select('id, name, category_id, canonical_name, user_id')
      .eq('is_active', true)
      .order('name'),
  ])

  if (accountsResult.error) throw accountsResult.error
  if (categoriesResult.error) throw categoriesResult.error
  if (subcategoriesResult.error) throw subcategoriesResult.error

  const accountRows = (accountsResult.data ?? []) as unknown as Array<{
    id: string
    name: string
    type: 'cash' | 'bank' | 'credit'
    color_key: string | null
    icon_key: string | null
    institution: { brand_color: string | null; icon_type: string | null } | null
  }>

  return {
    accounts: accountRows.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      avatar: resolveAccountAvatar(a, a.institution),
    })),
    categories: (categoriesResult.data ?? []) as MovementFilterOptions['categories'],
    subcategories: (subcategoriesResult.data ??
      []) as MovementFilterOptions['subcategories'],
  }
}
