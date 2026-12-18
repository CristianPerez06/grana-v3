export {
  getAccountMovementsAscending,
  getPendingReimbursements,
  // Global movements feed (the `/activity` list + the mobile Movimientos
  // tab): paginated read over the get_movements_page RPC.
  getGlobalMovements,
  getGlobalMovementsPage,
  // «Ver N movimientos»: counts what the page lists for the same filters.
  countMovements,
  hasAnyTransaction,
  // Transaction-graph detail reads (the web detail page + the mobile
  // `/activity/[txId]` screen). Isomorphic; same select/enrich as the feed.
  getTransactionDetail,
  getInstallmentFamily,
  getReimbursementsForExpense,
  // The drilled reconciliation list of a category ("En qué se fue"). It lives
  // HERE and not next to `getMonthCategoryBreakdown` in `@grana/dashboard`
  // because it needs the movement machinery below (`TRANSACTION_SELECT`,
  // `attachLinkedExpenses`, `toFinancialMovement`), and this package already
  // depends on `@grana/dashboard` — putting it there would close the cycle.
  getMonthCategoryLines,
  // Internal helpers shared with the web-retained transactions feed reads
  // (getTransactions, getMonthCategoryLines) so the select shape and the
  // linked-expense / history-row rules are not duplicated.
  TRANSACTION_SELECT,
  attachLinkedExpenses,
  isHistoryRow,
} from './queries'
export type { ExpenseReimbursementVM, MonthCategoryLines, MovementsPage } from './queries'
// The «Estado» row of an expense with reimbursements (the detail, web + native).
export { expenseReimbursementStatus } from './reimbursement-status'
export type { ExpenseReimbursementStatus } from './reimbursement-status'

export type {
  Transaction,
  TransactionType,
  ReimbursementTarget,
  TransactionCategory,
  TransactionSubcategory,
  TransactionAccount,
  TransactionWithDetails,
  PendingReimbursementVM,
} from './types'

// Display-VM layer: the `FinancialMovement` union a movement row renders, the
// pure bridge to `resolveMovementView`, and the DB→movement mappers of the
// global feed (shared with the mobile Movimientos tab).
export {
  toMovementViewInput,
  toFinancialMovement,
  isRecurringRow,
  toInitialBalanceMovement,
  isInitialBalanceMovement,
  INITIAL_BALANCE_ID_PREFIX,
  sharedRowInfo,
} from './movements'
export type {
  FinancialMovement,
  MovementReviewFlag,
  ReimbursementState,
  IncomeMovement,
  ExpenseMovement,
  CardPaymentMovement,
  TransferMovement,
  AdjustmentMovement,
  CardInstallmentMovement,
  ExchangeMovement,
  ReimbursementMovement,
  SharedRowInfo,
} from './movements'

// Movement filters contract + month helpers (the `/activity` feed, the
// mobile Movimientos tab, and the account-detail client filtering).
export {
  resolveMonthRange,
  wholeMonthOf,
  monthOf,
  shiftMonth,
  movementMatchesText,
  SUBCATEGORY_NONE_MARKER,
  DEFAULT_MOVEMENTS_LIMIT,
  MOVEMENTS_LIMIT_STEP,
  MAX_MOVEMENTS_LIMIT,
  MOVEMENT_TYPE_KEYS,
  toMovementsPageFilters,
} from './filters'
export type {
  MovementFilters,
  MovementTypeFilter,
  MovementCurrencyFilter,
} from './filters'

// Amount tone (pure). `toneToClass` (Tailwind) stays in web.
export { resolveTone } from './tone'
export type { Tone } from './tone'
export {
  rowTitleAndTaxonomy,
  rowHasCardBadge,
  rowIsFuture,
  rowIsCardPending,
  rowTone,
} from './row-anatomy'

// Option catalog for the movement filters sheet (accounts / categories /
// subcategories of the active category), shared by web and mobile.
export { getMovementFilterOptions } from './filter-options'
export type { MovementFilterOptions } from './filter-options'

// Activity's address ↔ filters codec, shared by web and native so the same link
// opens the same view (spec `activity`).
export {
  ACTIVITY_PATH,
  parseActivityParams,
  pruneActivityParams,
  hasActivityParams,
  activityQuery,
  activityHref,
  activityParamsRecord,
  activityFrom,
  activityBackHref,
} from './activity-params'
export type { ActivityParams, PaidByFilter } from './activity-params'

// THE movement-filter rules (state, seed, transitions, chips and count, query
// projection, drill, empty state, in-memory match), shared by web and native for
// Actividad and the account detail (spec `activity`).
export {
  emptyFilters,
  seedFilters,
  normalizeFilters,
  setCategory,
  setSubcategory,
  setSharedScope,
  setPaidBy,
  setAccountIds,
  quickChips,
  toggleQuickChip,
  paidWithSummary,
  collapsePaidWith,
  offersPaidWith,
  joinNames,
  clearSheetFilters,
  clearFiltersAndSearch,
  hasActiveSearch,
  adaptFiltersForQuery,
  movesTheQuery,
  activeFilterChips,
  activeFilterCount,
  wholeMonth,
  isPureCategoryDrill,
  emptyVariant,
  clearEmptyState,
  filtersSkipRows,
  movementMatchesFilters,
} from './movement-filters-state'
export type {
  MovementFiltersState,
  FilterSurfaceOptions,
  FilterChip,
  FilterChipKey,
  EmptyVariant,
  SharedScope,
  QuickChip,
  QuickChipKey,
  QuickChipContext,
  PaidWithSummary,
} from './movement-filters-state'

// The line icon of each system category, for the movement row (web + native).
export { categoryIconKey, categoryIconBackground, SYSTEM_CATEGORY_ICONS } from './category-icons'
export type { CategoryIconKey } from './category-icons'
