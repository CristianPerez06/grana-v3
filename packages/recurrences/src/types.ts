import type { Database } from '@grana/backend'
import type {
  LastExpectedOccurrence,
  RecurrenceFrequencyLabel,
  RecurrenceLifecycle,
} from '@grana/money-logic'

type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type RecurrenceMovementType = 'income' | 'expense' | 'transfer'
export type RecurrenceStatus = 'active' | 'paused' | 'deleted'
export type RecurrenceInstanceStatus = 'pending' | 'skipped' | 'confirmed'
export type RecurrenceCurrencyCode = 'ARS' | 'USD'

export type RecurrenceAccount = {
  id: string
  name: string
  type: 'cash' | 'bank' | 'credit'
}

export type RecurrenceCategory = {
  id: string
  name: string
  canonical_name: string
  color: string | null
  icon: string | null
  /** NULL = system category (translatable via `categories.{canonical_name}`). */
  user_id: string | null
}

export type RecurrenceSubcategory = {
  id: string
  name: string
  canonical_name: string
  category_id: string
  /** NULL = system subcategory (translatable via `subcategories.{canonical_name}`). */
  user_id: string | null
}

export type Recurrence = Omit<
  Tables<'recurrences'>,
  'movement_type' | 'frequency' | 'status' | 'currency_code'
> & {
  movement_type: RecurrenceMovementType
  frequency: RecurrenceFrequencyLabel
  status: RecurrenceStatus
  currency_code: RecurrenceCurrencyCode
}

export type RecurrenceInstance = Omit<
  Tables<'recurrence_instances'>,
  'status' | 'currency_code'
> & {
  status: RecurrenceInstanceStatus
  currency_code: RecurrenceCurrencyCode
}

/**
 * An instance plus the embeds the screens need — ANY instance, whatever its
 * status. `due_date` stays nullable here, because for an occurrence resolved
 * before 0064 the vencimiento is unrecoverable and the row carries `NULL` +
 * `due_date_is_unknown`. The history list renders exactly these.
 */
export type EnrichedRecurrenceInstance = RecurrenceInstance & {
  /**
   * The rule, with ITS OWN categoría and subcategoría attached
   * (`attachRuleClassification`). Surfaces that name the rule read these two —
   * `recurrenceTitle` tries the subcategoría before the categoría. The fields
   * below are the OCCURRENCE's snapshot and can differ after a single pendiente
   * is edited.
   */
  recurrence: Recurrence & {
    category: RecurrenceCategory | null
    subcategory: RecurrenceSubcategory | null
  }
  account: RecurrenceAccount | null
  destination_account: RecurrenceAccount | null
  category: RecurrenceCategory | null
  subcategory: RecurrenceSubcategory | null
}

/**
 * What it means for an occurrence to be STILL AWAITING A DECISION.
 *
 * Both halves are narrowings, and they belong together: `due_date: string`
 * without `status: 'pending'` is a promise about resolved rows too, which is
 * false — a `confirmed` occurrence from before 0064 has no recoverable
 * vencimiento. Read as one shape, the type says exactly what the database
 * enforces.
 *
 * An unresolved occurrence always has an exact vencimiento: 0064's backfill set
 * `pending` and `skipped` rows exactly, its compatibility trigger derives it on
 * insert for any client that only writes `scheduled_date`, the immutability
 * guard refuses to clear it, and `chk_recurrence_instances_unresolved_has_due_date`
 * rejects the one transition that could reintroduce a NULL (a historical
 * `confirmed` row updated back to `pending`). `validate_schema.sql` checks the
 * same invariant over existing data.
 *
 * Narrowing it is what lets every surface read the vencimiento instead of
 * `scheduled_date` — which on a resolved row is a legacy date of uncertain
 * meaning and was never the occurrence's identity. Anything that also holds
 * history takes the un-narrowed type instead: claiming a non-null `due_date` for
 * a confirmed 2023 occurrence would be a lie the compiler helps spread.
 */
type Unresolved = {
  status: 'pending'
  due_date: string
}

/** An unresolved occurrence with no embeds — what the per-rule read returns. */
export type PendingInstance = RecurrenceInstance & Unresolved

/** An unresolved occurrence plus its embeds — the review feed rows. */
export type PendingRecurrenceInstance = EnrichedRecurrenceInstance & Unresolved

export type RecurrenceSummary = Recurrence & {
  account: RecurrenceAccount | null
  destination_account: RecurrenceAccount | null
  category: RecurrenceCategory | null
  subcategory: RecurrenceSubcategory | null
  /**
   * Every occurrence of this rule still awaiting a decision, oldest first.
   *
   * A COLLECTION, not one row. The single-pending invariant is what turned an
   * unreviewed occurrence into a permanent stop (#96), so a rule can now hold
   * several at once and a surface that renders `[0]` shows one of many rather
   * than the only one. Empty when the rule is up to date.
   */
  pending_instances: PendingInstance[]
  /**
   * Occurrences of this rule that ALREADY EXIST from today onward, plus its seed
   * date when the rule was created from a movement — everything a projection has
   * to subtract so it does not announce as upcoming something that already is.
   *
   * Small in practice but NOT bounded to today's: since `recurrence-link-movement`
   * an occurrence can exist with a FUTURE due date — resolving ahead writes the
   * November occurrence in September, and unlinking it leaves it pending there.
   * The read takes every existing date from today onward, in any state.
   * A plain array, not a Set, because it crosses the server/client boundary.
   */
  covered_occurrences: string[]
  /**
   * Next calendar occurrence on or after today that does NOT already exist (the
   * "próximo" the surfaces announce), or null if the rule has no further
   * occurrence. It answers "what is announced as next", never "what can be acted
   * on": an existing occurrence — resolved or still pending, past or future —
   * is excluded here and operated on from its own row (spec `recurring-occurrences`, «Qué
   * se puede hacer sobre un vencimiento depende de su estado, no de la pantalla»).
   */
  next_occurrence: string | null
  /**
   * Positions of the rule's calendar already spent — what `max_occurrences`
   * counts. Asked to the database in ONE call for the whole list
   * (`recurrence_positions_spent_batch`), never counted from
   * `pending_instances`: a rule seeded by a movement has no row for its first
   * occurrence, so counting rows credits a spent plan with cuotas it does not
   * have.
   */
  positions_spent: number
  /**
   * What the screens SHOW about this rule: active, paused, finalizada — derived
   * from the calendar on every read, never from `status`, which goes on saying
   * what the user did to the rule. Grouping the hub by this is what keeps an
   * exhausted rule from being counted among the active ones.
   */
  lifecycle: RecurrenceLifecycle
  /**
   * When the rule's last occurrence is expected, when that can be known.
   *
   * A discriminated union and not a nullable date on purpose: "no se puede saber
   * todavía" (an open pause) is a different answer from "no hay ninguna", and a
   * UI handed a date for the first case would print an estimate as if it were
   * certain.
   */
  last_expected_occurrence: LastExpectedOccurrence
}

export type RecurrenceDetail = RecurrenceSummary & {
  /**
   * The rule's whole history, newest first — `confirmed` and `skipped` included,
   * so `due_date` may be NULL. NOT `PendingRecurrenceInstance[]`: that type
   * promises an exact vencimiento, which only an unresolved occurrence has.
   */
  instances: EnrichedRecurrenceInstance[]
}
