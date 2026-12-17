import type { JsonWebKey } from 'node:crypto'
import { checkSignature, readSignatureHeaders } from './signature'
import { renderSignInEmail, type RenderedEmail, type SignInEmailKind } from './templates'
import type { SendConfig, SendResult } from './send'

/**
 * Neon Auth's `send.otp` webhook → one Grana email (spec `sign-in-emails`).
 *
 * Neon waits for this answer (the call blocks sign-up / recovery), retries on
 * 5xx up to 3 attempts within 15 s, and does not retry other 4xx. Whatever
 * happens here, Neon still answers success to the app — on purpose, so the
 * response never reveals which emails have accounts.
 */

type SendOtpPayload = {
  event_id?: string
  event_type?: string
  user?: { email?: string }
  event_data?: { otp_code?: string; otp_type?: string; user_exists?: boolean }
}

export type WebhookDeps = {
  findKey: (kid: string) => Promise<JsonWebKey | null>
  sendConfig: SendConfig | null
  send: (config: SendConfig, to: string, email: RenderedEmail, idempotencyKey: string) => Promise<SendResult>
  log: (message: string) => void
  now: number
}

export type WebhookAnswer = { status: number; body: Record<string, unknown> }

const KIND_BY_OTP_TYPE: Record<string, SignInEmailKind> = {
  'email-verification': 'signup',
  'forget-password': 'recovery',
}

/** `ana@example.com` → `a***@example.com`: enough to correlate, not to identify. */
export const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, '$1***$2')

export async function handleSendOtpWebhook(
  rawBody: string,
  headers: Headers,
  deps: WebhookDeps,
): Promise<WebhookAnswer> {
  let check
  try {
    check = await checkSignature(rawBody, readSignatureHeaders(headers), deps.findKey, deps.now)
  } catch (error) {
    // The key set could not be fetched: our side, so let Neon retry.
    deps.log(`[sign-in-emails] key lookup failed: ${error instanceof Error ? error.message : 'unknown'}`)
    return { status: 503, body: { error: 'key-lookup' } }
  }
  if (!check.ok) {
    deps.log(`[sign-in-emails] refused call: ${check.reason}`)
    return { status: 401, body: { error: 'signature' } }
  }

  let payload: SendOtpPayload
  try {
    payload = JSON.parse(rawBody) as SendOtpPayload
  } catch {
    return { status: 400, body: { error: 'body' } }
  }

  const eventId = headers.get('neon-better-auth-event-id') ?? payload.event_id ?? ''
  const eventType = headers.get('neon-better-auth-event-type') ?? payload.event_type
  if (eventType !== 'send.otp') return { status: 200, body: { sent: false } }

  const data = payload.event_data ?? {}
  const kind = data.otp_type ? KIND_BY_OTP_TYPE[data.otp_type] : undefined
  // A code type Grana does not use (sign-in, phone): acknowledge, send nothing.
  if (!kind) return { status: 200, body: { sent: false } }
  // Recovery for an address with no account: nothing goes out (as before).
  if (kind === 'recovery' && data.user_exists === false) return { status: 200, body: { sent: false } }

  const to = payload.user?.email
  const code = data.otp_code
  if (!to || !code || !eventId) {
    deps.log(`[sign-in-emails] incomplete send.otp payload (${data.otp_type})`)
    return { status: 400, body: { error: 'payload' } }
  }

  if (!deps.sendConfig) {
    deps.log('[sign-in-emails] RESEND_API_KEY or SIGN_IN_EMAIL_REPLY_TO is missing')
    return { status: 500, body: { error: 'config' } }
  }

  const result = await deps.send(deps.sendConfig, to, renderSignInEmail(kind, code), eventId)
  if (!result.ok) {
    deps.log(
      `[sign-in-emails] send failed (${kind}, ${maskEmail(to)}, event ${eventId}, attempt ${headers.get('neon-better-auth-delivery-attempt') ?? '?'}): ${result.detail}`,
    )
    return { status: 502, body: { error: 'send' } }
  }
  return { status: 200, body: { sent: true } }
}
