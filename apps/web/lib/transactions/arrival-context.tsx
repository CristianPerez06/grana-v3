'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { ActivityParams } from '@grana/transactions'

/**
 * The filters Actividad was entered with (from its address). The filter state
 * itself lives in `FiltersProvider`; this keeps the ARRIVAL around for the two
 * things that need it after the user starts changing filters: the rows' `from`
 * (so «Volver» from a detail lands on the same view) and the one-time check of
 * the arriving ids against the person's catalog.
 */
const ArrivalContext = createContext<ActivityParams>({})

export function ArrivalProvider({ value, children }: { value: ActivityParams; children: ReactNode }) {
  return <ArrivalContext.Provider value={value}>{children}</ArrivalContext.Provider>
}

export const useActivityArrival = (): ActivityParams => useContext(ArrivalContext)
