'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useQueries } from '@tanstack/react-query'
import { PageHeader } from '@/components/ui/page-header'
import { RegisterMovementButton } from '@/lib/transactions/components/register-movement-button'
import { ReviewPendingButton } from '@/lib/recurrences/components/review-pending-button'
import { createClient } from '@/lib/backend/client'
import { getAccounts } from '@/lib/accounts/queries'
import { getAllCategories } from '@/lib/categories/queries'
import { getHousehold } from '@grana/shared'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'

/**
 * Header for the /activity route. Renders synchronously from first paint
 * and gates the "Registrar movimiento" CTA on the data the drawer needs to
 * open: `accounts`, `categories`, `household`. While any of the three is
 * pending the button is disabled; once they all resolve the button enables.
 *
 * Its actions are the «Por revisar» button (only when there is something to
 * review or a read failed — it reserves no space, so its arrival moves nothing)
 * and, from `md` up, the CTA. Right-aligned, so «Registrar movimiento» keeps its place either way. The
 * recurrences hub is reached from the filters bar, not from here.
 *
 * The actual MovementDrawerProvider is mounted by `<MovementDrawerLoader>`
 * downstream — TanStack dedupes the queries between this component and the
 * loader by their shared queryKey, so the network cost is paid once.
 */
export function TransactionsHeader() {
  const t = useTranslations('transactions')
  const pathname = usePathname()

  const queries = useQueries({
    queries: [
      { queryKey: QUERY_KEYS.accountsList, queryFn: () => getAccounts(createClient()) },
      { queryKey: QUERY_KEYS.categoriesTree, queryFn: () => getAllCategories(createClient()) },
      { queryKey: QUERY_KEYS.householdDetail, queryFn: () => getHousehold(createClient()) },
    ],
  })

  // El layout monta este header en toda ruta bajo /activity/**;
  // solo lo renderizamos en el root para evitar el doble-header con las pages hijas.
  if (pathname !== '/activity') return null

  const drawerReady = queries.every((q) => q.data !== undefined)

  return (
    <PageHeader
      title={t('title')}
      actions={
        <div className="flex items-center gap-2">
          <ReviewPendingButton origin="transactions" />
          <RegisterMovementButton disabled={!drawerReady} />
        </div>
      }
    />
  )
}
