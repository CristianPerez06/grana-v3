import {
  acceptRecurrenceSuggestion as acceptRecurrenceSuggestionImpl,
  confirmRecurrenceInstance as confirmRecurrenceInstanceImpl,
  createRecurrence as createRecurrenceImpl,
  deleteRecurrence as deleteRecurrenceImpl,
  dismissRecurrenceSuggestion as dismissRecurrenceSuggestionImpl,
  generateDueRecurrenceInstances,
  pauseRecurrence as pauseRecurrenceImpl,
  resumeRecurrence as resumeRecurrenceImpl,
  skipRecurrenceInstance as skipRecurrenceInstanceImpl,
  updateRecurrence as updateRecurrenceImpl,
  getRecurrenceLinkCandidates as getRecurrenceLinkCandidatesImpl,
  linkMovementToRecurrence as linkMovementToRecurrenceImpl,
  unlinkMovementFromRecurrence as unlinkMovementFromRecurrenceImpl,
  registerRecurrenceAhead as registerRecurrenceAheadImpl,
  linkErrorMessageKeys,
  guardMessageKey,
  type RecurrenceGuardCode,
  type RecurrenceHousehold,
  type GenerationResult,
  type LinkCandidate,
  type LinkErrorCode,
  type BlockingSettlements,
} from '@grana/recurrences'
import { db } from '../backend'
import { getHousehold } from '../shared/queries'

// The mobile binding of the recurrence lifecycle/instance mutations. The shared
// impls in `@grana/recurrences` own validation + the DB write; this shell only
// resolves who is signed in (`db.getUserId()`) and localizes the result. Cache
// invalidation lives in the screen's success handler, not here.

type Translate = (key: string, values?: Record<string, string | number>) => string

export type RecurrenceMutationOutcome =
  | { ok: true }
  | { ok: false; formError: string }

async function currentUserId(): Promise<string | null> {
  const userId = await db.getUserId()
  return userId ?? null
}

// Map the package result to a fully-localized outcome. A `mapErrorCode` (a
// RecurrenceMapError from confirming) is translated via `recurrences.mapper_errors`;
// un rechazo del circuito de vincular / registrar por anticipado se traduce con
// la tabla del package; un rechazo de guarda (`guardCode`: regla no encontrada,
// instancia ya resuelta, cuenta sin esa moneda…) se traduce bajo
// `recurrences.guards.*`; y sólo lo que no trae ningún código degrada al error
// genérico. Antes todo lo que no era vínculo caía ahí: el usuario leía «Algo
// salió mal» donde web nombraba el motivo, en español, aunque la app estuviera
// en inglés.
//
// La rama de vínculo vive ACÁ, en la función que usan todas las mutaciones, y no
// en una segunda función al lado: registrar un pago por anticipado llamaba a la
// versión sin vínculo y mostraba «algo salió mal» donde web nombraba el motivo.
// Con una sola función no hay cuál elegir.
function localize(
  result:
    | { ok: true }
    | {
        ok: false
        formError?: string
        errorCode?: string
        mapErrorCode?: string
        linkErrorCode?: LinkErrorCode
        blockedBy?: BlockingSettlements
        guardCode?: RecurrenceGuardCode
        guardParams?: Record<string, string | number>
        fieldErrors?: Record<string, string | undefined>
      },
  t: Translate,
): RecurrenceMutationOutcome {
  if (result.ok) return { ok: true }
  if (result.mapErrorCode) {
    return { ok: false, formError: t(`recurrences.mapper_errors.${result.mapErrorCode}`) }
  }
  const linkKeys = linkErrorMessageKeys(result)
  if (linkKeys) {
    return { ok: false, formError: linkKeys.map((key) => t(`recurrences.link.${key}`)).join(' ') }
  }
  const guardKey = guardMessageKey(result)
  if (guardKey) {
    return { ok: false, formError: t(`recurrences.${guardKey}`, result.guardParams) }
  }
  return { ok: false, formError: t('recurrences.errors.generic') }
}

// Form variant for create/edit. The guards a form can hit (usable account,
// destination equal to origin, limit below what is spent…) arrive with a
// `guardCode` and are translated like everywhere else. It used to hand back the
// package's raw `formError` — Spanish, whatever the app's language — because
// that was the only way to show a reason at all. Field-level validation is
// handled client-side by the form, so a `fieldErrors`-only result — which
// shouldn't happen once the form pre-validates — degrades to the generic error.
function localizeForm(
  result:
    | { ok: true }
    | {
        ok: false
        formError?: string
        errorCode?: string
        mapErrorCode?: string
        guardCode?: RecurrenceGuardCode
        guardParams?: Record<string, string | number>
        fieldErrors?: Record<string, string | undefined>
      },
  t: Translate,
): RecurrenceMutationOutcome {
  if (result.ok) return { ok: true }
  const guardKey = guardMessageKey(result)
  if (guardKey) {
    return { ok: false, formError: t(`recurrences.${guardKey}`, result.guardParams) }
  }
  return { ok: false, formError: t('recurrences.errors.generic') }
}

