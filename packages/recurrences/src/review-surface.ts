import type { PendingRecurrenceInstance, RecurrenceInstance } from './types'

/**
 * The decisions the "vencimientos por revisar" surfaces make, in one place.
 *
 * Web and native answer the same questions — is anything already due, what will
 * resolving this row write, what is the materialization saying — and they used
 * to answer them separately. That is how the two drifted: the native block never
 * showed what a row would create, and its collapse rule was written twice.
 *
 * Everything here reads `due_date`, the occurrence's identity. NOT
 * `scheduled_date`: on a resolved row that column holds a legacy date of
 * uncertain meaning, and reading it as the vencimiento is what let a cuota due in
 * August be sorted and displayed by the day it was paid in September.
 */

export type ReviewUrgency =
  | { kind: 'overdue'; days: number }
  | { kind: 'due_today' }
  | { kind: 'due_in'; days: number }

/** How late — or how early — an occurrence is, relative to the accounting date. */
export function reviewUrgency(dueDate: string, today: string): ReviewUrgency {
  const days = daysBetween(today, dueDate)
  if (days < 0) return { kind: 'overdue', days: -days }
  if (days === 0) return { kind: 'due_today' }
  return { kind: 'due_in', days }
}

function daysBetween(fromISO: string, toISO: string): number {
  const [ay, am, ad] = fromISO.split('-').map(Number)
  const [by, bm, bd] = toISO.split('-').map(Number)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000)
}

export type ResolutionPreview = {
  /** i18n key under `recurrences.pending.will_create`. */
  kind: 'expense' | 'income' | 'transfer'
  /** The date the movement will carry: the vencimiento, unless the user edits it. */
  date: string
  account: string | null
  destination: string | null
}

/**
 * WHAT resolving this row will write, so the surface can say it instead of
 * asking the user to infer it. Same answer on both platforms, by construction.
 */
export function resolutionPreview(
  instance: Pick<
    PendingRecurrenceInstance,
    'due_date' | 'account' | 'destination_account' | 'recurrence'
  >,
): ResolutionPreview {
  const type = instance.recurrence.movement_type
  return {
    kind: type === 'income' || type === 'transfer' ? type : 'expense',
    date: instance.due_date,
    account: instance.account?.name ?? null,
    destination: instance.destination_account?.name ?? null,
  }
}

export type MaterializationOutcome =
  | { kind: 'failed' }
  | { kind: 'remaining'; count: number }
  | { kind: 'quiet' }

/**
 * What the materialization notice has to say. `quiet` means render nothing —
 * everything else must be visible, because a swallowed failure leaves a screen
 * identical to a user with nothing to review, which is the opposite claim.
 */
export function materializationOutcome(state: {
  remaining: number
  error: string | null
}): MaterializationOutcome {
  if (state.error != null) return { kind: 'failed' }
  if (state.remaining > 0) return { kind: 'remaining', count: state.remaining }
  return { kind: 'quiet' }
}

export type ReviewFeedState =
  | { kind: 'loading' }
  | { kind: 'unreadable' }
  /** Render the rows. `refreshFailed` adds the "no pudimos actualizar" notice above them. */
  | { kind: 'list'; refreshFailed: boolean }
  | { kind: 'empty' }

/**
 * What the feed of unresolved occurrences is in.
 *
 * `unreadable` exists because it used to be folded into `empty`: a failed read
 * became `data ?? []` and the block disappeared, which tells the user they have
 * nothing to review when the truth is that nobody knows. It is the same defect
 * as a swallowed materialization error, one layer up.
 *
 * A FAILED REFETCH IS NOT A FAILED READ. When rows are already cached, a
 * transient failure keeps them on screen with the notice above: making
 * vencimientos the user was looking at vanish because a background refresh timed
 * out is a worse answer than showing them slightly stale and saying so. Only a
 * failure with nothing to fall back on is `unreadable`.
 *
 * An EMPTY cached list plus a failure is `unreadable` too, deliberately: "no
 * tenés nada por revisar" is a claim, and a failed read cannot support it.
 */
export function reviewFeedState(query: {
  isPending: boolean
  error: unknown
  data: unknown[] | undefined
}): ReviewFeedState {
  const cached = query.data != null && query.data.length > 0
  if (query.error != null) {
    return cached ? { kind: 'list', refreshFailed: true } : { kind: 'unreadable' }
  }
  if (query.isPending || query.data == null) return { kind: 'loading' }
  return query.data.length === 0 ? { kind: 'empty' } : { kind: 'list', refreshFailed: false }
}

export type ReviewAlertTone = 'due' | 'upcoming'

/**
 * The tone of the one-line "N vencimientos por revisar" alert.
 *
 * `due` when at least one unresolved occurrence has already arrived — today or
 * before — and `upcoming` when every one of them is still in the future (the
 * occurrence unlinking leaves behind, typically). What has not arrived is not a
 * backlog, so it does not get the gold.
 *
 * It asks the same question `reviewUrgency` asks of each row, so the alert and
 * the rows it leads to cannot disagree about whether anything is overdue.
 */
export function reviewAlertTone(
  instances: Pick<PendingRecurrenceInstance, 'due_date'>[],
  today: string,
): ReviewAlertTone {
  return instances.some((instance) => reviewUrgency(instance.due_date, today).kind !== 'due_in')
    ? 'due'
    : 'upcoming'
}

/** The surfaces that show the review alert, as carried in the screen's `from`. */
export const REVIEW_ORIGINS = ['dashboard', 'transactions', 'hub'] as const

export type ReviewOrigin = (typeof REVIEW_ORIGINS)[number]

/** The review screen's route, on both platforms. */
export const REVIEW_SCREEN_PATH = '/transactions/recurring/review'

