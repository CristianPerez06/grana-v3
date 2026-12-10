import { describe, expect, it, vi } from 'vitest'
import { parseScanResponse, postScan } from '../src/post'
import { cotoDraft } from './fixtures'

const body = new FormData()
const request = { endpoint: 'https://reader.test/receipts/extract', headers: { 'x-receipt-key': 'secret' }, body }

const respond = (status: number, json: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(json), { status }))

describe('postScan', () => {
  it('posts the body with the headers and returns the draft', async () => {
    const fetchImpl = respond(200, { status: 'ok', draft: cotoDraft, issues: [] })
    expect(await postScan({ ...request, fetchImpl })).toEqual({ status: 'ok', draft: cotoDraft, issues: [] })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://reader.test/receipts/extract')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'x-receipt-key': 'secret' })
    expect(init.body).toBe(body)
  })

  it('treats a rejected request as a failed read', async () => {
    expect(await postScan({ ...request, fetchImpl: respond(401, { message: 'no' }) })).toEqual({
      status: 'failed',
    })
  })

  it('treats a network error as a failed read', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Network request failed')
    })
    expect(await postScan({ ...request, fetchImpl })).toEqual({ status: 'failed' })
  })

  it('gives up after the timeout', async () => {
    const fetchImpl = vi.fn(
      (_url: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    expect(await postScan({ ...request, fetchImpl, timeoutMs: 10 })).toEqual({ status: 'failed' })
  })
})

describe('parseScanResponse', () => {
  it('passes not_receipt through', () => {
    expect(parseScanResponse({ status: 'not_receipt' })).toEqual({ status: 'not_receipt' })
  })

  it('treats an unknown or malformed body as failed', () => {
    expect(parseScanResponse({ status: 'failed', failureKind: 'api' })).toEqual({ status: 'failed' })
    expect(parseScanResponse({ status: 'ok', draft: null, issues: [] })).toEqual({ status: 'failed' })
    expect(parseScanResponse('nope')).toEqual({ status: 'failed' })
  })
})
