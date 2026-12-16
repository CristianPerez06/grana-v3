// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, waitFor } from '@testing-library/react'

/**
 * The tab bar's Foto picks the image before the form opens (iOS Safari only
 * opens the picker inside the tap), so the form has to read a photo it is
 * handed on mount, exactly as if «Escanear ticket» had been tapped.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}))

const scanReceipt = vi.fn(async () => ({ kind: 'not_receipt' }))
vi.mock('@/lib/receipt-scan/client', () => ({
  downsizePhoto: vi.fn(async (file: File) => file),
  scanReceipt,
  warnScanFailure: vi.fn(),
}))
vi.mock('@grana/receipt-scan', () => ({
  toCatalog: () => [],
  draftToPrefill: () => ({ kind: 'not_receipt' }),
}))

const { ReceiptScanButton } = await import('../components/receipt-scan-button')

afterEach(() => {
  cleanup()
  scanReceipt.mockClear()
})

const props = { categories: [], accountCurrencies: ['ARS'] as const, onBusyChange: vi.fn() }

describe('ReceiptScanButton with an initial file', () => {
  it('reads it once on mount and reports the outcome', async () => {
    const onOutcome = vi.fn()
    const file = new File(['x'], 'ticket.jpg', { type: 'image/jpeg' })
    const { rerender } = render(<ReceiptScanButton {...props} onOutcome={onOutcome} initialFile={file} />)
    await waitFor(() => expect(onOutcome).toHaveBeenCalledTimes(1))
    rerender(<ReceiptScanButton {...props} onOutcome={onOutcome} initialFile={file} />)
    expect(scanReceipt).toHaveBeenCalledTimes(1)
  })

  it('reads nothing without one', () => {
    render(<ReceiptScanButton {...props} onOutcome={vi.fn()} />)
    expect(scanReceipt).not.toHaveBeenCalled()
  })
})
