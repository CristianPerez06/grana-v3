import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

type Props = {
  /** NativeWind utilities for sizing, border-radius and (optionally) base color. */
  className?: string
}

// Matches Tailwind's `animate-pulse` (2s cycle, 1.0 → 0.5 → 1.0, ease-in-out).
// The wide range matters: the skeleton fill is faint on white surfaces, so a
// narrow opacity delta makes the pulse imperceptible.
const PULSE_DURATION_MS = 2000
const PULSE_MIN_OPACITY = 0.5
const STATIC_OPACITY = 0.7

export const SkeletonBlock = ({ className }: Props) => {
  const opacity = useSharedValue(1)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = STATIC_OPACITY
      return
    }
    opacity.value = withRepeat(
      withTiming(PULSE_MIN_OPACITY, {
        duration: PULSE_DURATION_MS,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    )
  }, [opacity, reduceMotion])

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }))

  // Animated.View only drives opacity; the inner `View` handles sizing/color/
  // radius via NativeWind. Passing both `className` AND `style={animatedStyle}`
  // on the same Animated.View made NativeWind skip the className processing,
  // collapsing the block to 0×0 — splitting the responsibilities avoids that.
  //
  // Note: `bg-fill-muted`, a translucent navy, and not a grey of the palette.
  // A solid grey is invisible on the grey page (`page` and `border-soft` are
  // almost the same colour); the translucent fill darkens whatever is under it,
  // so a skeleton shows on the page and inside a card alike (spec
  // `ui-foundations`). Not `bg-muted` either: in the tokens `muted` is
  // `var(--fill-muted)`, a CSS variable that resolves on web but is an
  // unparseable string on native, which leaves the block transparent.
  return (
    <Animated.View style={animatedStyle}>
      <View className={`bg-fill-muted ${className ?? ''}`} />
    </Animated.View>
  )
}