/** Where the alert on `origin` sends the user: the review screen, remembering where they were. */
export function reviewScreenHref(origin: ReviewOrigin): string {
  return `${REVIEW_SCREEN_PATH}?from=${origin}`
}

const ORIGIN_PATHS: Record<ReviewOrigin, string> = {
  dashboard: '/dashboard',
  transactions: '/transactions',
  hub: '/transactions/recurring',
}

/**
 * Where «Volver» leads from the review screen. The surface the user tapped the
 * alert on; the hub when they got there any other way — a typed URL, a missing
 * or unknown `from` — because the screen hangs off the hub.
 *
 * A parameter and not the history: on native the dashboard's alert pushes into
 * the Movimientos stack, so `back()` would land on Movimientos, not where the
 * user was. Same pattern as the rule detail's `from`.
 */
export function reviewBackHref(from: string | null | undefined): string {
  return (REVIEW_ORIGINS as readonly string[]).includes(from ?? '')
    ? ORIGIN_PATHS[from as ReviewOrigin]
    : ORIGIN_PATHS.hub
}

// ── Qué se puede hacer para deshacer una resolución ──────────────────────────

/**
 * Las dos formas de resolver un vencimiento dejan estados que se ven iguales en
 * pantalla y se deshacen distinto, y esa diferencia se decide en UN solo lugar
 * para las dos plataformas.
 *
 *   `created`  la recurrencia creó el movimiento → «Deshacer» lo BORRA y el
 *              vencimiento vuelve a revisión (#104). Es la misma operación que
 *              eliminar el movimiento desde su detalle: la base reabre la
 *              ocurrencia en cualquier borrado (0075).
 *   `linked`   el usuario señaló un movimiento suyo → «Desvincular» suelta el
 *              vínculo y lo deja como estaba, sin borrarlo.
 *
 * Una superficie que ofreciera «Deshacer» sobre una resolución `linked` borraría
 * un gasto real que el usuario cargó por su cuenta; una que ofreciera
 * «Desvincular» sobre una `created` dejaría suelto un movimiento que nadie cargó.
 */
export function canUnlink(
  instance: Pick<RecurrenceInstance, 'status' | 'resolution_kind'>,
): boolean {
  return instance.status === 'confirmed' && instance.resolution_kind === 'linked'
}

/** «Deshacer»: sólo sobre lo que la recurrencia creó. Ver `canUnlink`. */
export function canUndo(
  instance: Pick<RecurrenceInstance, 'status' | 'resolution_kind'>,
): boolean {
  return instance.status === 'confirmed' && instance.resolution_kind === 'created'
}

/**
 * Cómo nombrar el vínculo de un movimiento con su regla. Un movimiento que
 * existía ANTES no fue originado por la recurrencia: el usuario lo cargó por su
 * cuenta, y llamarlo «originado» hace que dos filas idénticas en pantalla se
 * comporten distinto sin explicación.
 */
export function recurrenceLinkLabelKey(
  resolutionKind: string | null,
): 'linked' | 'originated' {
  return resolutionKind === 'linked' ? 'linked' : 'originated'
}

// ── Cómo se nombra resolver por anticipado, según lo que la regla mueve ───────

/** Los tres tipos de regla que pueden resolverse por anticipado. */
export const RESOLVE_AHEAD_MOVEMENT_TYPES = ['expense', 'income', 'transfer'] as const

export type ResolveAheadMovementType = (typeof RESOLVE_AHEAD_MOVEMENT_TYPES)[number]

/**
 * «YA LO PAGUÉ» ES UNA FRASE DE GASTO, y la acción se ofrece en los tres tipos.
 *
 * Sobre una regla de sueldo decía «Ya lo pagué» y, al confirmar, «Pago
 * registrado» — como si el usuario le hubiera pagado a su sueldo. Lo mismo con
 * una transferencia, que no se paga: se hace. Nada de esto rompía, así que
 * sobrevivió al QA entero y lo encontró el usuario en producción.
 *
 * La elección vive acá y no en cada pantalla por la razón de siempre: son TRES
 * lugares que la hacen —la fila de web, la del hub nativo y el título de la hoja
 * nativa— y tres copias de una tabla de tres entradas divergen.
 *
 * El tipo desconocido cae en `expense` a propósito: es el caso que la app tuvo
 * siempre, y un rótulo levemente impreciso es mejor que una clave cruda en
 * pantalla. Si aparece un cuarto tipo de movimiento, el test de catálogo lo
 * nombra antes de que nadie lo lea mal.
 */
export function resolveAheadMessageKeys(movementType: string): {
  /** El botón: «Ya lo pagué» / «Ya lo cobré» / «Ya la hice». */
  action: string
  /** El acuse, después de confirmar. */
  recorded: string
} {
  const kind = (RESOLVE_AHEAD_MOVEMENT_TYPES as readonly string[]).includes(movementType)
    ? movementType
    : 'expense'
  return { action: `already_paid.${kind}`, recorded: `recorded_success.${kind}` }
}

/**
 * Todas las claves que `resolveAheadMessageKeys` puede devolver, para que un
 * test pueda exigir que el catálogo las tenga en los dos idiomas. Mismo motivo
 * que `LINK_ERROR_MESSAGE_KEYS`: la clave se arma con una plantilla, así que el
 * escáner de claves literales no la ve y una que falte llega a pantalla.
 */
export const RESOLVE_AHEAD_MESSAGE_KEYS: readonly string[] =
  RESOLVE_AHEAD_MOVEMENT_TYPES.flatMap((kind) => [
    `already_paid.${kind}`,
    `recorded_success.${kind}`,
  ])
