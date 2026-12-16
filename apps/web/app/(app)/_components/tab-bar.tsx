'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, List, Menu, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { useKeyboardOpen } from '@/lib/use-keyboard-open'
import { isActive, isMenuSection } from '@/lib/nav'
import { fetchReceiptScanEnabled } from '@/lib/receipt-scan/client'
import { useMovementDrawer } from '@/lib/transactions/movement-drawer-context'
import { QuickAddFan } from '@/lib/transactions/components/quick-add-fan'

type TabSlot = {
  href: string
  labelKey: 'dashboard' | 'movements' | 'home'
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>
}

const TAB_SLOTS: TabSlot[] = [
  { href: '/dashboard', labelKey: 'dashboard', icon: Home },
  { href: '/activity', labelKey: 'movements', icon: List },
  { href: '/shared', labelKey: 'home', icon: Users },
]

/**
 * Five slots — Inicio · Actividad · «+» · Hogar · Menú — the same as the native
 * tab bar (`apps/mobile/components/layout/TabBar.tsx`), in the same order
 * (spec `web-app-shell`).
 *
 * Accounts, Cards, Savings and Settings hang off the menu instead of getting a
 * slot; on them the bar marks Menú. The shared destination is `/shared` on web
 * and `home` on native, labelled `nav.home` on both.
 *
 * The «+» opens the quick-add fan. It reads the movement drawer (null while the
 * drawer's catalogs load: the «+» renders disabled, never absent) and whether
 * the receipt reader is configured (the same query the form asks). It never
 * preselects an account: it does the same thing on every screen (spec
 * `movement-form`, «El «+» abre el alta sin ninguna cuenta elegida»).
 */
export const TabBar = ({
  onOpenMenu,
  menuOpen,
}: {
  onOpenMenu: () => void
  menuOpen: boolean
}) => {
  const pathname = usePathname()
  const tNav = useTranslations('nav')
  const keyboardOpen = useKeyboardOpen()
  const drawer = useMovementDrawer()
  const scanEnabledQ = useQuery({
    queryKey: ['receiptScanEnabled'],
    queryFn: fetchReceiptScanEnabled,
    staleTime: Infinity,
  })

  // Anchored to the bottom edge, the bar would sit on top of the keyboard — or
  // between it and the focused field, eating the room that field needs. It
  // offers nothing useful mid-edit, so it steps aside and returns on dismiss.
  // Native does the same, for the same reason.
  if (keyboardOpen) return null

  const menuActive = menuOpen || isMenuSection(pathname)

  return (
    <nav
      aria-label={tNav('open_menu')}
      className="fixed inset-x-0 bottom-0 z-30 flex items-end gap-1 rounded-t-xl border-t border-border-soft bg-card px-2 pt-[14px] pb-[max(14px,var(--safe-bottom))] md:hidden"
    >
      {TAB_SLOTS.slice(0, 2).map((slot) => (
        <Tab
          key={slot.href}
          slot={slot}
          label={tNav(slot.labelKey)}
          // Only one slot reads as active: with the menu open, or inside a
          // section reached from it, that slot is Menú.
          active={!menuActive && isActive(pathname, slot.href)}
        />
      ))}
      <QuickAddFan
        // Remounted per route, so a fan left open closes when the screen changes.
        key={pathname}
        disabled={!drawer}
        photoEnabled={scanEnabledQ.data === true}
        onWrite={() => drawer?.openCreate()}
        onPhoto={(file) => drawer?.openCreate({ scanFile: file })}
      />
      {TAB_SLOTS.slice(2).map((slot) => (
        <Tab
          key={slot.href}
          slot={slot}
          label={tNav(slot.labelKey)}
          active={!menuActive && isActive(pathname, slot.href)}
        />
      ))}
      <MenuTab label={tNav('menu')} onPress={onOpenMenu} active={menuActive} />
    </nav>
  )
}

const TabBody = ({
  icon: Icon,
  label,
  active,
}: {
  icon: TabSlot['icon']
  label: string
  active: boolean
}) => (
  <>
    {/* Indicator rail. Always in the layout, transparent when inactive, so
        switching tabs never shifts the icons by 3px. */}
    <span
      aria-hidden
      className={`h-[3px] w-6 rounded-full ${active ? 'bg-positive' : 'bg-transparent'}`}
    />
    <Icon size={22} strokeWidth={1.9} />
    <span className={`text-[10px] leading-[14px] ${active ? 'font-bold' : 'font-medium'}`}>
      {label}
    </span>
  </>
)

const tabClass = (active: boolean) =>
  `flex flex-1 flex-col items-center gap-1 py-1 transition-colors ${
    active ? 'text-positive' : 'text-text-soft'
  }`

const Tab = ({ slot, label, active }: { slot: TabSlot; label: string; active: boolean }) => (
  <Link href={slot.href} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
    <TabBody icon={slot.icon} label={label} active={active} />
  </Link>
)

/** Menú looks like any other tab; it opens the menu sheet instead of navigating. */
const MenuTab = ({
  label,
  onPress,
  active,
}: {
  label: string
  onPress: () => void
  active: boolean
}) => (
  <button
    type="button"
    onClick={onPress}
    aria-haspopup="dialog"
    className={`${tabClass(active)} cursor-pointer`}
  >
    <TabBody icon={Menu} label={label} active={active} />
  </button>
)
