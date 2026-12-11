import { useEffect } from 'react'
import { Stack, useRouter } from 'expo-router'
import { storedAccount } from '../../lib/backend'

export default function OnboardingLayout() {
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      const account = await storedAccount()
      if (cancelled) return
      if (!account) router.replace('/(auth)/login')
    }
    check()
    return () => {
      cancelled = true
    }
  }, [router])

  return <Stack screenOptions={{ headerShown: false }} />
}
