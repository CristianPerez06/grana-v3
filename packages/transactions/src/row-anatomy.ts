import type { MovementKind } from '@grana/money-logic'
import type { FinancialMovement } from './movements'
import { resolveTone, type Tone } from './tone'

// The movement row's anatomy, decided once for web and native (spec `activity`:
// «La fila de movimiento muestra ícono de categoría, jerarquía y color
// semántico» and «… muestra marcadores de estado»). Each app only draws it.

/**
 * Title and taxonomy line of a row, from labels the caller already translated.
 *
 * The title is what the person wrote; without it, the subcategory, the
 * category or the type name, in that order. The taxonomy is the subtitle's
 * first part: the subcategory (or the category) — and, when the title already
 * took the subcategory, the category it belongs to, so the line never repeats
 * the title.
 */
export function rowTitleAndTaxonomy(args: {
  description: string | null
  /** Adjustments carry a meaningful title («Ajuste», a settlement label). */
  adjustmentTitle: string | null
  isCategorized: boolean
  categoryLabel: string | null
  subcategoryLabel: string | null
  typeLabel: string
}): { title: string; taxonomy: string | null } {
  const { description, adjustmentTitle, isCategorized, categoryLabel, subcategoryLabel, typeLabel } =
    args
  if (description) {
    return {
      title: description,
      taxonomy: isCategorized ? subcategoryLabel ?? categoryLabel : null,
    }
  }
  if (adjustmentTitle) return { title: adjustmentTitle, taxonomy: null }
  if (!isCategorized) return { title: typeLabel, taxonomy: null }
  if (subcategoryLabel) return { title: subcategoryLabel, taxonomy: categoryLabel }
  return { title: categoryLabel ?? typeLabel, taxonomy: null }
}

/** The movement was bought with a credit card: the icon carries the card badge. */
export const rowHasCardBadge = (movement: FinancialMovement): boolean =>
  movement.kind === 'installment_purchase' ||
  (movement.account_type === 'credit' && movement.kind !== 'card_payment')

/** Dated after today: dashed icon border and a gray amount. */
export const rowIsFuture = (movement: FinancialMovement, todayISO: string | null): boolean =>
  todayISO != null && movement.date > todayISO

/** A card charge whose statement is not paid yet: the «pendiente» marker. */
export const rowIsCardPending = (movement: FinancialMovement): boolean =>
  movement.card_status === 'pending'

/**
 * The amount's tone on the row: the shared tone matrix, except that a
 * movement dated after today is not a fact yet and reads neutral (gray).
 */
export const rowTone = (
  kind: MovementKind,
  sign: '+' | '-' | null,
  isPendingReimbursement: boolean,
  isFuture: boolean,
): Tone => (isFuture && !isPendingReimbursement ? 'neutral' : resolveTone(kind, sign, isPendingReimbursement))
