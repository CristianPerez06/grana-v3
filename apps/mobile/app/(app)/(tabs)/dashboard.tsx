import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { colors } from '../../../lib/colors'
import { formatDateISO, getTodayAR } from '../../../lib/date'
import { BalanceCard } from '../../../components/dashboard/BalanceCard'
import { CommittedSection } from '../../../components/dashboard/CommittedSection'
import { DashboardHeader } from '../../../components/dashboard/DashboardHeader'
import { DashboardMonthProvider } from '../../../components/dashboard/DashboardMonthContext'
import { SharedStrip } from '../../../components/dashboard/SharedStrip'
import { SpentCard } from '../../../components/dashboard/SpentCard'
import { SpendingOverviewContainer } from '../../../components/dashboard/SpendingOverviewContainer'
import { SaveSuggestionStrip } from '../../../components/savings/SaveSuggestionStrip'
import { ReviewPendingAlert } from '../../../components/recurrences/ReviewPendingAlert'
import { QuickAddFab } from '../../../components/transactions/QuickAddFab'

export default function DashboardScreen() {
  const today = getTodayAR()
  // The dashboard always opens on the current month; the shared month provider
  // (header navigator) owns navigation in client state (no `?month=` param).
  const currentYear = today.getFullYear()
  const currentMonth = today.getMonth() + 1

  const queryClient = useQueryClient()

  // The pull-to-refresh indicator is bound to the gesture, NOT to in-flight
  // dashboard queries. Section-local fetches share the `['dashboard']` prefix
  // (e.g. the balance/breakdown queries when navigating months), so a
  // `useIsFetching(['dashboard'])`-derived flag would falsely engage the top
  // RefreshControl on every arrow tap and shove the scroll down. Instead we
  // hold `refreshing` for exactly the pull: `invalidateQueries` resolves once
  // the refetches settle.
  const [refreshing, setRefreshing] = useState(false)

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } finally {
      setRefreshing(false)
    }
  }, [queryClient])

  // Reset the selected month when leaving the tab: bump the key so the month
  // provider remounts on the current month at the next focus. Expo Router keeps
  // tab screens mounted by default, so the natural unmount-on-leave doesn't
  // happen — we force a remount via key.
  //
  // The eye toggle used to ride along on this same remount, which is why it
  // forgot itself on every tab change. It no longer does: its state lives in
  // the app-wide preferences and persists by design.
  const [monthKey, setMonthKey] = useState(0)
  useFocusEffect(
    useCallback(() => {
      return () => {
        setMonthKey((k) => k + 1)
      }
    }, []),
  )

  return (
    <DashboardMonthProvider key={monthKey} currentYear={currentYear} currentMonth={currentMonth}>
      <View className="flex-1 bg-page">
        <DashboardHeader todayISO={formatDateISO(today)} />
        <ScrollView
          contentContainerClassName="px-6 pt-6 pb-28"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.textSoft}
              colors={[colors.textSoft]}
            />
          }
        >
          {/* Each section owns its query and its in-card loading/error state;
              the shell only places them. A slow or failing section never
              blocks the others. */}
          {/* Same five blocks as web, in the same order, single column:
              saldo → cuánto gastaste → compromisos → en qué se fue →
              compartido. */}
          <View className="flex-col gap-3">
            {/* Vencimientos por revisar. Va en el INICIO porque es donde
                empieza la sesión: vivía solo en Movimientos y en el hub, así
                que un usuario podía tener vencimientos sin revisar y no
                enterarse nunca. El aviso de materialización vive en el layout,
                porque la generación corre en cualquier pantalla. Una sola
                línea que lleva a su pantalla: las filas ya no viven acá. */}
            <ReviewPendingAlert origin="dashboard" />
            {/* La sugerencia de guardar, arriba de la card porque su momento es
                "acabás de cobrar". Si no corresponde ofrecerla no renderiza
                nada y la card sube sola: no es una tarea pendiente. */}
            <SaveSuggestionStrip
              year={today.getFullYear()}
              month={today.getMonth() + 1}
            />
            <BalanceCard todayISO={formatDateISO(today)} />
            <SpentCard />
            <CommittedSection />
            <SpendingOverviewContainer />
            <SharedStrip />
          </View>
        </ScrollView>
        <QuickAddFab />
      </View>
    </DashboardMonthProvider>
  )
}
