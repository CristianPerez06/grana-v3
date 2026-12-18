import type { MovementFilters as MovementFiltersState } from './filters'

// Canonical TanStack Query keys for the /activity route, plus the few
// cross-route keys it consumes (accounts, categories, household). Single source
// so consumers (`useQuery` callers and the invalidation helpers in PR 3) share
// exact prefixes without drifting. Keys are arrays — TanStack treats them
// structurally, but importing the constant avoids accidental shape changes.

export const QUERY_KEYS = {
  // Drawer / form data — long staleTime, used to gate the header button.
  accountsList: ['accounts', 'list'] as const,
  categoriesTree: ['categories', 'tree'] as const,
  householdDetail: ['household', 'detail'] as const,
  // App start date (user signup) — the floor for the movement date picker.
  appStartDate: ['profile', 'app-start-date'] as const,

  // /activity sections. The infinite list is keyed on the projected query
  // shape alone (no page size): a change that moves the query starts a new list
  // on its first page, and unrelated React state does not invalidate the cache.
  transactionsPage: (filters: MovementFiltersState) => ['transactions', 'page', filters] as const,
  transactionsLinkedRecurrenceIds: (txIds: readonly string[]) =>
    ['transactions', 'linked-recurrence-ids', txIds] as const,
  // Every subcategory comes with the catalog, so one key serves every category.
  transactionsFilterOptions: ['transactions', 'filter-options'] as const,
  // «Ver N movimientos»: the count of the panel's draft, keyed like the page.
  transactionsCount: (filters: MovementFiltersState) => ['transactions', 'count', filters] as const,
  transactionsPendingReimbursements: ['transactions', 'pending-reimbursements'] as const,
  transactionsHasAny: ['transactions', 'has-any'] as const,

  // Spending overview breakdowns — keyed by what the underlying query needs.
  breakdownExpense: (month: string) =>
    ['transactions', 'breakdown', 'expense', month] as const,
  breakdownExpenseSubcategory: (month: string, categoryId: string) =>
    ['transactions', 'breakdown', 'expense', month, 'subcategory', categoryId] as const,
  breakdownIncome: (month: string) =>
    ['transactions', 'breakdown', 'income', month] as const,
  // Drilled reconciliation list: the movements that compose a category's donut
  // weight (devengado lens), for the active month + currency (+ subcategory).
  categoryLines: (
    month: string,
    categoryId: string,
    currency: 'ARS' | 'USD',
    subcategoryId: string | null,
  ) => ['transactions', 'category-lines', month, categoryId, currency, subcategoryId] as const,
  // Whether the user operates in USD at all (bimoneda) — drives the ARS/USD
  // toggle in the spending overview. User-level, month-independent.
  hasUsdAccount: ['transactions', 'breakdown', 'has-usd-account'] as const,

  // Recurrences side-car queries.
  recurrencesPendingInstances: ['recurrences', 'pending-instances'] as const,
  recurrencesTopSuggestion: ['recurrences', 'top-suggestion'] as const,

  // /accounts/[id] shell — header detail, full ascending history (drives the
  // running balance + the visible list since both are sliced client-side),
  // institutions catalog (drawer), pending reimbursements scoped to the account.
  accountDetail: (accountId: string) => ['account', 'detail', accountId] as const,
  accountMovementsAscending: (accountId: string) =>
    ['account', 'movements-ascending', accountId] as const,
  accountPendingReimbursements: (accountId: string) =>
    ['reimbursements', 'pending', 'account', accountId] as const,
  institutions: ['institutions'] as const,
} as const
