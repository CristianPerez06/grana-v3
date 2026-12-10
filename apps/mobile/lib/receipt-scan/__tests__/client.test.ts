import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeBase64, receiptScanConfig, scanReceipt } from '../client'

describe('scanReceipt (native)', () => {
  it('posts the photo, today and catalog straight to the service with the key', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ status: 'not_receipt' }), { status: 200 }))
    const result = await scanReceipt({
      config: { url: 'https://reader.test', key: 'secret' },
      imageBase64: '/9j/',
      today: '2026-12-09',
      catalog: [],
      fetchImpl,
    })
    expect(result).toEqual({ status: 'not_receipt' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://reader.test/receipts/extract')
    expect(init.headers).toEqual({ 'x-receipt-key': 'secret' })
    const body = init.body as FormData
    expect(body.get('today')).toBe('2026-12-09')
    expect(body.get('categories')).toBe('[]')
    expect(body.has('image')).toBe(true)
  })
})

describe('receiptScanConfig', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is null unless both the address and the key are set', () => {
    vi.stubEnv('EXPO_PUBLIC_RECEIPT_SCAN_URL', 'https://reader.test/')
    vi.stubEnv('EXPO_PUBLIC_RECEIPT_SCAN_KEY', '')
    expect(receiptScanConfig()).toBeNull()
    vi.stubEnv('EXPO_PUBLIC_RECEIPT_SCAN_KEY', 'secret')
    expect(receiptScanConfig()).toEqual({ url: 'https://reader.test', key: 'secret' })
  })
})

describe('decodeBase64', () => {
  it('matches Node for padded, unpadded and binary input', () => {
    for (const text of ['', 'a', 'ab', 'abc', 'abcd', 'COTO 9.299,05']) {
      const encoded = Buffer.from(text).toString('base64')
      expect(Buffer.from(decodeBase64(encoded)).toString()).toBe(text)
    }
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
    expect([...decodeBase64(Buffer.from(bytes).toString('base64'))]).toEqual([...bytes])
  })
})
