/**
 * The receipt-reader service's contract, as published at
 * `POST /receipts/extract` (repo `grana-receipt-reader`). Mirrored by hand:
 * the service lives outside the monorepo while the proof of concept runs.
 */

export type ReceiptIssue = {
  field: string
  severity: 'error' | 'warning'
  message: string
}

/** The draft fields the app reads; anything else the service adds is ignored. */
export type ReceiptDraft = {
  is_receipt: boolean
  date: string | null
  merchant: string | null
  total: number | null
  currency: 'ARS' | 'USD' | null
  reimbursement: { amount: number; label: string } | null
  category: string | null
  subcategory: string | null
  unreadable_fields: string[]
  notes: string | null
}

export type ScanResponse =
  | { status: 'ok'; draft: ReceiptDraft; issues: ReceiptIssue[] }
  | { status: 'not_receipt' }
  /** The person already used today's reads (the service answered 429). */
  | { status: 'limit_reached' }
  | { status: 'failed' }

/** One entry of the `categories` field: the user's catalog, keyed by `canonical_name`. */
export type ScanCatalogEntry = {
  slug: string
  name: string
  subcategories: { slug: string; name: string }[]
}

/**
 * The slice of a category row the scan needs. Structural, and as loose as the
 * movement form's own category type: a row without `canonical_name` can't be
 * named to the service, and a missing `is_active` means active (the catalog
 * serves active rows only).
 */
export type ScanCategory = {
  id: string
  name: string
  canonical_name?: string
  type: 'income' | 'expense' | 'both'
  is_active?: boolean
  subcategories: { id: string; name: string; canonical_name: string; is_active?: boolean }[]
}
