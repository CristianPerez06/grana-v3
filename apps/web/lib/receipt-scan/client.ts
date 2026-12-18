import {
  JPEG_QUALITY,
  postScan,
  scanPhotoSize,
  type ScanCatalogEntry,
  type ScanResponse,
} from '@grana/receipt-scan'

import { getToken } from '@/lib/backend/client'
import { dataApiUrl } from '@/lib/backend/config'

/**
 * The reader service's address, or '' when this build has none. Public on
 * purpose: the browser calls the service itself, with the person's session,
 * the same way the native app does (spec `receipt-scan`). It is not a secret —
 * the session is what the service checks. Read as a literal
 * `process.env.NEXT_PUBLIC_*` access, which is what Next inlines.
 */
function receiptScanUrl(): string {
  return process.env.NEXT_PUBLIC_RECEIPT_SCAN_URL?.trim().replace(/\/+$/, '') ?? ''
}

/** Whether this build can scan; drives whether the button shows. */
export function receiptScanEnabled(): boolean {
  return receiptScanUrl() !== ''
}

/**
 * Downsizes a picked photo to `scanPhotoSize` (long edge capped) as a JPEG. `createImageBitmap`
 * applies the EXIF orientation by default, so a phone photo comes out upright.
 * Rejects when the browser can't decode the file (e.g. HEIC on a desktop
 * browser without support); the caller treats that as a failed read.
 */
export async function downsizePhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const size = scanPhotoSize(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('canvas 2d unavailable')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('jpeg encode failed'))),
        'image/jpeg',
        JPEG_QUALITY,
      )
    })
  } finally {
    bitmap.close()
  }
}

type ScanRequest = {
  photo: Blob
  /** Today in Argentina, YYYY-MM-DD. */
  today: string
  catalog: ScanCatalogEntry[]
}

/** Web side of the request: straight from the browser to the service, with the session. */
export function scanReceipt({ photo, today, catalog }: ScanRequest): Promise<ScanResponse> {
  const body = new FormData()
  body.append('image', photo, 'receipt.jpg')
  body.append('today', today)
  body.append('categories', JSON.stringify(catalog))
  return postScan({
    serviceUrl: receiptScanUrl(),
    dataApiUrl: dataApiUrl(),
    getToken,
    body,
    onFailure: warnScanFailure,
  })
}

/**
 * Development-only: why a read failed, in the browser console, so a rejected
 * session, the daily cap and a timeout can be told apart. Carries no photo and no draft.
 */
export function warnScanFailure(reason: string): void {
  if (process.env.NODE_ENV !== 'production') console.warn(`[receipt-scan] ${reason}`)
}
