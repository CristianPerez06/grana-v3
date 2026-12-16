'use server'

import {
  revalidateAfterMovementMutation,
  revalidateAfterRecurrenceMutation,
  revalidateAfterSuggestionMutation,
} from './_helpers'
import { getTranslations } from 'next-intl/server'
import { createClient } from '@/lib/backend/server'
import {
  generateDueRecurrenceInstances,
  type GenerationResult,
} from '@/lib/recurrences/queries'
import { getHousehold } from '@grana/shared'
import {
  type AcceptRecurrenceSuggestionInput,
  type ConfirmRecurrenceInstanceInput,
  type CreateRecurrenceFromMovementInput,
  type CreateRecurrenceInput,
  type DismissRecurrenceSuggestionInput,
  type UpdateRecurrenceInput,
} from '@grana/validation'
import { createRecurrenceFromMovement as createRecurrenceFromMovementOrchestrator } from '@grana/transactions-mutations'
import {
  acceptRecurrenceSuggestion as acceptRecurrenceSuggestionImpl,
  confirmRecurrenceInstance as confirmRecurrenceInstanceImpl,
  createRecurrence as createRecurrenceImpl,
  deleteRecurrence as deleteRecurrenceImpl,
  dismissRecurrenceSuggestion as dismissRecurrenceSuggestionImpl,
  pauseRecurrence as pauseRecurrenceImpl,
  resumeRecurrence as resumeRecurrenceImpl,
  skipRecurrenceInstance as skipRecurrenceInstanceImpl,
  updateRecurrence as updateRecurrenceImpl,
  getDuplicateRulesFor,
  getRecurrenceLinkCandidates as getRecurrenceLinkCandidatesImpl,
  linkMovementToRecurrence as linkMovementToRecurrenceImpl,
  unlinkMovementFromRecurrence as unlinkMovementFromRecurrenceImpl,
  registerRecurrenceAhead as registerRecurrenceAheadImpl,
  linkErrorMessageKeys,
  guardMessageKey,
  type RecurrenceGuardCode,
  type DuplicateCandidate,
  type DuplicateMatch,
  type LinkCandidate,
  type LinkErrorCode,
  type BlockingSettlements,
} from '@grana/recurrences'
import type { ActionResult } from './types'
import { translatePostgresError } from './_lib/translate-error'
import { getAuthenticatedUserId } from './_lib/auth'

// ── Rechazos con código ───────────────────────────────────────────────────────
// El package dice CUÁL fue el rechazo (`guardCode`, ver `guards.ts` en
// @grana/recurrences) y conserva el texto en español como fallback. Acá se
// traduce con el catálogo de web, bajo `recurrences.guards.*`. Antes el texto
// llegaba tal cual a una app en inglés. Nativo hace lo mismo en su `localize`.

type GuardCarrier = {
  guardCode?: RecurrenceGuardCode
  guardParams?: Record<string, string | number>
}

async function translateGuardMessage(result: GuardCarrier): Promise<string | undefined> {
  const key = guardMessageKey(result)
  if (!key) return undefined
  const t = await getTranslations('recurrences')
  return t(key, result.guardParams)
}

async function withGuardTranslated<
  R extends { ok: true } | ({ ok: false; formError?: string } & GuardCarrier),
>(result: R): Promise<R> {
  if (result.ok) return result
  const formError = await translateGuardMessage(result)
  return formError ? { ...result, formError } : result
}

// ── createRecurrenceFromMovement ──────────────────────────────────────────────
// Shell: auth + client + orchestrator + revalidate. Orchestration logic lives
// in `@grana/transactions-mutations` for cross-platform reuse.

export async function createRecurrenceFromMovement(
  input: unknown,
): Promise<ActionResult<CreateRecurrenceFromMovementInput> & { id?: string }> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await createRecurrenceFromMovementOrchestrator({
    supabase,
    userId,
    input,
  })
  if (result.ok) {
    // Eagerly materialize what the new rule already owes, so the "por revisar"
    // block appears without a manual refresh (the lazy on-mount trigger only runs
    // when the page remounts). Idempotent: the generator derives what is owed
    // from the calendar minus the occurrences that already exist.
    await generateDueRecurrenceInstances(supabase)
    revalidateAfterRecurrenceMutation()
  }
  return result
}

// ── checkDuplicateRecurrences ─────────────────────────────────────────────────
// Aviso PREVIO al alta: reglas activas que colisionan con la candidata por
// (cuenta, moneda, tipo, monto). Es informativo — la UI avisa y deja crear
// igual. La clave admite falsos positivos legítimos a propósito (ver
// `duplicates.ts` en @grana/recurrences), por eso nunca bloquea.

