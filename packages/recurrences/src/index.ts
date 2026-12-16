// @grana/recurrences — the isomorphic recurrence data layer (reads + lazy
// generator + suggestion enrichment + lifecycle/instance mutations), consumed by
// both the web server actions and the mobile mutators. Auth + cache invalidation
// stay in each platform's shell. The pure date/frequency/suggestion math lives in
// @grana/money-logic; the thin movement creates confirm delegates to live in
// @grana/transactions-mutations.

export {
  getRecurrences,
  getPendingRecurrenceInstances,
  getPendingInstancesByRecurrenceId,
  getRecurrenceDetail,
  countPendingSharedRecurrenceInstances,
  getRecurrenceLinkedTransactionIds,
  getRecurrenceLinkForTransaction,
  occurrenceAfterDelete,
  generateDueRecurrenceInstances,
  withGenerationTimeout,
  GENERATION_TIMEOUT_MS,
  withReadTimeout,
  READ_TIMEOUT_MS,
  READ_TIMEOUT_ERROR,
  getTopRecurrenceSuggestion,
  getDuplicateRulesFor,
  buildPendingInstanceInsert,
  selectReconstructionBatch,
  reconstructionHorizon,
  RECONSTRUCTION_BATCH_SIZE,
  type RuleBacklog,
  type GenerationResult,
  type RecurrenceRuleForGeneration,
  type RecurrenceLinkForTransaction,
} from './queries'

export {
  createRecurrence,
  confirmRecurrenceInstance,
  skipRecurrenceInstance,
  updateRecurrence,
  pauseRecurrence,
  resumeRecurrence,
  deleteRecurrence,
  deleteMovementResolvingRecurrence,
  acceptRecurrenceSuggestion,
  dismissRecurrenceSuggestion,
  type RecurrenceActionResult,
  type RecurrenceHousehold,
  type SeededRecurrenceResolution,
} from './mutations'
export {
  RECURRENCE_GUARD_CODES,
  guardMessageKey,
  type RecurrenceGuard,
  type RecurrenceGuardCode,
} from './guards'
export {
  closeAmounts,
  DUPLICATE_AMOUNT_TOLERANCE,
  findDuplicateRules,
  groupDuplicateRules,
  duplicateRuleIds,
  type DuplicateCandidate,
  type DuplicateMatch,
  type ExistingRuleForDuplicateCheck,
} from './duplicates'

export {
  mapInstanceToConfirmPlan,
  RecurrenceMapError,
  type ConfirmInstancePlan,
  type ConfirmInstanceContext,
  type InstanceSnapshot,
  type RecurrenceMapErrorCode,
} from './mapper'

export type {
  Recurrence,
  RecurrenceInstance,
  RecurrenceSummary,
  RecurrenceDetail,
  EnrichedRecurrenceInstance,
  PendingInstance,
  PendingRecurrenceInstance,
  RecurrenceAccount,
  RecurrenceCategory,
  RecurrenceSubcategory,
  RecurrenceMovementType,
  RecurrenceStatus,
  RecurrenceInstanceStatus,
  RecurrenceCurrencyCode,
} from './types'

export {
  reviewUrgency,
  resolutionPreview,
  materializationOutcome,
  reviewFeedState,
  reviewAlertTone,
  reviewBackHref,
  reviewScreenHref,
  REVIEW_ORIGINS,
  REVIEW_SCREEN_PATH,
  LEGACY_REVIEW_SCREEN_PATH,
  legacyReviewRedirectHref,
  reviewInboxState,
  reviewInboxAllClear,
  reviewInboxLabel,
  REVIEW_INBOX_LABEL_KEYS,
  type ReviewInboxState,
  type ReviewOrigin,
  canUndo,
  canUnlink,
  recurrenceLinkLabelKey,
  resolveAheadMessageKeys,
  RESOLVE_AHEAD_MESSAGE_KEYS,
  RESOLVE_AHEAD_MOVEMENT_TYPES,
  type ResolveAheadMovementType,
  type ReviewUrgency,
  type ResolutionPreview,
  type MaterializationOutcome,
  type ReviewFeedState,
  type ReviewAlertTone,
} from './review-surface'
export {
  getRecurrenceLinkCandidates,
  linkMovementToRecurrence,
  unlinkMovementFromRecurrence,
  registerRecurrenceAhead,
  BLOCKING_ACTIONS,
  describeBlockingSettlements,
  admitsOccurrence,
  type LinkCandidate,
  type LinkErrorCode,
  type LinkResult,
  type UnlinkResult,
  type RegisterAheadResult,
  type BlockingSettlements,
} from './link'
export { linkErrorMessageKeys, LINK_ERROR_MESSAGE_KEYS } from './link-messages'

export { recurrenceTitle, type RecurrenceTitleParts } from './display-title'
export { referenceDateChoice } from './schedule-edit'
export type { ReferenceDateChoice } from './schedule-edit'
export { formatCompactDate, type CompactDateLocale } from './compact-date'
export {
  deleteMovementExplained,
  deleteErrorMessageKeys,
  DELETE_ERROR_MESSAGE_KEYS,
} from './undo'
