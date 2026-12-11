// TODO(migrate-ui-prefs-to-db): hoy mobile guarda preferencias UI-only en
// expo-secure-store local (este archivo para `show_cents` y `eye_masked`, y
// `apps/mobile/lib/locale.ts` para `locale`); web persiste sus equivalentes
// en cookies (`show_cents`, `eye_masked`, `NEXT_LOCALE`). Las preferencias son
// independientes por plataforma — togglear en una no se refleja en la otra.
// Cuando se haga el change que migra estas preferencias a una columna en
// `users` (o a una tabla `user_preferences`), ambos clientes pasan a leer
// del cliente de datos compartido y la divergencia desaparece.

import * as SecureStore from 'expo-secure-store'

export const SHOW_CENTS_KEY = 'show_cents'
export const EYE_MASKED_KEY = 'eye_masked'
export const SHOW_SHARED_KEY = 'show_shared'

export async function getShowCents(): Promise<boolean> {
  const value = await SecureStore.getItemAsync(SHOW_CENTS_KEY)
  return value === 'true'
}

export async function setShowCents(value: boolean): Promise<void> {
  await SecureStore.setItemAsync(SHOW_CENTS_KEY, value ? 'true' : 'false')
}

/**
 * Whether the eye toggle is hiding amounts. A declared preference, not a
 * momentary gesture: it survives leaving the screen and closing the app, which
 * is what the dashboard spec now requires. Per device and per platform, like
 * `show_cents` — see the TODO at the top of this file.
 */
export async function getEyeMasked(): Promise<boolean> {
  const value = await SecureStore.getItemAsync(EYE_MASKED_KEY)
  return value === 'true'
}

export async function setEyeMasked(value: boolean): Promise<void> {
  await SecureStore.setItemAsync(EYE_MASKED_KEY, value ? 'true' : 'false')
}


/**
 * Whether Actividad lists shared (Compartido) movements — the toolbar toggle.
 * A persisted view preference like web's `grana:tx:showShared`: on unless the
 * person turned it off. Per device and per platform — see the TODO above.
 */
export async function getShowShared(): Promise<boolean> {
  const value = await SecureStore.getItemAsync(SHOW_SHARED_KEY)
  return value !== 'false'
}

export async function setShowShared(value: boolean): Promise<void> {
  await SecureStore.setItemAsync(SHOW_SHARED_KEY, value ? 'true' : 'false')
}
