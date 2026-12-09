import 'react-native-url-polyfill/auto'

import * as SecureStore from 'expo-secure-store'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@grana/backend'
import { AppState } from 'react-native'

import { withDataClient } from './interim-client'
import { registerSessionRefresh } from './session-refresh'
import { registerSessionWatch } from './session-watch'

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!

const auth = createClient<Database>(url, key, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
})

export const supabase = withDataClient(auth, url, key)

registerSessionRefresh(AppState, supabase.auth)
registerSessionWatch(AppState, supabase.auth)
