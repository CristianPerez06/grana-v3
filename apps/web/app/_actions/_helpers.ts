import { revalidatePath } from 'next/cache'

// Centralized server-side cache invalidation helpers for actions whose effect
// crosses several routes. Counterparts to the client-side TanStack helpers
// in `apps/web/lib/transactions/invalidation.ts` — keep the two in sync when
// adding a new route that surfaces data affected by a mutation.
//
// Each helper calls `revalidatePath('/<segment>', 'layout')` (the layout
// flag invalidates the segment + all descendants), so a single call covers
// dynamic routes like `/accounts/[id]` and `/activity/[id]` without
// enumerating them. Multiple calls are cheap; missing one means a route shows
// stale data on the next visit.

/**
 * Invalidate every route that surfaces movement data after a create, update,
 * or delete of a movement (income, expense, transfer, adjustment, exchange,
 * card payment).
 *
 * Affected routes:
 *   /dashboard     — hero (available balance), month balance, category teaser
 *   /activity  — list + breakdowns + filter options + recurrence links
 *   /accounts      — list + per-account balances + per-account movements
 *   /cards         — list + card period + card movements
 *   /shared        — household debt + pending settlements
 */
export function revalidateAfterMovementMutation(): void {
  revalidatePath('/dashboard')
  revalidatePath('/activity', 'layout')
  revalidatePath('/accounts', 'layout')
  revalidatePath('/cards', 'layout')
  revalidatePath('/shared')
}

/**
 * Invalidate routes affected by a recurrence rule mutation (create / update /
 * pause / resume / delete a rule) or a recurrence instance mutation that does
 * NOT create a movement on its own (e.g. skip an instance).
 *
 * Affected routes:
 *   /activity             — «Por revisar» (vencimientos + top suggestion)
 *   /activity/recurring   — rule list (and per-rule detail)
 *   /dashboard                — top suggestion is also surfaced here in some shells
 */
export function revalidateAfterRecurrenceMutation(): void {
  revalidatePath('/activity', 'layout')
  revalidatePath('/dashboard')
}

/**
 * Invalidate routes affected by a reimbursement mutation (confirm received /
 * cancel pending).
 *
 * Affected routes:
 *   /activity — «Por revisar» + list (the reimbursement row state changes)
 *   /accounts     — balance + per-account movement view
 *   /cards        — card period movements (when the reimbursement targets a card)
 *   /dashboard    — hero + breakdowns when the refund lands in the displayed month
 */
export function revalidateAfterReimbursementMutation(): void {
  revalidatePath('/activity', 'layout')
  revalidatePath('/accounts', 'layout')
  revalidatePath('/cards', 'layout')
  revalidatePath('/dashboard')
}

/**
 * Invalidate routes affected by a recurrence-suggestion mutation (accept the
 * suggestion as a new rule / dismiss).
 *
 * Affected routes:
 *   /activity             — the suggestion section of «Por revisar»
 *   /activity/recurring   — accepting a suggestion creates a new rule
 *   /dashboard                — its «Por revisar» button reads the suggestion
 */
export function revalidateAfterSuggestionMutation(): void {
  revalidatePath('/activity', 'layout')
  revalidatePath('/dashboard')
}

/**
 * Invalidate routes affected by an account mutation that does not touch
 * movements (archive, reactivate, delete, edit, currency add/deactivate).
 *
 * Affected routes:
 *   /accounts           — list (active + archived sections), and per-account
 *                         detail under /accounts/[id] (the `'layout'` flag
 *                         covers nested segments).
 *   /cards              — credit accounts surface here too; archive flows
 *                         under the credit-card sub-section read the same
 *                         account state.
 *   /dashboard          — hero balances + per-account chip breakdowns.
 *
 * Movement mutations should call `revalidateAfterMovementMutation` instead —
 * it already covers `/accounts` (layout) plus the movement-side routes.
 */
export function revalidateAfterAccountMutation(): void {
  revalidatePath('/accounts', 'layout')
  revalidatePath('/cards', 'layout')
  revalidatePath('/dashboard')
}

/**
 * Invalidate after a save or release.
 *
 * Only `/dashboard`: the reserve is a DECISION, not a movement. It creates no
 * row in `transactions`, changes no account balance and appears nowhere in
 * Movimientos — so `/activity`, `/accounts` and `/cards` have nothing to
 * refresh. The one number that moves is the disponible, and it lives on the
 * dashboard.
 *
 * If this ever needs to grow, the honest reason would be a NEW surface that
 * reads the reserve — not a movement route that suddenly shows one.
 */
export function revalidateAfterSavingsMutation(): void {
  revalidatePath('/dashboard')
}
