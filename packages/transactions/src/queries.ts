import type { GranaDbClient, Json } from '@grana/backend'
import { UNCATEGORIZED_ID } from '@grana/dashboard'
import {
  cajaCutOrFilter,
  categoryOwnPortion,
  countsAsCategorySpend,
  financialTodayISO,
} from '@grana/money-logic'
import type {
  PendingReimbursementVM,
  TransactionCategory,
  TransactionWithDetails,
} from './types'
import { toFinancialMovement, type FinancialMovement } from './movements'
import {
  DEFAULT_MOVEMENTS_LIMIT,
  resolveMonthRange,
  SUBCATEGORY_NONE_MARKER,
  toMovementsPageFilters,
  type MovementFilters,
} from './filters'

// The select shape shared by every per-row detail read (movements list, detail,
// installment family). The global movements feed uses the get_movements_page RPC
// instead, so it does not go through this constant.
// `is_active` on both taxonomy embeds is what lets the edit form tell an
// archived classification from a live one: the category catalog only serves
// active rows, so a movement classified with something since archived would
// otherwise open with an unresolvable id and lose its category on save.
export const TRANSACTION_SELECT = `
  *,
  category:categories(id, name, canonical_name, color, icon, user_id, is_active, type),
  subcategory:subcategories(id, name, canonical_name, category_id, user_id, is_active),
  destination_account:accounts!transactions_transfer_destination_account_id_fkey(id, name, type, institution:institutions(name)),
  source_account:accounts!transactions_account_id_fkey(id, name, type, institution:institutions(name)),
  period_payments!period_payments_transaction_id_fkey(
    id,
    period_id,
    period:card_periods(
      id,
      start_date,
      end_date,
      due_date,
      account:accounts(id, name, type)
    )
  ),
  recurrence_instance:recurrence_instances!recurrence_instances_confirmed_transaction_id_fkey(id)
`

// Reimbursements derive their category from the linked expense. PostgREST can't
// reliably embed a self-referential FK (transactions → transactions), so we
// stitch it in a second query (same approach grana-v2 used for cashback).
// Only the per-row detail reads still need this — the global movements page
// gets the linked expense embedded by the get_movements_page RPC.
//
// The `.in('id', …)` below has no explicit bound, but its product is DISPLAY
// metadata (the origin expense's category), not a money number, so the
// "complete by construction" requirement of `web-data-access` does not reach it:
// a truncated result degrades a label, it never corrupts a balance.
export async function attachLinkedExpenses(
  supabase: GranaDbClient,
  rows: TransactionWithDetails[],
): Promise<TransactionWithDetails[]> {
  const linkedIds = [
    ...new Set(
      rows
        .filter((r) => r.type === 'reimbursement' && r.linked_transaction_id)
        .map((r) => r.linked_transaction_id as string),
    ),
  ]
  if (linkedIds.length === 0) return rows

  const { data } = await supabase
    .from('transactions')
    .select('id, description, amount, currency_code, date, category:categories(id, name, canonical_name, color, icon, user_id), subcategory:subcategories(id, name, canonical_name, category_id, user_id)')
    .in('id', linkedIds)

  type LinkedExpense = NonNullable<TransactionWithDetails['linked_expense']>
  const map = new Map<string, LinkedExpense>()
  for (const e of (data ?? []) as unknown as LinkedExpense[]) {
    map.set(e.id, {
      id: e.id,
      description: e.description,
      amount: e.amount,
      currency_code: e.currency_code,
      date: e.date,
      category: e.category,
      subcategory: e.subcategory,
    })
  }

  return rows.map((r) =>
    r.type === 'reimbursement' && r.linked_transaction_id
      ? { ...r, linked_expense: map.get(r.linked_transaction_id) ?? null }
      : r,
  )
}

// A pending reimbursement is an expectation, not history: it lives in the
// "A confirmar" block, not in the chronological list. Cancelled ones are hidden
// too. Only RECEIVED reimbursements are facts that belong in the history.
export const isHistoryRow = (r: TransactionWithDetails): boolean =>
  r.type !== 'reimbursement' || (r.received_at != null && r.cancelled_at == null)

