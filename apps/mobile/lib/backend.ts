import 'react-native-url-polyfill/auto'

import { confirmSession } from '@grana/backend'
import * as SecureStore from 'expo-secure-store'
import { AppState } from 'react-native'

import { createBackend } from './backend-core'
import { config } from './config'
import { registerSessionWatch } from './session-watch'

/**
 * The app's one sign-in client and Data API client. Everything that reads or
 * writes imports `db` from here; the account screens use `clients` with the
 * shared operations in `@grana/backend`.
 */
const backend = createBackend({ config: config.neon, store: SecureStore })

export const {
  authClient,
  db,
  clients,
  throwawayAuthClient,
  storedAccount,
  onAccountChange,
  endSessionHere,
  getToken,
} = backend

registerSessionWatch(AppState, {
  confirm: () => confirmSession(backend.auth),
  endHere: endSessionHere,
})
