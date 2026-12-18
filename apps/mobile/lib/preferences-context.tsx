import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  getEyeMasked,
  getShowCents,
  setEyeMasked as persistEyeMasked,
  setShowCents as persistShowCents,
} from './preferences'

type PreferencesValue = {
  showCents: boolean
  setShowCents: (value: boolean) => Promise<void>
  /** Whether amounts are hidden. Reads as hidden until the stored value loads. */
  eyeMasked: boolean
  setEyeMasked: (value: boolean) => Promise<void>
}

const PreferencesContext = createContext<PreferencesValue>({
  showCents: false,
  setShowCents: async () => {},
  eyeMasked: false,
  setEyeMasked: async () => {},
})

export const PreferencesProvider = ({ children }: { children: React.ReactNode }) => {
  const [showCents, setShowCentsState] = useState(false)
  // `null` while the stored value loads. Amounts read as hidden in the meantime:
  // of the two possible errors, showing real amounts for an instant is the one
  // that cannot be taken back. In practice the race barely exists — this value
  // comes from the device in milliseconds and the amounts come from the network.
  const [eyeMasked, setEyeMaskedState] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    getShowCents().then((value) => {
      if (!cancelled) setShowCentsState(value)
    })
    getEyeMasked().then((value) => {
      if (!cancelled) setEyeMaskedState(value)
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

  const value = useMemo(
    () => ({
      showCents,
      setShowCents,
      eyeMasked: eyeMasked ?? true,
      setEyeMasked,
    }),
    [showCents, setShowCents, eyeMasked, setEyeMasked],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export const usePreferences = () => useContext(PreferencesContext)
export const useShowCents = () => useContext(PreferencesContext).showCents
export const useSetShowCents = () => useContext(PreferencesContext).setShowCents
