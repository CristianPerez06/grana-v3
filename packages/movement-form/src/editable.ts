/** Movement types the unified form never edits. */
type NotFormEditable = 'reimbursement' | 'settlement'

/**
 * Whether a movement of this type is edited with the movement form. A
 * reimbursement is edited from its origin expense (the "Tiene reintegro"
 * block) and a debt settlement is reverted from Compartido: neither has a form
 * to open, so the detail must not offer «Editar» for them. The one rule behind
 * both apps' edit context and the native detail's «Editar» (spec
 * `movement-detail`). A type guard, so callers keep the narrowed type.
 */
export function isEditableWithMovementForm<T extends string>(
  type: T,
): type is Exclude<T, NotFormEditable> {
  return type !== 'reimbursement' && type !== 'settlement'
}
