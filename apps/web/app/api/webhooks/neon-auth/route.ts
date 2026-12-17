import { NextResponse } from 'next/server'
import { handleSendOtpWebhook } from '@/lib/sign-in-emails/handle-webhook'
import { jwksKeyFinder } from '@/lib/sign-in-emails/signature'
import { readSendConfig, sendEmail } from '@/lib/sign-in-emails/send'

// Node, not edge: the signature check uses `node:crypto`.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// One finder per server instance, so the key set is fetched once and cached.
const findKey = jwksKeyFinder(`${process.env.NEON_AUTH_URL?.trim().replace(/\/+$/, '') ?? ''}/.well-known/jwks.json`)

/**
 * Neon Auth's `send.otp` webhook: Neon hands over the sign-up or recovery code
 * and Grana emails it (spec `sign-in-emails`). Configured per Neon branch,
 * pointing at `/api/webhooks/neon-auth` of the site that branch serves.
 */
export async function POST(request: Request) {
  const rawBody = await request.text()
  const answer = await handleSendOtpWebhook(rawBody, request.headers, {
    findKey,
    sendConfig: readSendConfig(),
    send: sendEmail,
    log: (message) => console.error(message),
    now: Date.now(),
  })
  return NextResponse.json(answer.body, { status: answer.status })
}
