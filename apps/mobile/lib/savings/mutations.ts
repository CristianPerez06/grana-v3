import {
  reserveAvailability as reserveAvailabilityImpl,
  releaseAvailability as releaseAvailabilityImpl,
  createPurpose as createPurposeImpl,
  renamePurpose as renamePurposeImpl,
  deletePurpose as deletePurposeImpl,
  allocateToPurpose as allocateToPurposeImpl,
  unallocateFromPurpose as unallocateFromPurposeImpl,
  type SavingsMutationResult,
} from '@grana/savings'
import { getTodayAR } from '@grana/money-logic'
import { db } from '../backend'

/**
 * Native shell over the shared mutations. Mobile has no server actions, so the
 * user id comes from the session and the call goes straight to the package —
 * the cap and the floor still live inside it, validated against a fresh server
 * read at write time.
 */
async function currentUserId(): Promise<string> {
  const userId = await db.getUserId()
  const id = userId
  if (!id) throw new Error('Unauthorized')
  return id
}

export async function reserveAvailability(input: unknown): Promise<SavingsMutationResult> {
  return reserveAvailabilityImpl({
    supabase: db,
    userId: await currentUserId(),
    input,
    today: getTodayAR(),
  })
}

export async function releaseAvailability(input: unknown): Promise<SavingsMutationResult> {
  return releaseAvailabilityImpl({
    supabase: db,
    userId: await currentUserId(),
    input,
    today: getTodayAR(),
  })
}

// ── Propósitos ────────────────────────────────────────────────────────────────
// Ninguna de las tres toca un número: crear, renombrar y borrar son operaciones
// sobre una etiqueta. El borrado en particular devuelve la plata a «Sin destino»
// por la regla del schema, no por algo que se haga acá.

export async function createPurpose(input: unknown): Promise<SavingsMutationResult> {
  return createPurposeImpl({ supabase: db, userId: await currentUserId(), input })
}

export async function renamePurpose(
  purposeId: string,
  input: unknown,
): Promise<SavingsMutationResult> {
  return renamePurposeImpl({ supabase: db, purposeId, input })
}

export async function deletePurpose(purposeId: string): Promise<SavingsMutationResult> {
  return deletePurposeImpl({ supabase: db, purposeId })
}

/**
 * Apartar ⇄ soltar. No mueven plata ni cambian el disponible: lo que entra en un
 * grupo sale del otro.
 */
export async function allocateToPurpose(input: unknown): Promise<SavingsMutationResult> {
  return allocateToPurposeImpl({ supabase: db, userId: await currentUserId(), input })
}

export async function unallocateFromPurpose(input: unknown): Promise<SavingsMutationResult> {
  return unallocateFromPurposeImpl({ supabase: db, userId: await currentUserId(), input })
}
