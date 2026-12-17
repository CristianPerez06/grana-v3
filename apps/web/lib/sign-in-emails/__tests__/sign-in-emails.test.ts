import { generateKeyPairSync, sign, type JsonWebKey } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { checkSignature, jwksKeyFinder, MAX_AGE_MS } from '../signature'
import { renderSignInEmail } from '../templates'
import { readSendConfig, sendEmail, SIGN_IN_FROM } from '../send'
import { handleSendOtpWebhook, maskEmail, type WebhookDeps } from '../handle-webhook'

const NOW = 1_800_000_000_000
const KID = 'test-kid'
const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const jwk = { ...(publicKey.export({ format: 'jwk' }) as JsonWebKey), kid: KID }
const findKey = async (kid: string) => (kid === KID ? jwk : null)

const b64url = (v: string) => Buffer.from(v).toString('base64url')

/** Signs like Neon does: detached JWS over b64url(ts "." b64url(body)). */
function neonHeaders(body: string, ts = NOW, extra: Record<string, string> = {}) {
  const protectedHeader = b64url(JSON.stringify({ alg: 'EdDSA', kid: KID }))
  const input = `${protectedHeader}.${b64url(`${ts}.${b64url(body)}`)}`
  const signature = sign(null, Buffer.from(input), privateKey).toString('base64url')
  return new Headers({
    'neon-better-auth-signature': `${protectedHeader}..${signature}`,
    'neon-better-auth-signature-kid': KID,
    'neon-better-auth-timestamp': String(ts),
    'neon-better-auth-event-type': 'send.otp',
    'neon-better-auth-event-id': 'evt_1',
    'neon-better-auth-delivery-attempt': '1',
    ...extra,
  })
}

const payload = (otpType: string, userExists = true) =>
  JSON.stringify({
    event_id: 'evt_1',
    event_type: 'send.otp',
    user: { email: 'ana@example.com' },
    event_data: { otp_code: '482193', otp_type: otpType, user_exists: userExists },
  })

const headersOf = (h: Headers) => ({
  signature: h.get('neon-better-auth-signature'),
  kid: h.get('neon-better-auth-signature-kid'),
  timestamp: h.get('neon-better-auth-timestamp'),
})

describe('checkSignature', () => {
  it('accepts a call signed by the key', async () => {
    const body = payload('email-verification')
    expect(await checkSignature(body, headersOf(neonHeaders(body)), findKey, NOW)).toEqual({ ok: true })
  })

  it('refuses a body that was altered after signing', async () => {
    const body = payload('email-verification')
    const h = headersOf(neonHeaders(body))
    expect(await checkSignature(body.replace('ana@', 'eve@'), h, findKey, NOW)).toEqual({ ok: false, reason: 'bad-signature' })
  })

  it('refuses a call older than five minutes', async () => {
    const body = payload('email-verification')
    const ts = NOW - MAX_AGE_MS - 1
    expect(await checkSignature(body, headersOf(neonHeaders(body, ts)), findKey, NOW)).toEqual({ ok: false, reason: 'stale' })
  })

  it('refuses a call without signature headers', async () => {
    expect(await checkSignature('{}', { signature: null, kid: null, timestamp: null }, findKey, NOW)).toEqual({
      ok: false,
      reason: 'missing-headers',
    })
  })

  it('refuses a key it does not know', async () => {
    const body = payload('email-verification')
    const h = { ...headersOf(neonHeaders(body)), kid: 'other' }
    expect(await checkSignature(body, h, findKey, NOW)).toEqual({ ok: false, reason: 'unknown-kid' })
  })

  it('refuses a signature signed by another key', async () => {
    const other = generateKeyPairSync('ed25519')
    const body = payload('email-verification')
    const protectedHeader = b64url(JSON.stringify({ alg: 'EdDSA', kid: KID }))
    const input = `${protectedHeader}.${b64url(`${NOW}.${b64url(body)}`)}`
    const forged = sign(null, Buffer.from(input), other.privateKey).toString('base64url')
    const h = { signature: `${protectedHeader}..${forged}`, kid: KID, timestamp: String(NOW) }
    expect(await checkSignature(body, h, findKey, NOW)).toEqual({ ok: false, reason: 'bad-signature' })
  })
})

describe('jwksKeyFinder', () => {
  it('fetches once, and refetches an unknown kid at most once a minute', async () => {
    let clock = 0
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }))) as unknown as typeof fetch
    const find = jwksKeyFinder('https://auth.example/jwks.json', fetchImpl, () => clock)
    expect(await find(KID)).toEqual(jwk)
    expect(await find(KID)).toEqual(jwk)
    expect(await find('rotated')).toBeNull()
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    clock = 61_000
    expect(await find('rotated')).toBeNull()
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })
})