// ── getAccountMovementsAscending ──────────────────────────────────────────────
// Every movement affecting an account, in calculation order (date/created_at/id
// ASC). No user-facing filtering: the running balance needs the full history to
// be correct, and /accounts/[id] applies the filters + slice client-side over
// this dataset (the visible page and the balance share the same underlying data
// — TanStack caches one fetch, not two). The caller composes this with
// `computeRunningBalances` from `@grana/money-logic`.
//
// It IS paginated, exhaustively: the read walks `.range()` until the set is
// exhausted. Its product is a balance, so it must be complete BY CONSTRUCTION
// (spec `web-data-access`) — a plain `.select()` is silently capped by
// PostgREST's server-side `max-rows`, and an account whose history crosses that
// ceiling would render a running balance missing its oldest movements with no
// error to show for it.

/** Rows per round-trip. Independent of the server's `max-rows`: the loop
 *  advances by what actually came back and stops on an empty page, so a smaller
 *  server cap costs extra round-trips but never truncates. */
const ACCOUNT_MOVEMENTS_PAGE_SIZE = 1000

export async function getAccountMovementsAscending(
  supabase: GranaDbClient,
  accountId: string,
): Promise<TransactionWithDetails[]> {
  const rows: TransactionWithDetails[] = []

  for (let offset = 0; ; ) {
    const { data, error } = await supabase
      .from('transactions')
      .select(TRANSACTION_SELECT)
      .or(`account_id.eq.${accountId},transfer_destination_account_id.eq.${accountId}`)
      // Deterministic order is what makes the paging stable — without it the
      // pages could overlap or skip rows.
      .order('date', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + ACCOUNT_MOVEMENTS_PAGE_SIZE - 1)

    if (error) throw error

    const batch = (data ?? []) as unknown as TransactionWithDetails[]
    if (batch.length === 0) break

    rows.push(...batch)
    offset += batch.length
  }

  return attachLinkedExpenses(supabase, rows.filter(isHistoryRow))
}

// ── getPendingReimbursements ───────────────────────────────────────────────────
// Pending reimbursements (expected, not yet received nor cancelled), surfaced in
// the "A confirmar" block. Optionally scoped to one account (its account detail).
//
// OWNERSHIP: the block is a list of the user's OWN pending reimbursements —
// every row it shows must be confirmable and cancellable by her. RLS alone does
// not give that: migration 0023 widened the `transactions` SELECT policy to the
// household's shared rows, so a reintegro of the other member (which inherits
// `is_shared` + `household_id` from a shared expense) passes it, while
// `confirmReimbursement` / `cancelReimbursement` scope their write to
// `user_id = userId` and answer "Reintegro no encontrado.". The owner filter
// therefore lives HERE, in the one read both web and mobile call, so the read
// and the write cannot drift apart again (bug #95).

export async function getPendingReimbursements(
  supabase: GranaDbClient,
  accountId?: string,
): Promise<PendingReimbursementVM[]> {
  const userId = await supabase.getUserId()
  if (!userId) return []

  let query = supabase
    .from('transactions')
    .select(
      'id, reimbursement_target, estimated_amount, currency_code, account_id, card_period_id, linked_transaction_id, source_account:accounts!transactions_account_id_fkey(name)',
    )
    .eq('user_id', userId)
    .eq('type', 'reimbursement')
    .is('received_at', null)
    .is('cancelled_at', null)
    .order('date', { ascending: true })

  if (accountId) query = query.eq('account_id', accountId)

  const { data, error } = await query
  if (error) throw error

  const rows = (data ?? []) as unknown as Array<{
    id: string
    reimbursement_target: 'account' | 'statement'
    estimated_amount: number
    currency_code: 'ARS' | 'USD'
    account_id: string | null
    card_period_id: string | null
    linked_transaction_id: string | null
    source_account: { name: string } | null
  }>

  // Derived category + description from the linked expenses (one batched query).
  const linkedIds = [
    ...new Set(rows.map((r) => r.linked_transaction_id).filter((id): id is string => Boolean(id))),
  ]
  const linkedMap = new Map<
    string,
    { description: string | null; date: string; category: TransactionCategory | null }
  >()
  if (linkedIds.length > 0) {
    const { data: linked } = await supabase
      .from('transactions')
      .select('id, description, date, category:categories(id, name, canonical_name, color, icon, user_id)')
      .in('id', linkedIds)
    for (const e of (linked ?? []) as unknown as Array<{
      id: string
      description: string | null
      date: string
      category: TransactionCategory | null
    }>) {
      linkedMap.set(e.id, { description: e.description, date: e.date, category: e.category })
    }
  }

  return rows.map((r) => {
    const linked = r.linked_transaction_id ? linkedMap.get(r.linked_transaction_id) : undefined
    return {
      id: r.id,
      target: r.reimbursement_target,
      estimatedAmount: r.estimated_amount,
      currencyCode: r.currency_code,
      accountId: r.account_id,
      accountName: r.source_account?.name ?? null,
      cardPeriodId: r.card_period_id,
      categoryName: linked?.category?.name ?? null,
      categoryCanonicalName: linked?.category?.canonical_name ?? null,
      categoryIsSystem: linked?.category != null && linked.category.user_id === null,
      categoryIcon: linked?.category?.icon ?? null,
      categoryColor: linked?.category?.color ?? null,
      expenseDescription: linked?.description ?? null,
      expenseDate: linked?.date ?? null,
    }
  })
}

