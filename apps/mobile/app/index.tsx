import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { Redirect } from 'expo-router'
import { type Landing, landingFor } from '../lib/landing'

export default function Index() {
  const [target, setTarget] = useState<Landing | null>(null)

  useEffect(() => {
    landingFor()
      .then(setTarget)
      .catch(() => setTarget('/(auth)/login'))
  }, [])
  if (target === null) {
    return (
      <View className="flex-1 items-center justify-center bg-page">
        <ActivityIndicator />
      </View>
    )
  }

  return <Redirect href={target} />
}
