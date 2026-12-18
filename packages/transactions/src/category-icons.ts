// The line icon of each SYSTEM category, for the movement row (spec `activity`:
// «La fila de movimiento muestra ícono de categoría, jerarquía y color
// semántico»). A pure map from the canonical name (seed `0002_seed_catalog`) to
// an icon KEY; each app turns the key into its own component — `lucide-react`
// on web, `lucide-react-native` on native — in one file of its own.
//
// A category the person created keeps the emoji they chose, so it has no key.

export type CategoryIconKey =
  | 'utensils'
  | 'sparkles'
  | 'graduation-cap'
  | 'clapperboard'
  | 'landmark'
  | 'home'
  | 'receipt'
  | 'package'
  | 'shirt'
  | 'heart-pulse'
  | 'zap'
  | 'smartphone'
  | 'bus'
  | 'plane'
  | 'laptop'
  | 'trending-up'
  | 'coins'
  | 'rotate-ccw'
  | 'briefcase'
  | 'tag'

/** Every system category of the seed, by canonical name. */
export const SYSTEM_CATEGORY_ICONS: Readonly<Record<string, CategoryIconKey>> = {
  comida: 'utensils',
  'cuidado-personal': 'sparkles',
  educacion: 'graduation-cap',
  entretenimiento: 'clapperboard',
  financiero: 'landmark',
  hogar: 'home',
  impuestos: 'receipt',
  'otros-gastos': 'package',
  'ropa-y-calzado': 'shirt',
  salud: 'heart-pulse',
  servicios: 'zap',
  tecnologia: 'smartphone',
  transporte: 'bus',
  'viajes-escapadas': 'plane',
  'financiero-ingresos': 'landmark',
  freelance: 'laptop',
  inversiones: 'trending-up',
  'otros-ingresos': 'coins',
  'reintegros-cashback': 'rotate-ccw',
  sueldo: 'briefcase',
}

/**
 * The icon key of a category, or `null` when the row should show the
 * category's own emoji (a category the person created). A system category the
 * map does not know yet falls back to `tag`, so a new seed row never renders
 * without an icon.
 */
export function categoryIconKey(category: {
  canonicalName: string | null
  isSystem: boolean
}): CategoryIconKey | null {
  if (!category.isSystem) return null
  if (!category.canonicalName) return 'tag'
  return SYSTEM_CATEGORY_ICONS[category.canonicalName] ?? 'tag'
}

/**
 * The background of the row's icon: the category colour at 38% opacity, as an
 * 8-digit hex. `null` for a colour that is not a 6-digit hex.
 */
export function categoryIconBackground(color: string | null | undefined): string | null {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return null
  return `${color}61`
}
