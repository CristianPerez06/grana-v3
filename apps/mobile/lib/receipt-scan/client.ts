import { postScan, type ScanCatalogEntry, type ScanResponse } from '@grana/receipt-scan'

export type ReceiptScanConfig = { url: string }

/**
 * The service address, from the build's env. `null` when it is missing: then
 * the scan is not offered at all. Not a secret — the service checks the
 * person's session, not anything in the app (spec `receipt-scan`).
 *
 * Read as a literal `process.env.EXPO_PUBLIC_*` access, which is what Expo
 * inlines into the bundle.
 */
export function receiptScanConfig(): ReceiptScanConfig | null {
  const url = process.env.EXPO_PUBLIC_RECEIPT_SCAN_URL?.trim().replace(/\/+$/, '') ?? ''
  return url !== '' ? { url } : null
}

type ScanRequest = {
  config: ReceiptScanConfig
  /** This build's Data API: the branch the session pass belongs to. */
  dataApiUrl: string
  /** The person's pass, from `lib/backend` (kept out of this module so it stays pure). */
  getToken: () => Promise<string | null>
  /** The already-downsized JPEG, base64-encoded (no data: prefix). */
  imageBase64: string
  /** Today in Argentina, YYYY-MM-DD. */
  today: string
  catalog: ScanCatalogEntry[]
  fetchImpl?: typeof fetch
}

/** Native side of the request: straight to the service, with the person's session. */
export function scanReceipt({
  config,
  dataApiUrl,
  getToken,
  imageBase64,
  today,
  catalog,
  fetchImpl,
}: ScanRequest): Promise<ScanResponse> {
  const body = new FormData()
  // Expo replaces the global `fetch` with `expo/fetch`, whose multipart encoder
  // rejects React Native's `{ uri, name, type }` file part ("Unsupported
  // FormDataPart implementation"). It does take any part that exposes
  // `bytes()`, reading `name` and `type` for the part's headers.
  const image = { name: 'receipt.jpg', type: 'image/jpeg', bytes: async () => decodeBase64(imageBase64) }
  body.append('image', image as unknown as Blob)
  body.append('today', today)
  body.append('categories', JSON.stringify(catalog))
  return postScan({
    serviceUrl: config.url,
    dataApiUrl,
    getToken,
    body,
    fetchImpl,
    onFailure: warnScanFailure,
  })
}

/**
 * Development-only: why a read failed, so a rejected session, a missing pass
 * and a timeout can be told apart in Metro's log. Carries no photo and no draft.
 */
export function warnScanFailure(reason: string): void {
  if (__DEV__) console.warn(`[receipt-scan] ${reason}`)
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const BASE64_INDEX = new Map([...BASE64_ALPHABET].map((char, i) => [char, i]))

/** Plain base64 → bytes, without relying on `atob` being present in the JS engine. */
export function decodeBase64(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/]/g, '')
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4))
  let buffer = 0
  let bits = 0
  let at = 0
  for (const char of clean) {
    buffer = (buffer << 6) | (BASE64_INDEX.get(char) ?? 0)
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out[at++] = (buffer >> bits) & 0xff
    }
  }
  return out.subarray(0, at)
}
