import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Modal, Platform, Pressable, Text, View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { Camera, Mic, PenLine, Plus } from 'lucide-react-native'
import { QUICK_ADD_METRICS, quickAddFanOffset, type QuickAddFanProps } from '@grana/ui-contracts'
import { colors } from '../../lib/colors'
import { useT } from '../../lib/locale-context'

const M = QUICK_ADD_METRICS
const [DICTATE_ANGLE, WRITE_ANGLE, PHOTO_ANGLE] = M.fanAngles
/** Navy at 58%, the scrim of the mock (`docs/design/tab-bar-quick-add`). */
const SCRIM = 'rgba(11, 26, 43, 0.58)'
const FAN_LABEL_WIDTH = 80

type Frame = { x: number; y: number; width: number; height: number }

/**
 * The tab bar's central «+» and the fan it opens (spec `movement-form`, «El alta
 * rápida vive en el «+» central de la barra inferior y abre un abanico»). Twin
 * of the web `QuickAddFan`; the props and the geometry come from
 * `@grana/ui-contracts`, so the two draw the same thing.
 *
 * The tab bar is drawn outside the screen container, so a scrim made inside the
 * bar could not cover the screen. The fan opens in a transparent `Modal` (edge
 * to edge, like the `AppMenu`) holding the scrim, the three buttons and an «×»
 * redrawn exactly over the «+», measured with `measureInWindow` on open
 * (design § 6).
 *
 * Escribir and Foto navigate. The navigation waits for the `Modal` to be gone
 * (`onDismiss`, iOS): presenting the form while an RN Modal is still
 * dismissing can be refused there. Android has no `onDismiss` and no such
 * problem, so it runs right away.
 */
export function QuickAddFan({ onWrite, onPhoto, photoEnabled, disabled = false }: QuickAddFanProps) {
  const t = useT()
  const plusRef = useRef<View>(null)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [visible, setVisible] = useState(false)
  const pending = useRef<(() => void) | null>(null)
  const reduceMotion = useReducedMotion()
  // State, not a ref: the value is read while rendering (interpolations).
  const [progress] = useState(() => new Animated.Value(0))

  const open = () => {
    plusRef.current?.measureInWindow((x, y, width, height) => {
      setFrame({ x, y, width, height })
      setVisible(true)
    })
  }

  useEffect(() => {
    if (!visible) return
    if (reduceMotion) {
      progress.setValue(1)
      return
    }
    progress.setValue(0)
    Animated.timing(progress, {
      toValue: 1,
      duration: 240,
      easing: Easing.bezier(0.2, 0.9, 0.25, 1.15),
      useNativeDriver: true,
    }).start()
  }, [visible, reduceMotion, progress])

  const close = (then?: () => void) => {
    pending.current = then ?? null
    setVisible(false)
    if (Platform.OS !== 'ios') runPending()
  }

  const runPending = () => {
    const action = pending.current
    pending.current = null
    action?.()
  }

  return (
    <View className="flex-1 items-center gap-1 py-1">
      {/* `-31` keeps the slot as tall as a tab, so the bar does not grow; the
          translate lifts the «+» until its center sits on the bar's top edge
          (half of it above the bar). Labels share a 14px line so the five line
          up. The ring in the bar's color lifts it off the content behind. */}
      <View
        ref={plusRef}
        collapsable={false}
        style={{ marginTop: -31, transform: [{ translateY: -13 }] }}
      >
        <Pressable
          onPress={open}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={t('nav.quick_add.open')}
          accessibilityState={{ disabled, expanded: false }}
          style={{
            width: M.plusSize + M.plusRing * 2,
            height: M.plusSize + M.plusRing * 2,
            margin: -M.plusRing,
            borderRadius: 999,
            borderWidth: M.plusRing,
            borderColor: colors.card,
            backgroundColor: colors.positive,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: disabled ? 0.6 : 1,
          }}
          className="shadow-lg"
        >
          <Plus size={30} strokeWidth={2.5} color={colors.white} />
        </Pressable>
      </View>
      <Text className="text-[10px] font-bold leading-[14px]" style={{ color: colors.emeraldDeep }}>
        {t('nav.quick_add.new')}
      </Text>

      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => close()}
        onDismiss={runPending}
      >
        <Animated.View style={{ flex: 1, opacity: progress }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('nav.quick_add.close')}
            onPress={() => close()}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: SCRIM }}
          />
        </Animated.View>

        {frame && (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: frame.x + frame.width / 2,
              top: frame.y + frame.height / 2,
              width: 0,
              height: 0,
            }}
          >
            <FanItem angle={DICTATE_ANGLE} progress={progress} label={t('nav.quick_add.dictate')} off>
              <Mic size={24} strokeWidth={2} color="rgba(255,255,255,0.55)" />
            </FanItem>
            <FanItem
              angle={WRITE_ANGLE}
              progress={progress}
              label={t('nav.quick_add.write')}
              onPress={() => close(onWrite)}
            >
              <PenLine size={24} strokeWidth={2} color={colors.emeraldDeep} />
            </FanItem>
            <FanItem
              angle={PHOTO_ANGLE}
              progress={progress}
              label={t('nav.quick_add.photo')}
              off={!photoEnabled}
              onPress={photoEnabled ? () => close(onPhoto) : undefined}
            >
              <Camera
                size={24}
                strokeWidth={2}
                color={photoEnabled ? colors.emeraldDeep : 'rgba(255,255,255,0.55)'}
              />
            </FanItem>

            {/* The «×»: the «+» redrawn in place, rotated, without its ring. */}
            <Pressable
              onPress={() => close()}
              accessibilityRole="button"
              accessibilityLabel={t('nav.quick_add.close')}
              accessibilityState={{ expanded: true }}
              style={{
                position: 'absolute',
                left: -M.plusSize / 2,
                top: -M.plusSize / 2,
                width: M.plusSize,
                height: M.plusSize,
                borderRadius: 999,
                backgroundColor: colors.positive,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              className="shadow-lg"
            >
              <Animated.View
                style={{
                  transform: [
                    {
                      rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }),
                    },
                  ],
                }}
              >
                <Plus size={30} strokeWidth={2.5} color={colors.white} />
              </Animated.View>
            </Pressable>
          </View>
        )}
      </Modal>
    </View>
  )
}

function FanItem({
  angle,
  progress,
  label,
  off = false,
  onPress,
  children,
}: {
  angle: number
  progress: Animated.Value
  label: string
  off?: boolean
  onPress?: () => void
  children: React.ReactNode
}) {
  const { x, y } = quickAddFanOffset(angle)
  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        width: FAN_LABEL_WIDTH,
        left: -FAN_LABEL_WIDTH / 2,
        top: -M.fanButton / 2,
        alignItems: 'center',
        gap: 6,
        opacity: progress,
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
        ],
      }}
    >
      <Pressable
        onPress={off ? undefined : onPress}
        disabled={off}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: off }}
        style={{
          width: M.fanButton,
          height: M.fanButton,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: off ? 'rgba(255,255,255,0.22)' : colors.card,
        }}
        className={off ? undefined : 'shadow-lg'}
      >
        {children}
      </Pressable>
      <Text
        className="text-xs font-bold"
        style={{
          color: off ? 'rgba(255,255,255,0.5)' : colors.white,
          textShadowColor: 'rgba(0,0,0,0.25)',
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 2,
        }}
      >
        {label}
      </Text>
    </Animated.View>
  )
}
