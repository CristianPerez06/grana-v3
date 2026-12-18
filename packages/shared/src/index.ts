// @grana/shared — platform-agnostic data layer for the Compartido (shared
// household) domain. Reads take a Supabase client as their first argument;
// write mutator-cores validate + call the atomic RPC and return a typed result
// with no platform glue. Consumed by both apps/web and apps/mobile. UI-free by
// design so it never pulls a second copy of React into the monorepo.

export type {
  Household,
  HouseholdMember,
  DebtByCurrency,
  DebtRollforwardByCurrency,
  PendingSettlement,
  SharedExpenseItem,
} from './types'

export {
  getHousehold,
  getHouseholdDebt,
  getHouseholdDebtRollforward,
  getHouseholdOutlook,
  getCurrentAccount,
  getPendingSettlements,
  getSharedAccruedMovements,
  getMovementSharedInfo,
  getSharedExpenses,
  pickInitialCurrency,
  nextChangeFrom,
  type CurrentAccountData,
  type CurrentAccountNextChange,
  type MovementSharedInfo,
} from './queries'

export {
  createHouseholdCore,
  createInviteCore,
  joinHouseholdCore,
  updateHouseholdConfigCore,
  leaveHouseholdCore,
  registerSettlementCore,
  assignSettlementAccountCore,
  deleteSettlementCore,
  type SharedMutationResult,
} from './mutations'

export {
  householdSpendingSplit,
  householdSpendingTrend,
  activeCurrencies,
  type HouseholdSpendingSplit,
  type MemberContribution,
  type SpendingTrend,
} from './spending'

export * from './current-account-view'

export {
  rememberAccountReturn,
  peekAccountReturn,
  clearAccountReturn,
  type AccountList,
  type AccountReturn,
} from './account-return'
