import type { RenderedEmail } from './templates'

/** Fixed sender (spec `sign-in-emails`); the domain is verified in Resend. */
export const SIGN_IN_FROM = 'Grana <no-responder@mail.heygrana.app>'

/** Below Neon's 5 s per attempt, so a slow Resend fails here and Neon retries. */
const RESEND_TIMEOUT_MS = 4000

export type SendConfig = { apiKey: string; replyTo: string }

/**
 * Server-only env (never `NEXT_PUBLIC_*`): the key can send mail as Grana.
 * `null` when either is missing.
 */
export function readSendConfig(env: Record<string, string | undefined> = process.env): SendConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim() ?? ''
  const replyTo = env.SIGN_IN_EMAIL_REPLY_TO?.trim() ?? ''
  return apiKey !== '' && replyTo !== '' ? { apiKey, replyTo } : null
}

export type SendResult = { ok: true } | { ok: false; detail: string }

/**
 * Sends one email through Resend's REST API. `idempotencyKey` is Neon's event
 * id: a retried delivery of the same event reuses it, so Resend sends once.
 */
export async function sendEmail(
  config: SendConfig,
  to: string,
  email: RenderedEmail,
  idempotencyKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        'content-type': 'application/json',
        'idempotency-key': idempotencyKey,
      },
      body: JSON.stringify({
        from: SIGN_IN_FROM,
        to: [to],
        reply_to: config.replyTo,
        subject: email.subject,
        html: email.html,
        text: email.text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    })
    if (response.ok) return { ok: true }
    // Resend's error body names the problem (bad key, unverified domain…) and
    // carries no personal data, so it is safe to log.
    const detail = (await response.text().catch(() => '')).slice(0, 300)
    return { ok: false, detail: `resend ${response.status} ${detail}` }
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.name : 'network' }
  }
}
