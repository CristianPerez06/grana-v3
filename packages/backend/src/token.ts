/**
 * The person a pass names: the `sub` of its payload.
 *
 * The signature is NOT checked here, and does not need to be: this value never
 * authorises anything. The Data API verifies the same pass on every request,
 * and row-level security decides from it what the caller may read or write.
 * A tampered pass would name someone the database then refuses to serve.
 *
 * Anything unreadable — no pass, a malformed one, a payload without a `sub` —
 * is nobody.
 */
export function userIdOfToken(token: string | null | undefined): string | null {
  if (!token) return null
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const parsed: unknown = JSON.parse(decodeBase64Url(payload))
    if (parsed && typeof parsed === 'object' && 'sub' in parsed) {
      const sub = (parsed as { sub: unknown }).sub
      return typeof sub === 'string' && sub !== '' ? sub : null
    }
    return null
  } catch {
    return null
  }
}

/** `atob` exists in browsers, Node 16+ and Hermes; base64url needs its alphabet and padding restored first. */
function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  // A `sub` is ASCII, but a payload can carry a name or an email in UTF-8.
  // Percent-decoding restores it; `TextDecoder` would too, but older Hermes
  // builds do not ship it.
  return decodeURIComponent(
    Array.from(binary, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
  )
}
