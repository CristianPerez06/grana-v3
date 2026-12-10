import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import {
  KEYBOARD_BOTTOM_OFFSET,
  KeyboardAwareScrollView,
} from '../../../../components/layout/keyboard-aware-scroll-view'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Settings } from 'lucide-react-native'
import { getTodayAR } from '@grana/money-logic'
import {
  getHousehold,
  getHouseholdDebt,
  getHouseholdOutlook,
  getPendingSettlements,
  getSharedAccruedMovements,
  getSharedExpenses,
} from '../../../../lib/shared/queries'
import { PageHeader } from '../../../../components/ui/PageHeader'
import { MonthNavigator } from '../../../../components/ui/MonthNavigator'
import { QuickAddFab } from '../../../../components/transactions/QuickAddFab'
import { SetupForm } from '../../../../components/shared/SetupForm'
import { InviteCard } from '../../../../components/shared/InviteCard'
import { SharedHero } from '../../../../components/shared/SharedHero'
import { DebtSection } from '../../../../components/shared/DebtSection'
import { OutlookSection } from '../../../../components/shared/OutlookSection'
import { RecentSharedList } from '../../../../components/shared/RecentSharedList'
import { PendingSettlementCard } from '../../../../components/shared/PendingSettlementCard'
import {
  HeroSkeleton,
  HogarHomeSkeleton,
  ListCardSkeleton,
} from '../../../../components/shared/HogarSkeleton'
import { CARD } from '../../../../components/shared/ui'
import { useLocale, useT } from '../../../../lib/locale-context'
import { colors } from '../../../../lib/colors'

