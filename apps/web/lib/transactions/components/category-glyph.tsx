import {
  Briefcase,
  Bus,
  Clapperboard,
  Coins,
  CreditCard,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  Package,
  Plane,
  Receipt,
  RotateCcw,
  Shirt,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  categoryIconBackground,
  categoryIconKey,
  type CategoryIconKey,
} from '@grana/transactions'

// The one place web turns a category icon KEY (`@grana/transactions`) into a
// component. Native has its twin in `components/transactions/CategoryGlyph.tsx`.
const ICONS: Record<CategoryIconKey, LucideIcon> = {
  utensils: Utensils,
  sparkles: Sparkles,
  'graduation-cap': GraduationCap,
  clapperboard: Clapperboard,
  landmark: Landmark,
  home: House,
  receipt: Receipt,
  package: Package,
  shirt: Shirt,
  'heart-pulse': HeartPulse,
  zap: Zap,
  smartphone: Smartphone,
  bus: Bus,
  plane: Plane,
  laptop: Laptop,
  'trending-up': TrendingUp,
  coins: Coins,
  'rotate-ccw': RotateCcw,
  briefcase: Briefcase,
  tag: Tag,
}

export type GlyphCategory = {
  canonicalName: string | null
  isSystem: boolean
  icon: string | null
  color: string | null
}

/** A category row as the filter options / form load it → the glyph's shape. */
export const toGlyphCategory = (c: {
  canonical_name: string | null
  user_id: string | null
  household_id?: string | null
  icon?: string | null
  color?: string | null
}): GlyphCategory => ({
  canonicalName: c.canonical_name,
  isSystem: c.user_id == null && (c.household_id ?? null) == null,
  icon: c.icon ?? null,
  color: c.color ?? null,
})

type Props = {
  /** The category; `null` draws `fallback` on gray (structure movements). */
  category: GlyphCategory | null
  /** Icon for a movement with no category (transfer, exchange, …). */
  fallback?: LucideIcon
  /** `md` in the movement row, `sm` inside pickers and fields. */
  size?: 'sm' | 'md'
  /** Small card badge in the bottom-right corner (bought with a credit card). */
  cardBadge?: boolean
  /** Dashed border: the movement is dated after today. */
  future?: boolean
}

const BOX = { sm: 'size-6 rounded-md text-xs', md: 'size-9 rounded-xl text-base' }
const ICON = { sm: 14, md: 17 }

/**
 * The square at the start of a movement row (spec `activity`): the system
 * category's line icon in its colour over that colour at 38%, a person's own
 * category's emoji over the same background, or a neutral icon on gray.
 */
export const CategoryGlyph = ({
  category,
  fallback: Fallback = Tag,
  size = 'md',
  cardBadge = false,
  future = false,
}: Props) => {
  const mapped = category ? categoryIconKey(category) : null
  // A category the map does not know (a person's own, or a household copy that
  // reads as system) keeps its emoji when it has one; `tag` only as last resort.
  const key = mapped === 'tag' && category?.icon ? null : mapped
  const background = category ? categoryIconBackground(category.color) : null
  const Icon = key ? ICONS[key] : null
  const emoji = category && !key ? category.icon : null

  return (
    <span
      className={`relative grid shrink-0 place-items-center ${BOX[size]} ${
        background ? '' : 'bg-muted text-muted-foreground'
      } ${future ? 'border border-dashed border-text-soft' : ''}`}
      style={background ? { backgroundColor: background, color: category?.color ?? undefined } : undefined}
      aria-hidden
    >
      {Icon ? (
        <Icon size={ICON[size]} strokeWidth={2} />
      ) : emoji ? (
        <span>{emoji}</span>
      ) : (
        <Fallback size={ICON[size]} strokeWidth={2} />
      )}
      {cardBadge && (
        <span className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-[5px] bg-text text-card ring-2 ring-card">
          <CreditCard size={9} strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}
