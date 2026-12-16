'use client'

import { createContext, useContext } from 'react'
import type { Household } from '@grana/shared'

export type OpenCreateOptions = {
  /** Pre-select this account or card (a card also starts the form on Gasto). */
  accountId?: string
  /**
   * A receipt photo the person already picked (the «+»'s Foto): the form opens
   * on Gasto and reads it right away, as if «Escanear ticket» had been tapped.
   * A fresh create already starts on Gasto, so no tab option is needed.
   */
  scanFile?: File
}

export type MovementDrawerContextValue = {
  /** Open the drawer in create mode. */
  openCreate: (options?: OpenCreateOptions) => void
  /**
   * The user's household (browser-loaded), exposed so the in-context edit drawer
   * can enable the "Compartir gasto" toggle without re-fetching server-side.
   */
  household: Household | null
}

/**
 * Shared context for the movement create/edit drawer. Lives in `lib` (not in
 * the route group) so consumers like the tab bar's «+» and the header CTA can read it
 * without importing app-route code. The provider that supplies the value (and
 * mounts the form) lives at app/(app)/activity/_components/movement-drawer.
 */
export const MovementDrawerContext =
  createContext<MovementDrawerContextValue | null>(null)

/** Returns null when rendered outside the provider (e.g. while the drawer's catalogs load). */
export function useMovementDrawer(): MovementDrawerContextValue | null {
  return useContext(MovementDrawerContext)
}