// ── Global movements feed ─────────────────────────────────────────────────────
// The `/activity` feed (web) and the mobile Movimientos tab. The whole page
// — filters, the isHistoryRow rule, the linked-expense self-join and the limit+1
// lookahead — is resolved by the `get_movements_page` RPC in ONE round-trip
// (migration 0029). These functions only translate the `MovementFilters`
// contract to the RPC's jsonb input and map rows to `FinancialMovement`.
//
// Actividad scrolls forever: each page is asked once, at `offset` = rows
// already loaded, and appended (spec `activity`: «El listado global está
// paginado»). There is no ceiling — `hasMore` comes from the lookahead row alone.

export async function getGlobalMovements(
  supabase: GranaDbClient,
  options: { limit?: number; offset?: number; filters?: MovementFilters } = {},
): Promise<FinancialMovement[]> {
  const page = await getGlobalMovementsPage(supabase, options)
  return page.movements
}

export type MovementsPage = {
  movements: FinancialMovement[]
  /** Whether rows remain after this page (the RPC's limit+1 lookahead). */
  hasMore: boolean
  /** The `offset` that asks for the next page. */
  nextOffset: number
}

export async function getGlobalMovementsPage(
  supabase: GranaDbClient,
  options: { limit?: number; offset?: number; filters?: MovementFilters } = {},
): Promise<MovementsPage> {
  const { limit = DEFAULT_MOVEMENTS_LIMIT, offset = 0, filters = {} } = options

  // Period resolution (custom range wins over `month`) and the shared-filter
  // precedence live in `toMovementsPageFilters`, so the list and the per-month
  // breakdowns slice the same window.
  const { data, error } = await supabase.rpc('get_movements_page', {
    p_filters: toMovementsPageFilters(filters) as Json,
    p_limit: limit,
    p_offset: offset,
  })
  if (error) throw error

  const rows = (data ?? []) as unknown as TransactionWithDetails[]

  const movements = rows.slice(0, limit).map(toFinancialMovement)
  return {
    movements,
    hasMore: rows.length > limit,
    nextOffset: offset + movements.length,
  }
}

/**
 * How many movements the list would show for these filters — the «Ver N
 * movimientos» of the filter panel. Same payload as `getGlobalMovementsPage`,
 * and the RPC counts over the same SQL definition the list reads
 * (`movements_matching`, migration 0005), so the two never disagree.
 */
export async function countMovements(
  supabase: GranaDbClient,
  filters: MovementFilters = {},
): Promise<number> {
  const { data, error } = await supabase.rpc('count_movements', {
    p_filters: toMovementsPageFilters(filters) as Json,
  })
  if (error) throw error
  return Number(data ?? 0)
}

// Lightweight check used by the empty-state copy in the movements feed: with no
// filters and no search, an empty list is the welcome variant (first-time user).
// LIMIT 1 so the cost is constant regardless of dataset size.

export async function hasAnyTransaction(supabase: GranaDbClient): Promise<boolean> {
  const { data, error } = await supabase.from('transactions').select('id').limit(1)
  if (error) throw error
  return (data?.length ?? 0) > 0
}

// ── Transaction-graph detail reads ────────────────────────────────────────────
// The reads that feed a movement's own detail graph: the transaction itself (+
// linked expense), its installment family, and its reimbursements. Isomorphic
// (`GranaDbClient`) so both the web detail page and the mobile
// `/activity/[txId]` screen consume them from here — one implementation, same
// select shape (`TRANSACTION_SELECT`) and linked-expense enrich as the feed.

