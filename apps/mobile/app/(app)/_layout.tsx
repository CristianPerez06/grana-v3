import { useEffect } from 'react'
import { Stack, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { supabase } from '../../lib/supabase'
import { hasRecoveryClaim } from '../../lib/recovery'
import { PreferencesProvider } from '../../lib/preferences-context'
import { RecurrenceMaterializationProvider } from '../../lib/recurrences/materialization-context'
import { MaterializationNoticeSlot } from '../../components/recurrences/MaterializationNotice'
import { FORM_MODAL_OPTIONS } from '../../components/layout/form-modal-options'

export const unstable_settings = { initialRouteName: '(tabs)' }

export default function AppLayout() {
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (cancelled) return
      if (!session) {
        router.replace('/(auth)/login')
        return
      }
      if (hasRecoveryClaim(session.access_token)) {
        router.replace('/(auth)/new-password')
        return
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_completed_at')
        .eq('id', session.user.id)
        .maybeSingle()
      if (cancelled) return
      if (!profile?.onboarding_completed_at) {
        router.replace('/(onboarding)/welcome')
      }
    }
    check()
    return () => {
      cancelled = true
    }
  }, [router])

  return (
    <PreferencesProvider>
      {/* Materialization runs HERE, not on the recurrences hub: tying it there
          meant the feed showed occurrences it never produced, so a user who only
          opened the feed depended on having visited the hub. */}
      <RecurrenceMaterializationProvider>
      <StatusBar style="light" />
      {/* The notice sits above every screen, so it — not the header — owns the
          top inset while it is there. The slot wraps the navigator because that
          is what it has to tell: see `MaterializationNoticeSlot`. Renders
          nothing, and takes nothing, when there is nothing to say. */}
      <MaterializationNoticeSlot>
      {/* Two layers, on purpose. The tabs (and every section the tab bar and
          the menu reach) are one screen of this stack; every create/edit screen
          lives in `(forms)` and is presented OVER that layer, so it rises from
          the bottom and closes back to wherever it was opened — the dashboard's
          +, a card's detail, the feed — without switching tabs underneath. Spec
          `mobile-app-shell`, "Cada pantalla nativa se presenta según lo que la
          persona hace en ella". `(tabs)` is declared first: it is the initial
          route, and `unstable_settings` keeps it under a form opened by link. */}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(forms)" options={FORM_MODAL_OPTIONS} />
      </Stack>
      </MaterializationNoticeSlot>
      </RecurrenceMaterializationProvider>
    </PreferencesProvider>
  )
}
