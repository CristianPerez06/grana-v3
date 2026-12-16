import { Pressable, Text, View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter, useSegments } from 'expo-router'
import { Home, List, Menu, Users } from 'lucide-react-native'
import { QUICK_ADD_METRICS } from '@grana/ui-contracts'
import { colors } from '../../lib/colors'
import { useT } from '../../lib/locale-context'
import { receiptScanConfig } from '../../lib/receipt-scan/client'
import { isLoadScreen, isMenuSection } from '../../lib/tab-bar-visibility'
import { QuickAddFan } from './QuickAddFan'

/**
 * How far the «+» rises above the tab bar, over the screen's content. Every
 * screen that shows the tab bar adds it to the bottom padding of its scroll
 * content, so the «+» never covers the last row (design § 8).
 */
export const TAB_BAR_OVERHANG = QUICK_ADD_METRICS.overhang

/**
 * Bottom padding for the scroll content of a screen that shows the tab bar and
 * sets it through `contentContainerStyle`: the usual 24 plus the overhang.
 */
export const TAB_BAR_CONTENT_PADDING = TAB_BAR_OVERHANG + 24

/**
 * The overhang as the last child of a scroll content styled with
 * `contentContainerClassName`. A spacer rather than a style: NativeWind maps
 * that class name onto `contentContainerStyle`, and the two collide.
 */
export function TabBarSpacer() {
  return <View style={{ height: TAB_BAR_OVERHANG }} />
}

type TabRoute = { key: string; name: string }
type TabBarNavigation = {
  emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
    defaultPrevented: boolean
  }
  navigate: (name: string, params?: object) => void
}
type TabBarState = { index: number; routes: TabRoute[] }

type IconType = React.ComponentType<{ color?: string; size?: number; strokeWidth?: number }>

type SlotKind = 'tab' | 'tab-disabled' | 'menu'

type SlotConfig = {
  kind: SlotKind
  icon?: IconType
  labelKey?: string
}

const SLOT_CONFIG: Record<string, SlotConfig> = {
  dashboard: { kind: 'tab', icon: Home, labelKey: 'nav.dashboard' },
  activity: { kind: 'tab', icon: List, labelKey: 'nav.movements' },
  home: { kind: 'tab', icon: Users, labelKey: 'nav.home' },
  menu: { kind: 'menu' },
}

type Props = {
  state: TabBarState
  navigation: TabBarNavigation
  onMenuPress: () => void
  menuActive: boolean
}

export function TabBar({ state, navigation, onMenuPress, menuActive }: Props) {
  const t = useT()
  const insets = useSafeAreaInsets()
  const segments = useSegments()
  // Selector form on purpose: the tab bar only cares about visibility, so it
  // does not re-render on every height frame while the keyboard animates.
  const keyboardVisible = useKeyboardState((s) => s.isVisible)

  const router = useRouter()

  // The tab bar shows everywhere except on load screens inside a tab's stack
  // (spec `mobile-app-shell`); inside a section reached from the menu it marks
  // Menú. Both rules live in `lib/tab-bar-visibility.ts`.
  if (isLoadScreen(segments)) return null
  const markMenu = menuActive || isMenuSection(segments)
  // Foto is off when the build carries no receipt-scan service config.
  const scanEnabled = receiptScanConfig() !== null

  // The tab bar is rendered by the navigator OUTSIDE the screen container, so it
  // stays pinned to the bottom edge even with the keyboard open — sitting
  // between the form content and the top of the keyboard, eating the vertical
  // space the focused field needs. It offers no useful navigation mid-edit, so
  // it steps aside and comes back on dismiss.
  if (keyboardVisible) return null

  return (
    <View
      className="flex-row items-end gap-1 rounded-t-xl border-t border-border-soft bg-card px-2 pt-[14px]"
      style={{ paddingBottom: Math.max(14, insets.bottom) }}
    >
      {state.routes.map((route, index) => {
        const slot = SLOT_CONFIG[route.name]
        if (!slot) return null

        // The «+» is not a route: it takes the middle slot, right before Hogar.
        const quickAdd =
          route.name === 'home' ? (
            <QuickAddFan
              key="quick-add"
              photoEnabled={scanEnabled}
              onWrite={() => router.push('/activity/new')}
              onPhoto={() => router.push({ pathname: '/activity/new', params: { scan: '1' } })}
            />
          ) : null

        if (slot.kind === 'menu') {
          return <MenuTab key={route.key} onPress={onMenuPress} active={markMenu} />
        }

        if (slot.kind === 'tab-disabled') {
          return <DisabledTab key={route.key} icon={slot.icon!} labelKey={slot.labelKey!} />
        }

        const isFocused = state.index === index && !markMenu
        const color = isFocused ? colors.positive : colors.textSoft
        const Icon = slot.icon!

        const handlePress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          })
          if (!event.defaultPrevented) {
            // Actividad seeds its filters from its params (spec `activity`):
            // the tab opens it clean, so it hands its root screen EMPTY params
            // explicitly — otherwise the stack would keep the ones the last
            // filtered entry (dashboard, Hogar) brought.
            if (route.name === 'activity') navigation.navigate('activity', { screen: 'index', params: {} })
            else navigation.navigate(route.name)
          }
        }

        const tab = (
          <Pressable
            key={route.key}
            onPress={handlePress}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            className="flex-1 items-center gap-1 py-1"
          >
            <View
              className="h-[3px] w-6 rounded-full"
              style={{ backgroundColor: isFocused ? colors.positive : 'transparent' }}
            />
            <Icon size={22} strokeWidth={1.9} color={color} />
            <Text
              className="text-[10px] leading-[14px]"
              style={{ color, fontWeight: isFocused ? '700' : '500' }}
            >
              {t(slot.labelKey!)}
            </Text>
          </Pressable>
        )
        return quickAdd ? [quickAdd, tab] : tab
      })}
    </View>
  )
}

/** Menú looks like any other tab; it opens the `AppMenu` instead of navigating. */
function MenuTab({ onPress, active }: { onPress: () => void; active: boolean }) {
  const t = useT()
  const color = active ? colors.positive : colors.textSoft
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('nav.open_menu')}
      accessibilityState={active ? { selected: true } : {}}
      className="flex-1 items-center gap-1 py-1"
    >
      <View
        className="h-[3px] w-6 rounded-full"
        style={{ backgroundColor: active ? colors.positive : 'transparent' }}
      />
      <Menu size={22} strokeWidth={1.9} color={color} />
      <Text className="text-[10px] leading-[14px]" style={{ color, fontWeight: active ? '700' : '500' }}>
        {t('nav.menu')}
      </Text>
    </Pressable>
  )
}

function DisabledTab({ icon: Icon, labelKey }: { icon: IconType; labelKey: string }) {
  const t = useT()
  return (
    <View
      className="flex-1 items-center gap-1 py-1 opacity-50"
      accessibilityRole="button"
      accessibilityState={{ disabled: true }}
      accessibilityHint={t('nav.coming_soon')}
    >
      <View className="h-[3px] w-6 rounded-full" />
      <Icon size={22} strokeWidth={1.9} color={colors.textSoft} />
      <Text className="text-[10px] font-medium" style={{ color: colors.textSoft }}>
        {t(labelKey)}
      </Text>
      <Text className="text-[8px] font-medium" style={{ color: colors.textSoft }}>
        {t('nav.coming_soon')}
      </Text>
    </View>
  )
}
