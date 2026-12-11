import { NextResponse } from 'next/server'
import { currentUserId } from '@/lib/auth/guards'

// Above the client's 100 s wait, which covers the service's worst case
// (30 s per attempt plus 2 retries).
export const maxDuration = 120
const UPSTREAM_TIMEOUT_MS = 110_000

/**
 * The receipt-reader service and its proof-of-concept key. Server-only env on
 * purpose (never `NEXT_PUBLIC_*`): the browser talks to this route, so the key
 * never reaches a page. `null` when either is missing — the scan is then off.
 */
function readerConfig(): { url: string; key: string } | null {
  const url = process.env.RECEIPT_SCAN_URL?.trim().replace(/\/+$/, '') ?? ''
  const key = process.env.RECEIPT_SCAN_KEY?.trim() ?? ''
  return url !== '' && key !== '' ? { url, key } : null
}

/** Whether the form should offer «Escanear ticket». */
export function GET() {
  return NextResponse.json({ enabled: readerConfig() !== null })
}

/**
 * Forwards one scan to the service with the key added, for a signed-in person
 * only. Passes the service's answer through untouched and keeps nothing: no
 * storage, no logging of the photo or the draft (they carry personal data).
 */
export async function POST(request: Request) {
  const config = readerConfig()
  if (!config) return NextResponse.json({ status: 'failed' }, { status: 503 })

  // Asks the sign-in service whether this request's session still stands; a
  // route handler answers 401 instead of redirecting to the login page.
  if (!(await currentUserId())) return NextResponse.json({ status: 'failed' }, { status: 401 })

  let incoming: FormData
  try {
    incoming = await request.formData()
  } catch {
    return NextResponse.json({ status: 'failed' }, { status: 400 })
  }
  const image = incoming.get('image')
  const today = incoming.get('today')
  const categories = incoming.get('categories')
  if (!(image instanceof Blob) || typeof today !== 'string' || typeof categories !== 'string') {
    return NextResponse.json({ status: 'failed' }, { status: 400 })
  }

  const outgoing = new FormData()
  outgoing.append('image', image, 'receipt.jpg')
  outgoing.append('today', today)
  outgoing.append('categories', categories)

  try {
    const upstream = await fetch(`${config.url}/receipts/extract`, {
      method: 'POST',
      headers: { 'x-receipt-key': config.key },
      body: outgoing,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
    return new NextResponse(await upstream.text(), {
      status: upstream.status,
      headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
    })
  } catch {
    return NextResponse.json({ status: 'failed' }, { status: 502 })
  }
}