describe('renderSignInEmail', () => {
  it.each(['signup', 'recovery'] as const)('%s: shows the code and the 5-minute expiry, in Spanish, with no link', (kind) => {
    const email = renderSignInEmail(kind, '482193')
    for (const part of [email.html, email.text]) {
      expect(part).toContain('482193')
      expect(part).toContain('5 minutos')
    }
    expect(email.html).not.toMatch(/href|https?:\/\//i)
    expect(email.text).not.toMatch(/https?:\/\//i)
    expect(email.html).toContain('lang="es"')
  })

  it('gives each email its own subject', () => {
    expect(renderSignInEmail('signup', '1').subject).not.toBe(renderSignInEmail('recovery', '1').subject)
  })
})

describe('sendEmail', () => {
  const config = { apiKey: 're_test', replyTo: 'team@example.com' }
  const email = renderSignInEmail('signup', '482193')

  it('posts to Resend with the sender, reply-to and the event id as idempotency key', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"id":"x"}', { status: 200 })) as unknown as typeof fetch
    expect(await sendEmail(config, 'ana@example.com', email, 'evt_1', fetchImpl)).toEqual({ ok: true })
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(url).toBe('https://api.resend.com/emails')
    expect(init.headers['idempotency-key']).toBe('evt_1')
    expect(init.headers.authorization).toBe('Bearer re_test')
    const body = JSON.parse(init.body)
    expect(body).toMatchObject({ from: SIGN_IN_FROM, to: ['ana@example.com'], reply_to: 'team@example.com' })
  })

  it('fails when Resend refuses', async () => {
    const fetchImpl = vi.fn(async () => new Response('{"message":"invalid key"}', { status: 401 })) as unknown as typeof fetch
    const result = await sendEmail(config, 'ana@example.com', email, 'evt_1', fetchImpl)
    expect(result.ok).toBe(false)
  })

  it('fails when the request does not complete', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new DOMException('timed out', 'TimeoutError')
    }) as unknown as typeof fetch
    expect(await sendEmail(config, 'ana@example.com', email, 'evt_1', fetchImpl)).toEqual({ ok: false, detail: 'TimeoutError' })
  })
})

describe('readSendConfig', () => {
  it('needs both the key and the reply-to address', () => {
    expect(readSendConfig({ RESEND_API_KEY: 'k' })).toBeNull()
    expect(readSendConfig({ RESEND_API_KEY: 'k', SIGN_IN_EMAIL_REPLY_TO: 'r@x' })).toEqual({
      apiKey: 'k',
      replyTo: 'r@x',
    })
  })
})

describe('handleSendOtpWebhook', () => {
  type SendMock = ReturnType<typeof vi.fn<WebhookDeps['send']>>
  function deps(overrides: Partial<Omit<WebhookDeps, 'send'>> & { send?: SendMock } = {}) {
    return {
      findKey,
      sendConfig: { apiKey: 'k', replyTo: 'team@example.com' } as WebhookDeps['sendConfig'],
      now: NOW,
      ...overrides,
      send: overrides.send ?? vi.fn<WebhookDeps['send']>(async () => ({ ok: true })),
      log: vi.fn<WebhookDeps['log']>(),
    }
  }

  it('sends the sign-up email', async () => {
    const d = deps()
    const body = payload('email-verification')
    expect(await handleSendOtpWebhook(body, neonHeaders(body), d)).toEqual({ status: 200, body: { sent: true } })
    const [, to, email, key] = d.send.mock.calls[0] as unknown as [unknown, string, { subject: string }, string]
    expect(to).toBe('ana@example.com')
    expect(email.subject).toBe(renderSignInEmail('signup', '482193').subject)
    expect(key).toBe('evt_1')
  })

  it('sends the recovery email for an existing account', async () => {
    const d = deps()
    const body = payload('forget-password')
    expect((await handleSendOtpWebhook(body, neonHeaders(body), d)).status).toBe(200)
    const [, , email] = d.send.mock.calls[0] as unknown as [unknown, string, { subject: string }]
    expect(email.subject).toBe(renderSignInEmail('recovery', '482193').subject)
  })

  it('sends nothing for recovery of an address without an account', async () => {
    const d = deps()
    const body = payload('forget-password', false)
    expect(await handleSendOtpWebhook(body, neonHeaders(body), d)).toEqual({ status: 200, body: { sent: false } })
    expect(d.send).not.toHaveBeenCalled()
  })

  it('sends nothing for a code type Grana does not use', async () => {
    const d = deps()
    const body = payload('sign-in')
    expect((await handleSendOtpWebhook(body, neonHeaders(body), d)).status).toBe(200)
    expect(d.send).not.toHaveBeenCalled()
  })

  it('refuses an unsigned call with 401 and sends nothing', async () => {
    const d = deps()
    const answer = await handleSendOtpWebhook(payload('email-verification'), new Headers(), d)
    expect(answer.status).toBe(401)
    expect(d.send).not.toHaveBeenCalled()
    expect(d.log).toHaveBeenCalledWith(expect.stringContaining('missing-headers'))
  })

  it('answers 5xx when the email could not be sent, so Neon retries, and logs without the code', async () => {
    const d = deps({ send: vi.fn<WebhookDeps['send']>(async () => ({ ok: false, detail: 'resend 500' })) })
    const body = payload('email-verification')
    const answer = await handleSendOtpWebhook(body, neonHeaders(body), d)
    expect(answer.status).toBeGreaterThanOrEqual(500)
    const logged = (d.log.mock.calls[0] as string[])[0]
    expect(logged).not.toContain('482193')
    expect(logged).not.toContain('ana@example.com')
    expect(logged).toContain('a***@example.com')
  })

  it('answers 5xx when the configuration is missing', async () => {
    const d = deps({ sendConfig: null })
    const body = payload('email-verification')
    expect((await handleSendOtpWebhook(body, neonHeaders(body), d)).status).toBe(500)
  })

  it('answers 503 when the key set cannot be fetched', async () => {
    const d = deps({
      findKey: async () => {
        throw new Error('JWKS 500')
      },
    })
    const body = payload('email-verification')
    expect((await handleSendOtpWebhook(body, neonHeaders(body), d)).status).toBe(503)
  })
})

describe('maskEmail', () => {
  it('keeps the first letter and the domain', () => {
    expect(maskEmail('ana@example.com')).toBe('a***@example.com')
  })
})