const ymOf = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`

/** `YYYY-MM` of the month before the given one. */
const previousYm = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

export default function HomeScreen() {
  const t = useT()
  const router = useRouter()

  const householdQuery = useQuery({ queryKey: ['shared', 'household'], queryFn: getHousehold })
  const household = householdQuery.data ?? null
  const isActive = (household?.members.length ?? 0) >= 2

  const settingsAction = (
    <Pressable
      hitSlop={8}
      disabled={!household}
      onPress={() => router.push('/home/settings')}
      accessibilityRole="button"
      accessibilityLabel={t('shared.settings.title')}
      style={{ opacity: household ? 1 : 0.4 }}
    >
      <Settings size={22} color={colors.white} strokeWidth={1.9} />
    </Pressable>
  )

  return (
    <View className="flex-1 bg-page">
      <PageHeader title={household?.name ?? t('shared.title')} actions={settingsAction} />

      {/* Keyboard-aware scroller instead of FormScreen: this is a tab root, and
          the FAB has to stay a sibling of the scroller (FormScreen puts every
          child inside it). The no-household branch renders SetupForm inline. */}
      <KeyboardAwareScrollView
        bottomOffset={KEYBOARD_BOTTOM_OFFSET}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-6 pt-6 pb-28"
      >
        {householdQuery.isPending ? (
          <HogarHomeSkeleton />
        ) : householdQuery.isError ? (
          <View className={`${CARD} p-5`}>
            <Text className="text-sm text-text-muted">{t('shared.dashboard.empty')}</Text>
          </View>
        ) : !household ? (
          <SetupForm />
        ) : !isActive ? (
          <WaitingState />
        ) : (
          <ActiveState
            youId={household.members[0].userId}
            youName={household.members[0].fullName}
            partnerName={household.members[1].fullName}
            members={household.members}
          />
        )}
      </KeyboardAwareScrollView>

      {isActive ? <QuickAddFab /> : null}
    </View>
  )
}

function WaitingState() {
  const t = useT()
  return (
    <View className="flex-col gap-4">
      <View className={`${CARD} flex-col gap-1 p-5`}>
        <Text className="text-lg font-semibold text-text">
          {t('shared.dashboard.waiting_title')}
        </Text>
        <Text className="text-sm text-text-muted">{t('shared.dashboard.waiting_hint')}</Text>
      </View>
      <InviteCard />
    </View>
  )
}

function ActiveState({
  youId,
  youName,
  partnerName,
  members,
}: {
  youId: string
  youName: string
  partnerName: string
  /** Household members, current user first (stable colour per person). */
  members: { userId: string; fullName: string }[]
}) {
  const t = useT()
  const locale = useLocale()

  const today = getTodayAR()
  const current = { year: today.getFullYear(), month: today.getMonth() + 1 }
  const [sel, setSel] = useState(current)
  const ym = ymOf(sel.year, sel.month)
  const prevYm = previousYm(ym)
  const intlLocale = locale === 'en' ? 'en-US' : 'es-AR'

  const monthLabel = new Date(sel.year, sel.month - 1, 1)
    .toLocaleDateString(intlLocale, { month: 'long', year: 'numeric' })
    .replace(/^\w/, (c) => c.toUpperCase())

  // Just the month name, lowercase: the comparison line reads "20% más que en
  // octubre", so the year would be noise and a capital letter mid-sentence.
  const [prevYear, prevMonth] = prevYm.split('-').map(Number)
  const prevMonthLabel = new Date(prevYear, prevMonth - 1, 1).toLocaleDateString(intlLocale, {
    month: 'long',
  })

  const debtQuery = useQuery({ queryKey: ['shared', 'debt'], queryFn: () => getHouseholdDebt() })
  const outlookQuery = useQuery({ queryKey: ['shared', 'outlook'], queryFn: () => getHouseholdOutlook() })
  const pendingQuery = useQuery({ queryKey: ['shared', 'pending'], queryFn: getPendingSettlements })
  const accruedQuery = useQuery({
    queryKey: ['shared', 'accrued', ym],
    queryFn: () => getSharedAccruedMovements(ym),
  })
  // The comparison's own read. It never blocks the hero: while it lands, the
  // line is simply absent — a figure with no comparison is still an answer.
  const priorQuery = useQuery({
    queryKey: ['shared', 'accrued', prevYm],
    queryFn: () => getSharedAccruedMovements(prevYm),
  })
  const recentQuery = useQuery({
    queryKey: ['shared', 'recent', ym],
    queryFn: () => getSharedExpenses({ month: ym }),
  })

  const monthIndex = (y: number, m: number) => y * 12 + (m - 1)
  const canGoForward = monthIndex(sel.year, sel.month) < monthIndex(current.year, current.month)
  const shift = (delta: number) => {
    const idx = monthIndex(sel.year, sel.month) + delta
    setSel({ year: Math.floor(idx / 12), month: (idx % 12) + 1 })
  }

  return (
    <View className="flex-col gap-4">
      <MonthNavigator
        year={sel.year}
        month={sel.month}
        onPrev={() => shift(-1)}
        onNext={canGoForward ? () => shift(1) : undefined}
      />

      {accruedQuery.isPending ? (
        <HeroSkeleton />
      ) : (
        <SharedHero
          items={accruedQuery.data ?? []}
          priorItems={priorQuery.data ?? []}
          monthLabel={monthLabel}
          prevMonthLabel={prevMonthLabel}
          members={members}
        />
      )}

      {debtQuery.data && (
        <DebtSection
          debt={debtQuery.data}
          youId={youId}
          youName={youName}
          partnerName={partnerName}
        />
      )}

      {!outlookQuery.isPending && (
        <OutlookSection outlook={outlookQuery.data ?? null} debt={debtQuery.data ?? null} youId={youId} />
      )}

      {(pendingQuery.data ?? []).length > 0 && (
        <View className="flex-col gap-3">
          <Text className="px-1 text-sm font-extrabold text-text">
            {t('shared.settle.pending_title')}
          </Text>
          {pendingQuery.data!.map((s) => (
            <PendingSettlementCard key={s.id} settlement={s} />
          ))}
        </View>
      )}

      {recentQuery.isPending ? (
        <ListCardSkeleton />
      ) : (
        <RecentSharedList items={recentQuery.data ?? []} youId={youId} />
      )}
    </View>
  )
}
