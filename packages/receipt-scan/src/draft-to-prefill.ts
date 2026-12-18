import type { MovementFormPrefill } from '@grana/movement-form'
import { normalizeMoneyAmount } from '@grana/validation'
import { expenseCategories } from './catalog'
import type { ReceiptDraft, ReceiptIssue, ScanCategory, ScanResponse } from './types'

/** The form fields a scan can fill, and so the ones it can highlight. */
export type ScanField = 'amount' | 'currency' | 'date' | 'description' | 'category' | 'reimbursement'

export type ScanOutcome =
  | { kind: 'draft'; prefill: MovementFormPrefill; highlighted: ScanField[]; note: string | null }
  | { kind: 'not_receipt' }
  | { kind: 'limit_reached' }
  | { kind: 'failed' }

type Context = {
  categories: ScanCategory[]
  /** Currencies the form's selected account holds; a draft in another one isn't loaded. */
  accountCurrencies: readonly ('ARS' | 'USD')[]
}

// Service field → form field.
const FORM_FIELD: Record<string, ScanField> = {
  total: 'amount',
  currency: 'currency',
  date: 'date',
  merchant: 'description',
  category: 'category',
  subcategory: 'category',
  reimbursement: 'reimbursement',
}

/**
 * Turns the service's answer into values for the open expense form.
 *
 * Empty beats wrong: a field the service could not read, or flagged with an
 * `error`, is loaded empty and highlighted; one flagged with a `warning` is
 * loaded and highlighted. The date is the exception to "empty": the form has
 * no empty date, so it stays on today and is highlighted.
 */
export function draftToPrefill(response: ScanResponse, context: Context): ScanOutcome {
  if (response.status === 'not_receipt') return { kind: 'not_receipt' }
  if (response.status === 'limit_reached') return { kind: 'limit_reached' }
  if (response.status !== 'ok') return { kind: 'failed' }
  const { draft, issues } = response
  if (!draft.is_receipt) return { kind: 'not_receipt' }

  const unreadable = new Set<ScanField>()
  const warned = new Set<ScanField>()
  for (const name of draft.unreadable_fields) {
    const field = FORM_FIELD[name]
    // An unreadable subcategory still leaves a usable category.
    if (name === 'subcategory') warned.add('category')
    else if (field) unreadable.add(field)
  }
  for (const issue of issues) mark(issue, unreadable, warned)

  const highlighted = new Set<ScanField>(warned)
  const take = <T>(field: ScanField, value: T | null): T | null => {
    if (value === null || unreadable.has(field)) {
      highlighted.add(field)
      return null
    }
    return value
  }

  let amount = take('amount', positiveAmount(draft.total))
  let reimbursement = draft.reimbursement === null || unreadable.has('reimbursement')
    ? null
    : positiveAmount(draft.reimbursement.amount)
  if (unreadable.has('reimbursement')) highlighted.add('reimbursement')

  let currencyCode = take('currency', draft.currency)
  if (currencyCode !== null && !context.accountCurrencies.includes(currencyCode)) {
    // Loading a dollar total into a peso-only account would be a wrong number;
    // the person picks the account, not the scan.
    currencyCode = null
    amount = null
    if (reimbursement !== null) highlighted.add('reimbursement')
    reimbursement = null
    highlighted.add('currency')
  }

  const date = take('date', isoDate(draft.date))
  const description = take('description', text(draft.merchant)) ?? ''
  const leaf = unreadable.has('category') ? null : resolveLeaf(draft, context.categories)
  if (leaf === null) highlighted.add('category')

  return {
    kind: 'draft',
    prefill: {
      amount: amount === null ? '' : String(amount),
      currencyCode,
      date,
      description,
      categoryId: leaf?.categoryId ?? '',
      subcategoryId: leaf?.subcategoryId ?? '',
      reimbursementAmount: reimbursement === null ? null : String(reimbursement),
    },
    highlighted: [...highlighted],
    note: text(draft.notes),
  }
}

function mark(issue: ReceiptIssue, unreadable: Set<ScanField>, warned: Set<ScanField>): void {
  const field = FORM_FIELD[issue.field]
  if (!field) return
  // A subcategory outside its category is dropped by `resolveLeaf`; the
  // category itself is still good, so it is only pointed at.
  if (issue.severity === 'error' && issue.field !== 'subcategory') unreadable.add(field)
  else warned.add(field)
}

function positiveAmount(value: number | null): number | null {
  if (value === null || !Number.isFinite(value) || value <= 0) return null
  return normalizeMoneyAmount(value)
}

function isoDate(value: string | null): string | null {
  return value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null
}

function text(value: string | null): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

/**
 * The (category, subcategory) the draft names, by `canonical_name`, in the
 * user's expense catalog. A subcategory without its category uses the one it
 * belongs to; a subcategory that isn't under the named category is dropped.
 */
function resolveLeaf(
  draft: ReceiptDraft,
  categories: ScanCategory[],
): { categoryId: string; subcategoryId: string } | null {
  const catalog = expenseCategories(categories)
  const activeSub = (c: ScanCategory, slug: string) =>
    c.subcategories.find((s) => s.is_active !== false && s.canonical_name === slug)

  if (draft.category !== null) {
    const category = catalog.find((c) => c.canonical_name === draft.category)
    if (!category) return null
    const sub = draft.subcategory === null ? undefined : activeSub(category, draft.subcategory)
    return { categoryId: category.id, subcategoryId: sub?.id ?? '' }
  }
  if (draft.subcategory !== null) {
    for (const category of catalog) {
      const sub = activeSub(category, draft.subcategory)
      if (sub) return { categoryId: category.id, subcategoryId: sub.id }
    }
  }
  return null
}
