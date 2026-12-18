// Recurrences read layer for mobile. The reads (list, detail, pending instances,
// top suggestion), the lazy generator and the suggestion detection live in
// `@grana/recurrences`, shared with web. These wrappers inject the native
// Data API client and keep app-level signatures; types are re-exported so the
// rest of the mobile app imports them from here.

import { db } from '../backend'
import {
  getDuplicateRulesFor,
  getRecurrences as getRecurrencesImpl,
  getRecurrenceDetail as getRecurrenceDetailImpl,
  getPendingRecurrenceInstances as getPendingRecurrenceInstancesImpl,
  getRecurrenceLinkedTransactionIds as getRecurrenceLinkedTransactionIdsImpl,
  getTopRecurrenceSuggestion as getTopRecurrenceSuggestionImpl,
  type DuplicateCandidate,
  type DuplicateMatch,
  type PendingRecurrenceInstance,
  type RecurrenceDetail,
  type RecurrenceStatus,
  type RecurrenceSummary,
} from '@grana/recurrences'

export type {
  DuplicateCandidate,
  DuplicateMatch,
  PendingRecurrenceInstance,
  RecurrenceDetail,
  RecurrenceStatus,
  RecurrenceSummary,
}

// Every active/paused rule (the hub partitions these into active/paused/finished
// tabs — "finished" is the DERIVED lifecycle state, asked of the calendar: no
// occurrence from today on, by `end_date` or by the limit, and never a DB status).
export async function getRecurrencesList(): Promise<RecurrenceSummary[]> {
  return getRecurrencesImpl(db, { statuses: ['active', 'paused'] })
}

// A single rule + its full instance history, keyed by `id`. Returns null when the
// rule is not found (or RLS-invisible) so the detail renders its not-found state.
export async function getRecurrenceDetail(id: string): Promise<RecurrenceDetail | null> {
  return getRecurrenceDetailImpl(db, id)
}

// Pending instances awaiting confirmation — the Vencimientos section of «Por
// revisar» and its header button.
export async function getPendingRecurrences(): Promise<PendingRecurrenceInstance[]> {
  return getPendingRecurrenceInstancesImpl(db)
}

// Strongest on-the-fly recurrence suggestion (or null). Auth resolved here; the
// package read takes an explicit userId (an index hint — RLS scopes the rows).
export async function getTopRecurrenceSuggestion() {
  const userId = await db.getUserId()
  if (!userId) return null
  return getTopRecurrenceSuggestionImpl(db, userId)
}

// Active rules that collide with a candidate (same account, currency and type,
// equal or nearly equal amount). Read BEFORE creating, to warn: it never blocks.
// Mirror of web's `checkDuplicateRecurrences` action.
export async function getDuplicateRules(candidate: DuplicateCandidate): Promise<DuplicateMatch[]> {
  return getDuplicateRulesFor(db, candidate)
}

// Which of these movements confirmed an occurrence of a recurring rule: the
// rows draw the ↻ mark (spec `activity`). Asked per loaded page, like web.
export async function getRecurrenceLinkedTransactionIds(ids: string[]): Promise<Set<string>> {
  return getRecurrenceLinkedTransactionIdsImpl(db, ids)
}
