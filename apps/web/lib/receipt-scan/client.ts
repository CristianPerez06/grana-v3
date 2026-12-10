import { postScan, type ScanCatalogEntry, type ScanResponse } from '@grana/receipt-scan'

// Grana's own route, which adds the key server-side (spec `receipt-scan`).
const ENDPOINT = '/api/receipt-scan'

// The width the extraction was measured at; a phone photo this size stays far
// below the host's request-body limit.
const MAX_WIDTH = 1568
const JPEG_QUALITY = 0.85

/** Whether the server is configured to scan; drives whether the button shows. */
export async function fetchReceiptScanEnabled(): Promise<boolean> {
  const response = await fetch(ENDPOINT)
  if (!response.ok) return false
  const json: unknown = await response.json()
  return typeof json === 'object' && json !== null && (json as { enabled?: unknown }).enabled === true
}

/**
 * Downsizes a picked photo to at most 1568 px wide as a JPEG. `createImageBitmap`
 * applies the EXIF orientation by default, so a phone photo comes out upright.
 * Rejects when the browser can't decode the file (e.g. HEIC on a desktop
 * browser without support); the caller treats that as a failed read.
 */
export async function downsizePhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, MAX_WIDTH / bitmap.width)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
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

/** Web side of the request: to Grana's server, which holds the key. */
export function scanReceipt({ photo, today, catalog }: ScanRequest): Promise<ScanResponse> {
  const body = new FormData()
  body.append('image', photo, 'receipt.jpg')
  body.append('today', today)
  body.append('categories', JSON.stringify(catalog))
  return postScan({ endpoint: ENDPOINT, body, onFailure: warnScanFailure })
}

/**
 * Development-only: why a read failed, in the browser console, so a bad key, a
 * rejected request and a timeout can be told apart. Carries no photo and no draft.
 */
export function warnScanFailure(reason: string): void {
  if (process.env.NODE_ENV !== 'production') console.warn(`[receipt-scan] ${reason}`)
}
