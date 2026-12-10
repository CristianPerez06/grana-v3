import { View } from 'react-native'
import { SkeletonBlock } from '../ui/SkeletonBlock'
import { CARD } from './ui'

// Hero-shaped skeleton on the navy surface (the light block reads as translucent
// white over navy, matching the dashboard's HeroSkeleton).
//
// It tracks the real hero section by section — figure, comparison line, own
// share, "quién puso la plata", "en qué gastaron" — because a placeholder
// shorter than what replaces it makes the whole screen jump when the read lands.

/** Heading + stacked bar + `rows` legend lines: the shape both breakdowns share. */
const BarSection = ({ rows }: { rows: number }) => (
  <View className="mt-4 border-t border-white/10 pt-4">
    <SkeletonBlock className="h-3 w-32 rounded" />
    <View className="mt-3">
      <SkeletonBlock className="h-2.5 w-full rounded-md" />
    </View>
    <View className="mt-3 gap-2">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} className="flex-row items-center gap-2">
          <SkeletonBlock className="h-2.5 w-2.5 rounded-sm" />
          <SkeletonBlock className="h-3.5 flex-1 rounded" />
          <SkeletonBlock className="h-3.5 w-16 rounded" />
        </View>
      ))}
    </View>
  </View>
)

export function HeroSkeleton() {
  return (
    <View className="overflow-hidden rounded-3xl bg-navy p-5">
      {/* Title alone; then the two figures on the left against the comparison on
          the right; then the own share. */}
      <SkeletonBlock className="h-3 w-40 rounded" />
      <View className="mt-2 flex-row items-start justify-between gap-3">
        <View>
          <SkeletonBlock className="h-9 w-44 rounded" />
          <View className="mt-2.5">
            <SkeletonBlock className="h-6 w-28 rounded-full" />
          </View>
        </View>
        <View className="items-center">
          <SkeletonBlock className="h-[22px] w-20 rounded" />
          <View className="mt-1">
            <SkeletonBlock className="h-3 w-24 rounded" />
          </View>
        </View>
      </View>
      <View className="mt-3">
        <SkeletonBlock className="h-3 w-36 rounded" />
      </View>
      <BarSection rows={2} />
      <BarSection rows={3} />
    </View>
  )
}

// A generic list card skeleton (header + rows), for the recents / ledger.
export function ListCardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View className={CARD}>
      <View className="border-b border-border-soft px-4 py-3.5">
        <SkeletonBlock className="h-4 w-40 rounded" />
      </View>
      {Array.from({ length: rows }).map((_, i) => (
        <View
          key={i}
          className={`flex-row items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-border-soft' : ''}`}
        >
          <SkeletonBlock className="h-9 w-9 rounded-xl" />
          <View className="flex-1 gap-1.5">
            <SkeletonBlock className="h-3.5 w-32 rounded" />
            <SkeletonBlock className="h-3 w-48 rounded" />
          </View>
          <SkeletonBlock className="h-3.5 w-16 rounded" />
        </View>
      ))}
    </View>
  )
}

// Full skeleton shell for the Hogar home while the household state resolves.
export function HogarHomeSkeleton() {
  return (
    <View className="flex-col gap-4">
      <SkeletonBlock className="h-9 w-full rounded-xl" />
      <HeroSkeleton />
      <ListCardSkeleton />
    </View>
  )
}
