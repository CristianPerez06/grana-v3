import type { QueryClient } from '@tanstack/react-query'
import {
  assignSettlementAccountCore,
  createHouseholdCore,
  createInviteCore,
  deleteSettlementCore,
  joinHouseholdCore,
  leaveHouseholdCore,
  registerSettlementCore,
  updateHouseholdConfigCore,
  type SharedMutationResult,
} from '@grana/shared'
import { db } from '../backend'
import { invalidateAfterSharedMutation, invalidateAfterSettlement } from './invalidation'

// Native analogue of the web `'use server'` actions in `app/_actions/shared.ts`.
// No 'use server': screens call these directly. Each resolves the userId, calls
// the SAME isomorphic mutator-core the web action calls, and on success
// invalidates the affected query keys. The core's typed result (`ok`,
// `formError`, `fieldErrors`, plus `id`/`code`) is returned as-is — the
// `formError`/`fieldErrors` strings are already Spanish, exactly as web surfaces
// them, so there is no translation layer.

async function requireUserId(): Promise<string> {
  const userId = await db.getUserId()
  if (!userId) throw new Error('Unauthorized')
  return userId
}

export type { SharedMutationResult }

export async function createHousehold(
  queryClient: QueryClient,
  input: unknown,
): Promise<SharedMutationResult & { id?: string }> {
  const userId = await requireUserId()
  const res = await createHouseholdCore(db, userId, input)
  if (res.ok) invalidateAfterSharedMutation(queryClient)
  return res
}

export async function joinHousehold(
  queryClient: QueryClient,
  input: unknown,
): Promise<SharedMutationResult> {
  await requireUserId() // require an authenticated session
  const res = await joinHouseholdCore(db, input)
  if (res.ok) invalidateAfterSharedMutation(queryClient)
  return res
}

export async function createInvite(
  queryClient: QueryClient,
): Promise<SharedMutationResult & { code?: string }> {
  const userId = await requireUserId()
  const res = await createInviteCore(db, userId)
  if (res.ok) invalidateAfterSharedMutation(queryClient)
  return res
}

export async function updateHouseholdConfig(
  queryClient: QueryClient,
  input: unknown,
): Promise<SharedMutationResult> {
  const userId = await requireUserId()
  const res = await updateHouseholdConfigCore(db, userId, input)
  if (res.ok) invalidateAfterSharedMutation(queryClient)
  return res
}

export async function leaveHousehold(queryClient: QueryClient): Promise<SharedMutationResult> {
  const userId = await requireUserId()
  const res = await leaveHouseholdCore(db, userId)
  if (res.ok) invalidateAfterSharedMutation(queryClient)
  return res
}

export async function registerSettlement(
  queryClient: QueryClient,
  input: unknown,
): Promise<SharedMutationResult & { id?: string }> {
  const userId = await requireUserId()
  const res = await registerSettlementCore(db, userId, input)
  if (res.ok) invalidateAfterSettlement(queryClient)
  return res
}

export async function assignSettlementAccount(
  queryClient: QueryClient,
  input: unknown,
): Promise<SharedMutationResult> {
  const userId = await requireUserId()
  const res = await assignSettlementAccountCore(db, userId, input)
  if (res.ok) invalidateAfterSettlement(queryClient)
  return res
}

export async function deleteSettlement(
  queryClient: QueryClient,
  settlementId: string,
): Promise<SharedMutationResult> {
  const userId = await requireUserId()
  const res = await deleteSettlementCore(db, userId, settlementId)
  if (res.ok) invalidateAfterSettlement(queryClient)
  return res
}
