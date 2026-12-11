import { parseActivityParams } from '@grana/transactions'
import { TransactionsShell } from './_components/transactions-shell'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Auth-gated entry point for Actividad (`/activity`). The auth check is
 * already enforced by `apps/web/app/(app)/layout.tsx`. The header + drawer
 * loader live in `activity/layout.tsx` so the chrome paints synchronously and
 * persists during transitions (Variant C of the `route-loading-and-errors` spec).
 *
 * The address can carry filters (`/activity?month=…&shared=1`): they are parsed
 * here, by form, and handed to the shell as the SEED of its filter state. They
 * are read once — nothing writes back to the address after that (spec
 * `transactions`: «Actividad abre con los filtros que trae la dirección»).
 */
export default async function ActivityPage({ searchParams }: Props) {
  const params = parseActivityParams(await searchParams)
  return <TransactionsShell arrival={params} />
}