export async function checkDuplicateRecurrences(
  candidate: DuplicateCandidate,
): Promise<DuplicateMatch[]> {
  await getAuthenticatedUserId()
  const supabase = await createClient()
  return getDuplicateRulesFor(supabase, candidate)
}

// ── createRecurrence ──────────────────────────────────────────────────────────
// Shell: auth + client + household read + package mutation + revalidate. The
// rule-creation logic (validation, account checks, shared-split validation,
// eager first-instance generation) lives in @grana/recurrences.

export async function createRecurrence(
  input: unknown,
): Promise<ActionResult<CreateRecurrenceInput> & { id?: string }> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const household = await getHousehold(supabase)
  const result = await createRecurrenceImpl(supabase, userId, input, household)
  if (result.ok) revalidateAfterRecurrenceMutation()
  return withGuardTranslated(result)
}

// ── confirmRecurrenceInstance ─────────────────────────────────────────────────

export async function confirmRecurrenceInstance(
  instanceId: string,
  overrides: unknown,
): Promise<ActionResult<ConfirmRecurrenceInstanceInput> & { transactionId?: string }> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await confirmRecurrenceInstanceImpl(
    supabase,
    userId,
    instanceId,
    overrides,
  )
  if (!result.ok && result.mapErrorCode) {
    const tm = await getTranslations('recurrences.mapper_errors')
    return { ok: false, formError: tm(result.mapErrorCode) }
  }
  if (result.ok) {
    // Confirming creates a movement linked to the instance — invalidate both the
    // recurrence-related routes and the movement-affected routes.
    revalidateAfterRecurrenceMutation()
    revalidateAfterMovementMutation()
  }
  return withGuardTranslated(result)
}

// ── skipRecurrenceInstance ────────────────────────────────────────────────────

export async function skipRecurrenceInstance(
  instanceId: string,
): Promise<ActionResult<never>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await skipRecurrenceInstanceImpl(supabase, userId, instanceId)
  if (result.ok) revalidateAfterRecurrenceMutation()
  return withGuardTranslated(result)
}

// ── updateRecurrence ──────────────────────────────────────────────────────────

export async function updateRecurrence(
  id: string,
  input: unknown,
): Promise<ActionResult<UpdateRecurrenceInput>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await updateRecurrenceImpl(supabase, userId, id, input)
  if (result.ok) revalidateAfterRecurrenceMutation()
  return withGuardTranslated(result)
}

// ── pauseRecurrence / resumeRecurrence ────────────────────────────────────────

export async function pauseRecurrence(id: string): Promise<ActionResult<never>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await pauseRecurrenceImpl(supabase, userId, id)
  if (!result.ok && result.errorCode) {
    return { ok: false, formError: await translatePostgresError(result.errorCode, 'recurrence') }
  }
  if (result.ok) revalidateAfterRecurrenceMutation()
  return withGuardTranslated(result)
}

export async function resumeRecurrence(id: string): Promise<ActionResult<never>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await resumeRecurrenceImpl(supabase, userId, id)
  if (!result.ok && result.errorCode) {
    return { ok: false, formError: await translatePostgresError(result.errorCode, 'recurrence') }
  }
  if (result.ok) revalidateAfterRecurrenceMutation()
  return withGuardTranslated(result)
}

// ── deleteRecurrence (soft-delete) ────────────────────────────────────────────

export async function deleteRecurrence(id: string): Promise<ActionResult<never>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await deleteRecurrenceImpl(supabase, userId, id)
  if (result.ok) revalidateAfterRecurrenceMutation()
  return withGuardTranslated(result)
}

// ── acceptRecurrenceSuggestion ────────────────────────────────────────────────

export async function acceptRecurrenceSuggestion(
  input: unknown,
): Promise<ActionResult<AcceptRecurrenceSuggestionInput> & { id?: string }> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await acceptRecurrenceSuggestionImpl(supabase, userId, input)
  if (result.ok) {
    // Accepting a suggestion creates a rule from it (the rule itself is the
    // suggestion's confirmation), so invalidate both the recurrence routes and
    // the suggestion section of «Por revisar».
    revalidateAfterRecurrenceMutation()
    revalidateAfterSuggestionMutation()
  }
  return withGuardTranslated(result)
}

// ── dismissRecurrenceSuggestion ───────────────────────────────────────────────

export async function dismissRecurrenceSuggestion(
  input: unknown,
): Promise<ActionResult<DismissRecurrenceSuggestionInput>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await dismissRecurrenceSuggestionImpl(supabase, userId, input)
  if (!result.ok && result.errorCode) {
    return { ok: false, formError: await translatePostgresError(result.errorCode, 'recurrence') }
  }
  // Dismissing only updates the suggestion list; no rule or movement change.
  if (result.ok) revalidateAfterSuggestionMutation()
  return withGuardTranslated(result)
}

