import type { ReceiptDraft, ReceiptIssue, ScanCategory, ScanResponse } from '../src/types'

export const comida: ScanCategory = {
  id: 'cat-comida',
  name: 'Comida',
  canonical_name: 'comida',
  type: 'expense',
  is_active: true,
  subcategories: [
    { id: 'sub-super', name: 'Supermercado', canonical_name: 'supermercado', is_active: true },
    { id: 'sub-rappi', name: 'Rappi', canonical_name: 'rappi', is_active: true },
    { id: 'sub-old', name: 'Vieja', canonical_name: 'vieja', is_active: false },
  ],
}

export const transporte: ScanCategory = {
  id: 'cat-transporte',
  name: 'Transporte',
  canonical_name: 'transporte',
  type: 'expense',
  is_active: true,
  subcategories: [{ id: 'sub-nafta', name: 'Nafta', canonical_name: 'nafta', is_active: true }],
}

export const sueldo: ScanCategory = {
  id: 'cat-sueldo',
  name: 'Sueldo',
  canonical_name: 'sueldo',
  type: 'income',
  is_active: true,
  subcategories: [],
}

export const categories = [comida, transporte, sueldo]

/** The COTO receipt the service read in production (coto_2). */
export const cotoDraft: ReceiptDraft = {
  is_receipt: true,
  date: '2026-11-06',
  merchant: 'COTO',
  total: 9299.05,
  currency: 'ARS',
  reimbursement: null,
  category: 'comida',
  subcategory: 'supermercado',
  unreadable_fields: [],
  notes: null,
}

export const ok = (draft: Partial<ReceiptDraft> = {}, issues: ReceiptIssue[] = []): ScanResponse => ({
  status: 'ok',
  draft: { ...cotoDraft, ...draft },
  issues,
})
