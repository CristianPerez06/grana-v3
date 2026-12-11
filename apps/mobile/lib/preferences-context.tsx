import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  getEyeMasked,
  getShowCents,
  getShowShared,
  setEyeMasked as persistEyeMasked,
  setShowCents as persistShowCents,
  setShowShared as persistShowShared,
} from './preferences'

type PreferencesValue = {
  showCents: boolean
  setShowCents: (value: boolean) => Promise<void>
  /** Whether amounts are hidden. Reads as hidden until the stored value loads. */
  eyeMasked: boolean
  setEyeMasked: (value: boolean) => Promise<void>
  /**
   * Whether Actividad lists shared movements; `null` while the stored value
   * loads, so the feed can wait instead of fetching twice.
   */
  showShared: boolean | null
  setShowShared: (value: boolean) => Promise<void>
}

const PreferencesContext = createContext<PreferencesValue>({
  showCents: false,
  setShowCents: async () => {},
  eyeMasked: false,
  setEyeMasked: async () => {},
  showShared: true,
  setShowShared: async () => {},
})

export const PreferencesProvider = ({ children }: { children: React.ReactNode }) => {
  const [showCents, setShowCentsState] = useState(false)
  // `null` while the stored value loads. Amounts read as hidden in the meantime:
  // of the two possible errors, showing real amounts for an instant is the one
  // that cannot be taken back. In practice the race barely exists — this value
  // comes from the device in milliseconds and the amounts come from the network.
  const [eyeMasked, setEyeMaskedState] = useState<boolean | null>(null)
  const [showShared, setShowSharedState] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    getShowCents().then((value) => {
      if (!cancelled) setShowCentsState(value)
    })
    getEyeMasked().then((value) => {
      if (!cancelled) setEyeMaskedState(value)
    })
    getShowShared().then((value) => {
      if (!cancelled) setShowSharedState(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const setShowCents = useCallback(async (value: boolean) => {
    await persistShowCents(value)
    setShowCentsState(value)
  }, [])

  // Optimistic: the icon flips now, the device catches up. A failed write would
  // only cost the preference on the next launch, never the current screen.
  const setEyeMasked = useCallback(async (value: boolean) => {
    setEyeMaskedState(value)
    await persistEyeMasked(value)
  }, [])

  // Optimistic, like the eye: the list reacts now, the device catches up.
  const setShowShared = useCallback(async (value: boolean) => {
    setShowSharedState(value)
    await persistShowShared(value)
  }, [])

  const value = useMemo(
    () => ({
      showCents,
      setShowCents,
      eyeMasked: eyeMasked ?? true,
      setEyeMasked,
      showShared,
      setShowShared,
    }),
    [showCents, setShowCents, eyeMasked, setEyeMasked, showShared, setShowShared],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export const usePreferences = () => useContext(PreferencesContext)
export const useShowCents = () => useContext(PreferencesContext).showCents
export const useSetShowCents = () => useContext(PreferencesContext).setShowCents
