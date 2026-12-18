import { describe, expect, it, vi } from 'vitest'
import { parseScanResponse, postScan } from '../src/post'
import { cotoDraft } from './fixtures'

const body = new FormData()
const request = {
  serviceUrl: 'https://reader.test',
  dataApiUrl: 'https://ep-dev.apirest.test/neondb/rest/v1',
  getToken: async () => 'the-pass',
  body,
}

const respond = (status: number, json: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(json), { status }))

describe('postScan', () => {
  it('posts the body with the session and its branch, and returns the draft', async () => {
    const fetchImpl = respond(200, { status: 'ok', draft: cotoDraft, issues: [] })
    expect(await postScan({ ...request, fetchImpl })).toEqual({ status: 'ok', draft: cotoDraft, issues: [] })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://reader.test/receipts/extract')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({
      authorization: 'Bearer the-pass',
      'x-grana-data-api': 'https://ep-dev.apirest.test/neondb/rest/v1',
    })
    expect(init.body).toBe(body)
  })

  it('does not call the service without a session pass', async () => {
    const fetchImpl = respond(200, { status: 'ok', draft: cotoDraft, issues: [] })
    expect(await postScan({ ...request, getToken: async () => null, fetchImpl })).toEqual({ status: 'failed' })
    expect(
      await postScan({
        ...request,
        getToken: () => Promise.reject(new Error('signed out')),
        fetchImpl,
      }),
    ).toEqual({ status: 'failed' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("reads the reader's 429 as the daily cap reached", async () => {
    expect(await postScan({ ...request, fetchImpl: respond(429, { status: 'limit_reached' }) })).toEqual({
      status: 'limit_reached',
    })
  })

  it("treats any other 429 (a proxy's rate limit) as a failed read", async () => {
    expect(await postScan({ ...request, fetchImpl: respond(429, { message: 'Too Many Requests' }) })).toEqual({
      status: 'failed',
    })
    const plain = vi.fn(async () => new Response('Too Many Requests', { status: 429 }))
    expect(await postScan({ ...request, fetchImpl: plain })).toEqual({ status: 'failed' })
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

  it('gives up when the session pass never arrives, and sends no photo', async () => {
    const fetchImpl = respond(200, { status: 'ok', draft: cotoDraft, issues: [] })
    const getToken = () => new Promise<string | null>(() => {})
    expect(await postScan({ ...request, getToken, fetchImpl, timeoutMs: 10 })).toEqual({ status: 'failed' })
    expect(fetchImpl).not.toHaveBeenCalled()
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