// ── generateDueRecurrenceInstancesAction ──────────────────────────────────────
// Lazy materialization of due recurrence instances, fired-and-forgotten from the
// shell on mount (web-data-access spec: writes never block the read path). The
// caller invalidates pending-recurrences + movements when `created > 0` so the
// new occurrences appear without a reload.
//
// It also returns `remaining` and `error`, which the shell needs and must not
// drop: `remaining > 0` is what offers continuing the reconstruction, and a
// non-null `error` is what keeps a failed run from being drawn as "nothing to
// review".

export async function generateDueRecurrenceInstancesAction(): Promise<GenerationResult> {
  return generateDueRecurrenceInstances(await createClient())
}

// ── Vincular, desvincular y registrar antes del vencimiento ───────────────────
//
// Shells finos: auth + cliente + la implementación compartida + revalidación. La
// traducción del rechazo vive acá porque el package no conoce el catálogo.

async function translateLinkError(
  code: LinkErrorCode | undefined,
  blockedBy: BlockingSettlements | undefined,
  errorCode: string | undefined,
): Promise<string | undefined> {
  // QUÉ mensaje corresponde lo decide el package (`linkErrorMessageKeys`), que
  // es donde nativo lee la misma tabla; acá sólo se traduce. Estaba escrita dos
  // veces, y la copia de nativo se quedó atrás sin que nada avisara.
  const keys = linkErrorMessageKeys({ linkErrorCode: code, blockedBy, errorCode })
  if (!keys) return undefined
  const t = await getTranslations('recurrences.link')
  return keys.map((key) => t(key)).join(' ')
}

export async function getRecurrenceLinkCandidates(
  recurrenceId: string,
  dueDate: string,
  widen = false,
): Promise<LinkCandidate[]> {
  await getAuthenticatedUserId()
  const supabase = await createClient()
  return getRecurrenceLinkCandidatesImpl(supabase, { recurrenceId, dueDate, widen })
}

export async function linkMovementToRecurrence(args: {
  recurrenceId: string
  dueDate: string
  transactionId: string
  confirmConversion?: boolean
}): Promise<ActionResult<never>> {
  await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await linkMovementToRecurrenceImpl(supabase, args)
  if (result.ok) {
    // Vincular no crea movimientos, pero cambia de qué está hecho el historial de
    // la regla y —cuando convierte— la deuda del hogar.
    revalidateAfterRecurrenceMutation()
    revalidateAfterMovementMutation()
    return { ok: true }
  }
  const formError =
    (await translateLinkError(result.linkErrorCode, undefined, result.errorCode)) ??
    (await translateGuardMessage(result))
  return { ok: false, formError: formError ?? result.formError }
}

export async function unlinkMovementFromRecurrence(
  instanceId: string,
): Promise<ActionResult<never>> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await unlinkMovementFromRecurrenceImpl(supabase, { instanceId, userId })
  if (result.ok) {
    revalidateAfterRecurrenceMutation()
    revalidateAfterMovementMutation()
    return { ok: true }
  }
  const formError =
    (await translateLinkError(result.linkErrorCode, result.blockedBy, result.errorCode)) ??
    (await translateGuardMessage(result))
  return { ok: false, formError: formError ?? result.formError }
}

export async function registerRecurrenceAhead(args: {
  recurrenceId: string
  dueDate: string
  date?: string
  amount?: number
  accountId?: string
}): Promise<ActionResult<never> & { transactionId?: string }> {
  const userId = await getAuthenticatedUserId()
  const supabase = await createClient()
  const result = await registerRecurrenceAheadImpl(supabase, userId, args)
  if (!result.ok && result.mapErrorCode) {
    const tm = await getTranslations('recurrences.mapper_errors')
    return { ok: false, formError: tm(result.mapErrorCode) }
  }
  if (result.ok) {
    revalidateAfterRecurrenceMutation()
    revalidateAfterMovementMutation()
    return { ok: true, transactionId: result.transactionId }
  }
  // El rechazo de la validación del vencimiento —no es una posición del
  // calendario, excede el tope, ya está resuelto— llega como código y se
  // traduce acá, igual que en vincular. Sin esto el formulario mostraba nada.
  const formError =
    (await translateLinkError(result.linkErrorCode, undefined, result.errorCode)) ??
    (await translateGuardMessage(result))
  return { ok: false, formError: formError ?? result.formError }
}