function authError(t: Translate): { ok: false; formError: string } {
  return { ok: false, formError: t('recurrences.errors.generic') }
}

// Map the mobile `Household` (from getHousehold) to the `RecurrenceHousehold`
// shape the package's createRecurrence needs to validate a shared expense rule.
async function recurrenceHousehold(): Promise<RecurrenceHousehold> {
  const household = await getHousehold()
  if (!household) return null
  return { id: household.id, members: household.members.map((m) => ({ userId: m.userId })) }
}

// Lazy materialization of due instances (fire-and-forget from the hub on focus).
// `created` tells the caller whether to invalidate; `remaining` and `error` are
// what the screen needs in order to offer continuing the reconstruction and to
// avoid rendering a failure as "nothing to review".
export async function generateDueInstances(): Promise<GenerationResult> {
  const userId = await currentUserId()
  if (!userId) return { created: 0, remaining: 0, error: null }
  return generateDueRecurrenceInstances(db, userId)
}

export async function pauseRecurrence(
  id: string,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await pauseRecurrenceImpl(db, userId, id), t)
}

export async function resumeRecurrence(
  id: string,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await resumeRecurrenceImpl(db, userId, id), t)
}

export async function deleteRecurrence(
  id: string,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await deleteRecurrenceImpl(db, userId, id), t)
}

// Create a rule from scratch (no movement today). The package materializes the
// first due instance as pending. `input` is validated inside the package.
export async function createRecurrence(
  input: unknown,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  const household = await recurrenceHousehold()
  return localizeForm(await createRecurrenceImpl(db, userId, input, household), t)
}

// Edit a rule's mutable fields (amount/frequency/end_date/description). `patch`
// is validated inside the package.
export async function updateRecurrence(
  id: string,
  patch: unknown,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localizeForm(await updateRecurrenceImpl(db, userId, id, patch), t)
}

export async function confirmRecurrenceInstance(
  instanceId: string,
  overrides: unknown,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(
    await confirmRecurrenceInstanceImpl(db, userId, instanceId, overrides),
    t,
  )
}

export async function skipRecurrenceInstance(
  instanceId: string,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await skipRecurrenceInstanceImpl(db, userId, instanceId), t)
}

// Carries the new rule's id, so «Por revisar» can offer to open it — web's
// server action returns it the same way.
export async function acceptRecurrenceSuggestion(
  input: unknown,
  t: Translate,
): Promise<RecurrenceMutationOutcome & { id?: string }> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  const result = await acceptRecurrenceSuggestionImpl(db, userId, input)
  return result.ok ? { ok: true, id: result.id } : localize(result, t)
}

export async function dismissRecurrenceSuggestion(
  input: unknown,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await dismissRecurrenceSuggestionImpl(db, userId, input), t)
}

// ── Vincular, desvincular y registrar antes del vencimiento ───────────────────
//
// Paridad con las server actions de web: la implementación compartida hace el
// trabajo y este shell resuelve auth y traduce el rechazo. La invalidación de
// cache la hace la pantalla, como el resto de los mutators de acá.

export async function getRecurrenceLinkCandidates(
  recurrenceId: string,
  dueDate: string,
  widen = false,
): Promise<LinkCandidate[]> {
  return getRecurrenceLinkCandidatesImpl(db, { recurrenceId, dueDate, widen })
}

export async function linkMovementToRecurrence(
  args: {
    recurrenceId: string
    dueDate: string
    transactionId: string
    confirmConversion?: boolean
  },
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await linkMovementToRecurrenceImpl(db, args), t)
}

export async function unlinkMovementFromRecurrence(
  instanceId: string,
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await unlinkMovementFromRecurrenceImpl(db, { instanceId, userId }), t)
}

export async function registerRecurrenceAhead(
  args: {
    recurrenceId: string
    dueDate: string
    date?: string
    amount?: number
    accountId?: string
  },
  t: Translate,
): Promise<RecurrenceMutationOutcome> {
  const userId = await currentUserId()
  if (!userId) return authError(t)
  return localize(await registerRecurrenceAheadImpl(db, userId, args), t)
}
