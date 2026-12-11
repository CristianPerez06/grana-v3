import { activityParamsRecord, activityQuery, type ActivityParams } from '@grana/transactions'

// Entering native Actividad from another screen («Ver todo» in Hogar, «Cuánto
// gastaste», a slice of «¿En qué se fue?»).
//
// The Actividad tab stays mounted in the background, so its feed is keyed by
// what the address brings: a new key mounts a fresh state seeded from it. Keyed
// by the filters ALONE, arriving twice with the SAME filters (Hogar → Actividad,
// change something, Hogar → «Ver todo» again) reused the previous visit and kept
// what the person had changed, instead of opening on Hogar's filters again
// (spec `transactions`: «Actividad abre con los filtros que trae la dirección»).
//
// So every entry carries a VISIT mark, unique per navigation, and the key
// includes it. Going back to the list from a movement's detail is not an entry
// — it carries no new mark — so it keeps the list exactly as it was.

/** The visit mark's param. Not one of Actividad's filter keys; the parser ignores it. */
export const ACTIVITY_VISIT_PARAM = 'visit'

/** The route of an entry into Actividad with `params` as its filters. */
export function activityRoute(params: ActivityParams, visit: string = String(Date.now())) {
  return {
    pathname: '/activity' as const,
    params: { ...activityParamsRecord(params), [ACTIVITY_VISIT_PARAM]: visit },
  }
}

/** The key of the feed for an arrival: its filters plus the visit mark, if any. */
export function activityVisitKey(
  raw: Record<string, string | string[] | undefined>,
  arrival: ActivityParams,
): string {
  const visit = raw[ACTIVITY_VISIT_PARAM]
  const mark = Array.isArray(visit) ? visit[0] : visit
  return `${activityQuery(arrival)}#${mark ?? ''}`
}
