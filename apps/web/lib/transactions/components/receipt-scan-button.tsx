'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import { draftToPrefill, toCatalog, type ScanCategory, type ScanOutcome } from '@grana/receipt-scan'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { downsizePhoto, scanReceipt, warnScanFailure } from '@/lib/receipt-scan/client'

type Props = {
  categories: ScanCategory[]
  /** Currencies of the account selected when the scan starts. */
  accountCurrencies: readonly ('ARS' | 'USD')[]
  onBusyChange: (busy: boolean) => void
  /** Called once per finished read; never when the person closes the picker without a photo. */
  onOutcome: (outcome: ScanOutcome) => void
  /**
   * A photo picked before the form opened (the tab bar's Foto, which has to open
   * the browser picker inside the same tap). Read once, on mount.
   */
  initialFile?: File
}

/**
 * «Escanear ticket» on the web — twin of the native `ReceiptScanButton`. A
 * hidden image input (a phone browser offers camera or library), a downsize in
 * the browser, and the request straight to the reader with the person's session.
 * Nothing is kept: the photo only lives in memory for the request.
 */
export function ReceiptScanButton({
  categories,
  accountCurrencies,
  onBusyChange,
  onOutcome,
  initialFile,
}: Props) {
  const t = useTranslations('transactions.receipt_scan')
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const run = async (file: File): Promise<void> => {
    setBusy(true)
    onBusyChange(true)
    try {
      const photo = await downsizePhoto(file)
      const response = await scanReceipt({
        photo,
        today: formatDateISO(getTodayAR()),
        catalog: toCatalog(categories),
      })
      onOutcome(draftToPrefill(response, { categories, accountCurrencies }))
    } catch (error) {
      // Includes a photo the browser can't decode (e.g. HEIC on desktop).
      warnScanFailure(error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error')
      onOutcome({ kind: 'failed' })
    } finally {
      setBusy(false)
      onBusyChange(false)
    }
  }

  // Once per mounted form: the drawer remounts the form on every open, so a new
  // photo always arrives with a fresh button.
  const startedRef = useRef(false)
  useEffect(() => {
    if (!initialFile || startedRef.current) return
    startedRef.current = true
    void run(initialFile)
    // `run` closes over props that are stable for the life of this form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile])

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Reset so picking the same photo again still fires `change`.
          e.target.value = ''
          // Closed the picker without a photo: nothing changes.
          if (file) void run(file)
        }}
      />
      {busy ? (
        <div
          role="status"
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card"
        >
          <Spinner size="sm" className="text-emerald" />
          <span className="text-sm font-semibold text-text">{t('reading')}</span>
        </div>
      ) : (
        <Button type="button" variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
          {t('action')}
        </Button>
      )}
    </>
  )
}