export async function getTransactionDetail(
  supabase: GranaDbClient,
  id: string,
): Promise<TransactionWithDetails | null> {
  const { data, error } = await supabase
    .from('transactions')
    .select(TRANSACTION_SELECT)
    .eq('id', id)
    .single()

  if (error) {
    if (error.code === 'PGRST116') return null
    throw error
  }

  const [enriched] = await attachLinkedExpenses(supabase, [
    data as unknown as TransactionWithDetails,
  ])
  return enriched ?? null
}

// Returns parent + all child rows for a given parent_id (or null if not found).

export async function getInstallmentFamily(
  supabase: GranaDbClient,
  parentId: string,
): Promise<{
  parent: TransactionWithDetails | null
  children: TransactionWithDetails[]
}> {
  const [parentResult, childrenResult] = await Promise.all([
    supabase.from('transactions').select(TRANSACTION_SELECT).eq('id', parentId).single(),
    supabase
      .from('transactions')
      .select(TRANSACTION_SELECT)
      .eq('parent_id', parentId)
      .order('installment_n', { ascending: true }),
  ])

  if (parentResult.error && parentResult.error.code !== 'PGRST116') throw parentResult.error
  if (childrenResult.error) throw childrenResult.error

  return {
    parent: parentResult.error ? null : (parentResult.data as unknown as TransactionWithDetails),
    children: (childrenResult.data ?? []) as unknown as TransactionWithDetails[],
  }
}

// All reimbursements linked to an expense, in EVERY state (pending / received /
// cancelled), to show on the expense detail. Cancelled ones are otherwise
// invisible and unreachable.

export type ExpenseReimbursementVM = {
  id: string
  amount: number
  currencyCode: 'ARS' | 'USD'
  target: 'account' | 'statement'
  state: 'pending' | 'received' | 'cancelled'
  date: string
}

export async function getReimbursementsForExpense(
  supabase: GranaDbClient,
  expenseId: string,
): Promise<ExpenseReimbursementVM[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('id, amount, currency_code, reimbursement_target, received_at, cancelled_at, date')
    .eq('type', 'reimbursement')
    .eq('linked_transaction_id', expenseId)
    .order('created_at', { ascending: true })

  if (error) throw error

  return (data ?? []).map((r) => ({
    id: r.id,
    amount: r.amount,
    currencyCode: r.currency_code as 'ARS' | 'USD',
    target: r.reimbursement_target as 'account' | 'statement',
    state: r.cancelled_at ? 'cancelled' : r.received_at ? 'received' : 'pending',
    date: r.date,
  }))
}

// ── getMonthCategoryLines (drilled reconciliation list) ────────────────────────
// The rows that COMPOSE a category's weight in the "En qué se fue" donut for a
// month + currency. Uses the SAME devengado lens as `getMonthCategoryBreakdown`
// (shared helpers `countsAsCategorySpend` / `categoryOwnPortion`), so the sum of
// the rows' displayed amounts equals the donut weight BY CONSTRUCTION — the
// `category-lens` reconcile test guards the helpers against drift.
//
//   - installment CHILDREN by their due month (not the off-ledger parent);
//   - shared movements at the USER's part (`amount` overridden to her split);
//   - shared with no own part (100% the other member) omitted;
//   - received reimbursements of the category as their own inflow rows — they
//     net the spend down (expense sign '-' + reimbursement sign '+' → the
//     signed sum is the weight);
//   - statement payment excluded.
//
// Optionally narrows to a subcategory (the in-category drill). This is a
// DRILL-ONLY view: unlike the general feed (`get_movements_page`, CAJA lens) it
// shows children and the user's part, and never replaces the general list.

export type MonthCategoryLines = {
  movements: FinancialMovement[]
  /** Cuota position per child-installment movement id, for the "Cuota n de N" chip. */
  installments: Map<string, { n: number; total: number }>
}

