'use client'

import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { useMovementDrawer } from '@/lib/transactions/movement-drawer-context'
import { AccountDetailHeader } from './account-detail-header'
import { PendingReimbursementsAccountContainer } from './pending-reimbursements-account-container'
import { MovementFiltersAccountContainer } from './movement-filters-account-container'
import { MovementListAccountContainer } from './movement-list-account-container'
import { CurrencyLensPills } from './currency-lens-pills'
import { useAccountCurrencyLens } from './use-account-currency-lens'
import { Card } from '@/components/ui/card'

type Props = {
  accountId: string
}

/**
 * Visual ordering of the /accounts/[id] shell — peer-card layout:
 *   1. Navy hero card (identity + balances + edit)
 *   2. Pending reimbursements card (conditional)
 *   3. Movimientos card (section header + filters + list)
 */
export function AccountDetailContent({ accountId }: Props) {
  const t = useTranslations('accounts')
  const drawer = useMovementDrawer()
  const currencyLens = useAccountCurrencyLens(accountId)

  return (
    <>
      <AccountDetailHeader accountId={accountId} />

      <PendingReimbursementsAccountContainer accountId={accountId} />

      <Card asChild className="overflow-hidden rounded-3xl">
        <section>
          {/* One toolbar row: «Movimientos» + ARS | USD on the left, search /
              recurrences / filters + «Agregar» on the right. No month navigator:
              the account reads as one continuous list, like a bank statement;
              a specific stretch is found with «Desde / Hasta» in the filters. On a
              phone the lens drops under the title (not enough width for both). */}
          <div className="flex flex-col gap-3 px-5 py-4">
            <MovementFiltersAccountContainer
              accountId={accountId}
              leading={
                <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-2 md:gap-x-3">
                  <h2 className="text-[15px] font-extrabold leading-tight">
                    {t('headers.movements')}
                  </h2>
                  {currencyLens.show && currencyLens.lens && (
                    <CurrencyLensPills value={currencyLens.lens} onChange={currencyLens.setLens} />
                  )}
                </div>
              }
              trailing={
                // Desktop only. On a phone, adding is the tab bar's «+», which
                // opens the form with no account chosen, as on every screen.
                <Button
                  size="sm"
                  className="w-auto shrink-0 max-md:hidden"
                  disabled={!drawer}
                  onClick={() => drawer?.openCreate({ accountId })}
                >
                  <Plus size={16} strokeWidth={2} aria-hidden />
                  {t('actions.add_transaction')}
                </Button>
              }
            />
            <MovementListAccountContainer accountId={accountId} />
          </div>
        </section>
      </Card>
    </>
  )
}
