import { Text, View } from 'react-native'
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
} from 'lucide-react-native'
import {
  categoryIconBackground,
  categoryIconKey,
  type CategoryIconKey,
} from '@grana/transactions'
import { colors } from '../../lib/colors'

// The one place native turns a category icon KEY (`@grana/transactions`) into a
// component. Twin of web's `lib/transactions/components/category-glyph.tsx`.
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

/** A category row as the catalogs load it → the glyph's shape. */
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
  fallback?: LucideIcon
  /** `md` in the movement row, `sm` inside pickers and fields. */
  size?: 'sm' | 'md'
  /** Small card badge in the bottom-right corner (bought with a credit card). */
  cardBadge?: boolean
  /** Dashed border: the movement is dated after today. */
  future?: boolean
}

const BOX = { sm: 'h-6 w-6 rounded-md', md: 'h-9 w-9 rounded-xl' }
const ICON = { sm: 14, md: 17 }

/**
 * The square at the start of a movement row (spec `activity`): the system
 * category's line icon in its colour over that colour at 38%, a person's own
 * category's emoji over the same background, or a neutral icon on gray.
 */
export function CategoryGlyph({
  category,
  fallback: Fallback = Tag,
  size = 'md',
  cardBadge = false,
  future = false,
}: Props) {
  const mapped = category ? categoryIconKey(category) : null
  // A category the map does not know keeps its emoji when it has one.
  const key = mapped === 'tag' && category?.icon ? null : mapped
  const background = category ? categoryIconBackground(category.color) : null
  const Icon = key ? ICONS[key] : null
  const emoji = category && !key ? category.icon : null
  const tint = (background && category?.color) || colors.textMuted

  return (
    <View
      className={`items-center justify-center ${BOX[size]} ${background ? '' : 'bg-border-soft'} ${
        future ? 'border border-dashed border-text-soft' : ''
      }`}
      style={background ? { backgroundColor: background } : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Icon ? (
        <Icon size={ICON[size]} color={tint} strokeWidth={2} />
      ) : emoji ? (
        <Text className={size === 'sm' ? 'text-xs' : 'text-base'}>{emoji}</Text>
      ) : (
        <Fallback size={ICON[size]} color={colors.textMuted} strokeWidth={2} />
      )}
      {cardBadge && (
        <View
          className="absolute -bottom-1 -right-1 h-4 w-4 items-center justify-center rounded-[5px] border-2 border-card bg-text"
        >
          <CreditCard size={8} color={colors.white} strokeWidth={2.5} />
        </View>
      )}
    </View>
  )
}