export async function getMonthCategoryLines(
  supabase: GranaDbClient,
  month: string,
  categoryId: string,
  currency: 'ARS' | 'USD',
  subcategoryId?: string,
  todayISO: string = financialTodayISO(),
): Promise<MonthCategoryLines> {
  const { from, to } = resolveMonthRange(month)
  const isUncategorized = categoryId === UNCATEGORIZED_ID
  // Same CAJA temporal cut the donut applies — the list must keep summing to the
  // weight it drills into, so both sides discard exactly the same rows.
  const cut = cajaCutOrFilter(todayISO)

  // Expenses of the category in the month (devengado): normal + card consumos +
  // cuota CHILDREN (their date lands in the month). No status filter — children
  // carry status='pending'/'paid'. The parent is fetched only if its purchase
  // date is in the month, and skipped by the lens below.
  let expenseQuery = supabase
    .from('transactions')
    .select(TRANSACTION_SELECT)
    .eq('type', 'expense')
    .eq('currency_code', currency)
    .gte('date', from ?? '')
    .lte('date', to ?? '')
    .or(cut)
  expenseQuery = isUncategorized
    ? expenseQuery.is('category_id', null)
    : expenseQuery.eq('category_id', categoryId)
  if (subcategoryId) {
    expenseQuery =
      subcategoryId === SUBCATEGORY_NONE_MARKER
        ? expenseQuery.is('subcategory_id', null)
        : expenseQuery.eq('subcategory_id', subcategoryId)
  }

  // Received (not cancelled) reimbursements in the month; their category is
  // DERIVED from the linked expense, so fetch broadly then filter below.
  const reimbQuery = supabase
    .from('transactions')
    .select(TRANSACTION_SELECT)
    .eq('type', 'reimbursement')
    .eq('currency_code', currency)
    .not('received_at', 'is', null)
    .is('cancelled_at', null)
    .gte('date', from ?? '')
    .lte('date', to ?? '')
    .or(cut)

  const [expenseResult, reimbResult] = await Promise.all([expenseQuery, reimbQuery])
  if (expenseResult.error) throw expenseResult.error
  if (reimbResult.error) throw reimbResult.error

  const expenseRows = (expenseResult.data ?? []) as unknown as TransactionWithDetails[]
  const reimbRowsAll = await attachLinkedExpenses(
    supabase,
    (reimbResult.data ?? []) as unknown as TransactionWithDetails[],
  )
  // Keep only reimbursements whose linked expense sits in this category (and
  // subcategory, when drilling) — mirrors the donut's derived-category netting.
  const targetCategory = isUncategorized ? null : categoryId
  const reimbRows = reimbRowsAll.filter((r) => {
    const linkedCat = r.linked_expense?.category?.id ?? null
    if (linkedCat !== targetCategory) return false
    if (!subcategoryId) return true
    const linkedSub = r.linked_expense?.subcategory?.id ?? null
    return subcategoryId === SUBCATEGORY_NONE_MARKER ? linkedSub === null : linkedSub === subcategoryId
  })

  // The user's part for shared rows (household "cuenta corriente"). The split
  // RLS exposes both members, so filter by her uid explicitly.
  const sharedIds = [
    ...new Set([
      ...expenseRows.filter((e) => e.is_shared).map((e) => e.id),
      ...reimbRows.filter((r) => r.is_shared).map((r) => r.id),
    ]),
  ]
  const mySplitByTx = new Map<string, number>()
  if (sharedIds.length > 0) {
    const userId = await supabase.getUserId()
    if (userId) {
      const { data: splits } = await supabase
        .from('shared_expense_split')
        .select('transaction_id, amount_assigned')
        .eq('user_id', userId)
        .in('transaction_id', sharedIds)
      for (const s of splits ?? [])
        mySplitByTx.set(s.transaction_id as string, Number(s.amount_assigned))
    }
  }

  const movements: FinancialMovement[] = []
  const installments = new Map<string, { n: number; total: number }>()

  const pushLine = (tx: TransactionWithDetails, share: number) => {
    const mv = toFinancialMovement(tx)
    // Show the user's part: override the amount the row displays (and thus the
    // reconciliation sum) to her share. Non-shared → share === full amount.
    movements.push({ ...mv, amount: Math.abs(share) })
    if (tx.installment_n != null && tx.installments_total != null) {
      installments.set(tx.id, { n: tx.installment_n, total: tx.installments_total })
    }
  }

  for (const e of expenseRows) {
    if (
      !countsAsCategorySpend({
        is_parent: e.is_parent,
        hasStatementPayment: (e.period_payments?.length ?? 0) > 0,
      })
    )
      continue
    const share = categoryOwnPortion(e, mySplitByTx)
    if (share === null) continue // shared with no own part → not ours
    pushLine(e, share)
  }
  for (const r of reimbRows) {
    const share = categoryOwnPortion(r, mySplitByTx)
    if (share === null) continue
    pushLine(r, share)
  }

  // Feed order: date desc, then created_at/id desc — same as the global feed.
  movements.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.created_at.localeCompare(a.created_at) ||
      b.id.localeCompare(a.id),
  )

  return { movements, installments }
}
