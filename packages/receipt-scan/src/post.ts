import type { ReceiptDraft, ReceiptIssue, ScanResponse } from './types'

/** Above the service's worst case: 30 s per attempt plus 2 retries, about 92 s. */
export const SCAN_TIMEOUT_MS = 100_000

type PostScan = {
  /** The reader service's address, without a trailing slash. */
  serviceUrl: string
  /**
   * The app's own Data API. The service checks the pass against it, so it
   * must be the branch the pass was issued for.
   */
  dataApiUrl: string
  /** The person's Grana pass — the same function the app's Data API client uses. */
  getToken: () => Promise<string | null>
  /** `image`, `today` and `categories`, already assembled by the platform. */
  body: FormData
  fetchImpl?: typeof fetch
  timeoutMs?: number
  /**
   * Told why a read failed — an HTTP status with the service's error message,
   * or an error's name and message. Never the photo, the draft or the pass.
   * The apps wire it to a development-only warning.
   */
  onFailure?: (reason: string) => void
}

/**
 * Sends one scan straight to the service, from the person's device, with
 * their session — the same request on web and native (spec `receipt-scan`).
 * Returns the service's answer. A 429 carrying `{status: 'limit_reached'}` is
 * `limit_reached`; anything else other than a well-formed 200 — no pass,
 * network error, timeout, 401, another 429, 4xx/5xx, a body that doesn't
 * parse — is `failed`, so the form has one "fill it in by
 * hand" path. Logs nothing: the photo and the draft carry personal data.
 */
export async function postScan(request: PostScan): Promise<ScanResponse> {
  const fetchImpl = request.fetchImpl ?? fetch
  // One deadline for the whole read: fetching the pass can stall too (a
  // refresh that never answers), and the form must not wait past it.
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), request.timeoutMs ?? SCAN_TIMEOUT_MS)
  try {
    const token = await untilAborted(
      request.getToken().catch(() => null),
      controller.signal,
    )
    if (controller.signal.aborted) {
      request.onFailure?.('timed out waiting for the session pass')
      return { status: 'failed' }
    }
    if (!token) {
      request.onFailure?.('no session pass to send')
      return { status: 'failed' }
    }

    const response = await fetchImpl(`${request.serviceUrl}/receipts/extract`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'x-grana-data-api': request.dataApiUrl },
      body: request.body,
      signal: controller.signal,
    })
    // Only the reader's own 429 means the daily cap: a proxy in front of it
    // (Vercel) can rate-limit too, and that must not tell the person to wait
    // until tomorrow.
    if (response.status === 429 && (await isDailyCap(response))) return { status: 'limit_reached' }
    if (response.status !== 200) {
      request.onFailure?.(`HTTP ${response.status}: ${await errorMessage(response)}`)
      return { status: 'failed' }
    }
    const parsed = parseScanResponse(await response.json())
    if (parsed.status === 'failed') request.onFailure?.('service answered failed or an unexpected body')
    return parsed
  } catch (error) {
    request.onFailure?.(error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error')
    return { status: 'failed' }
  } finally {
    clearTimeout(timer)
  }
}

/** Resolves with `promise`, or with null as soon as `signal` aborts. */
function untilAborted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T | null> {
  return new Promise((resolve) => {
    const onAbort = () => resolve(null)
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      () => {
        signal.removeEventListener('abort', onAbort)
        resolve(null)
      },
    )
  })
}

/** Checks the shape the apps read; anything off is treated as a failed read. */
export function parseScanResponse(json: unknown): ScanResponse {
  if (!isRecord(json)) return { status: 'failed' }
  if (json.status === 'not_receipt') return { status: 'not_receipt' }
  if (json.status !== 'ok' || !isRecord(json.draft) || !Array.isArray(json.issues)) {
    return { status: 'failed' }
  }
  const d = json.draft
  const reimbursement = isRecord(d.reimbursement) && typeof d.reimbursement.amount === 'number'
    ? { amount: d.reimbursement.amount, label: typeof d.reimbursement.label === 'string' ? d.reimbursement.label : '' }
    : null
  const draft: ReceiptDraft = {
    is_receipt: d.is_receipt === true,
    date: stringOrNull(d.date),
    merchant: stringOrNull(d.merchant),
    total: typeof d.total === 'number' ? d.total : null,
    currency: d.currency === 'ARS' || d.currency === 'USD' ? d.currency : null,
    reimbursement,
    category: stringOrNull(d.category),
    subcategory: stringOrNull(d.subcategory),
    unreadable_fields: Array.isArray(d.unreadable_fields)
      ? d.unreadable_fields.filter((f): f is string => typeof f === 'string')
      : [],
    notes: stringOrNull(d.notes),
  }
  const issues: ReceiptIssue[] = json.issues.flatMap((i) =>
    isRecord(i) && typeof i.field === 'string' && (i.severity === 'error' || i.severity === 'warning')
      ? [{ field: i.field, severity: i.severity, message: typeof i.message === 'string' ? i.message : '' }]
      : [],
  )
  return { status: 'ok', draft, issues }
}

/** Whether a 429 is the reader's daily cap, read from a clone so the body stays readable. */
async function isDailyCap(response: Response): Promise<boolean> {
  try {
    const json: unknown = await response.clone().json()
    return isRecord(json) && json.status === 'limit_reached'
  } catch {
    return false
  }
}

/** The `message` of an error body (Nest sends one); never a draft. */
async function errorMessage(response: Response): Promise<string> {
  try {
    const json: unknown = await response.json()
    return isRecord(json) && typeof json.message === 'string' ? json.message : '(no message)'
  } catch {
    return '(no body)'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}
