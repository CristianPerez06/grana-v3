import type { ReceiptDraft, ReceiptIssue, ScanResponse } from './types'

/** Above the service's worst case: 30 s per attempt plus 2 retries, about 92 s. */
export const SCAN_TIMEOUT_MS = 100_000

type PostScan = {
  /** The service's `/receipts/extract` (native) or Grana's own proxy route (web). */
  endpoint: string
  headers?: Record<string, string>
  /** `image`, `today` and `categories`, already assembled by the platform. */
  body: FormData
  fetchImpl?: typeof fetch
  timeoutMs?: number
  /**
   * Told why a read failed — an HTTP status with the service's error message,
   * or an error's name and message. Never the photo or the draft. The apps
   * wire it to a development-only warning, to tell a bad key from a timeout.
   */
  onFailure?: (reason: string) => void
}

/**
 * Sends one scan request and returns the service's answer. Anything other than
 * a well-formed 200 — network error, timeout, 401, 4xx/5xx, a body that doesn't
 * parse — comes back as `failed`, so the form has one "fill it in by hand"
 * path. Logs nothing: the photo and the draft carry personal data.
 */
export async function postScan(request: PostScan): Promise<ScanResponse> {
  const fetchImpl = request.fetchImpl ?? fetch
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), request.timeoutMs ?? SCAN_TIMEOUT_MS)
  try {
    const response = await fetchImpl(request.endpoint, {
      method: 'POST',
      headers: request.headers,
      body: request.body,
      signal: controller.signal,
    })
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

/** The `message` of an error body (Nest and Grana's route send one); never a draft. */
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
