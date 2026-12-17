import { createPublicKey, verify, type JsonWebKey } from 'node:crypto'

/**
 * Checks that a webhook call really comes from Neon Auth.
 *
 * Neon signs each call with a detached JWS (EdDSA over Ed25519). The signed
 * payload binds the timestamp to the raw body:
 *   signing input = <protected header> . b64url(<timestamp> "." b64url(<raw body>))
 * The public key is the one in the branch's JWKS whose `kid` matches the
 * `Neon-Better-Auth-Signature-Kid` header. Source: neon.com/docs/auth/guides/webhooks
 * (2026-12-14). The raw body must be the exact bytes received — parsing and
 * re-serializing it first would change them.
 */

/** Calls older than this are refused, so a captured call cannot be replayed. */
export const MAX_AGE_MS = 5 * 60 * 1000

export type SignatureHeaders = {
  signature: string | null
  kid: string | null
  timestamp: string | null
}

export type SignatureCheck =
  | { ok: true }
  | { ok: false; reason: 'missing-headers' | 'stale' | 'unknown-kid' | 'malformed' | 'bad-signature' }

export function readSignatureHeaders(headers: Headers): SignatureHeaders {
  return {
    signature: headers.get('neon-better-auth-signature'),
    kid: headers.get('neon-better-auth-signature-kid'),
    timestamp: headers.get('neon-better-auth-timestamp'),
  }
}

const b64url = (value: string) => Buffer.from(value, 'utf8').toString('base64url')

/**
 * `findKey` returns the JWK for a `kid`, or null when the key set has none
 * (the caller decides whether to refetch). `now` is injected for tests.
 */
export async function checkSignature(
  rawBody: string,
  headers: SignatureHeaders,
  findKey: (kid: string) => Promise<JsonWebKey | null>,
  now: number,
): Promise<SignatureCheck> {
  const { signature, kid, timestamp } = headers
  if (!signature || !kid || !timestamp) return { ok: false, reason: 'missing-headers' }

  const sentAt = Number(timestamp)
  if (!Number.isFinite(sentAt) || Math.abs(now - sentAt) > MAX_AGE_MS) {
    return { ok: false, reason: 'stale' }
  }

  const parts = signature.split('.')
  if (parts.length !== 3 || parts[1] !== '' || !parts[0] || !parts[2]) {
    return { ok: false, reason: 'malformed' }
  }
  const [protectedHeader, , sig] = parts

  const jwk = await findKey(kid)
  if (!jwk) return { ok: false, reason: 'unknown-kid' }

  try {
    const input = `${protectedHeader}.${b64url(`${timestamp}.${b64url(rawBody)}`)}`
    const valid = verify(
      null,
      Buffer.from(input, 'utf8'),
      createPublicKey({ key: jwk, format: 'jwk' }),
      Buffer.from(sig, 'base64url'),
    )
    return valid ? { ok: true } : { ok: false, reason: 'bad-signature' }
  } catch {
    return { ok: false, reason: 'malformed' }
  }
}

type Jwks = { keys: (JsonWebKey & { kid?: string })[] }

/** A key lookup over a JWKS URL, cached in memory, refetched at most once a minute on an unknown `kid`. */
export function jwksKeyFinder(
  url: string,
  fetchImpl: typeof fetch = fetch,
  clock: () => number = Date.now,
): (kid: string) => Promise<JsonWebKey | null> {
  let keys: Jwks['keys'] = []
  let fetchedAt = -Infinity

  async function refresh() {
    fetchedAt = clock()
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(3000) })
    if (!response.ok) throw new Error(`JWKS ${response.status}`)
    keys = ((await response.json()) as Jwks).keys ?? []
  }

  return async (kid) => {
    let key = keys.find((k) => k.kid === kid)
    if (!key && clock() - fetchedAt > 60_000) {
      await refresh()
      key = keys.find((k) => k.kid === kid)
    }
    return key ?? null
  }
}
