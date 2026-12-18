'use client'

import { useTranslations } from 'next-intl'
import { MovementList } from '@/lib/transactions/components/movement-list'
import type { LifecyclePeriod, PeriodKey } from '@grana/cards'
import { cardPeriodTransactionToMovement, installmentPosition } from '@grana/cards'
import { Card } from '@/components/ui/card'

type Props = {
  cardId: string
  period: LifecyclePeriod
  periodKey: PeriodKey
  todayISO: string
}

/**
 * "Movimientos del período" pane. Maps the statement's transactions to
 * FinancialMovements and renders them through the shared MovementList, with each
 * installment's position («2/6») injected per row. Empty → "Sin movimientos".
 */
export const PeriodMovementsPane = ({ cardId, period, periodKey, todayISO }: Props) => {
  const t = useTranslations('cards')

  const periodLabel = t(`detail.period_label_${periodKey}`)
  const movements = period.transactions.map(cardPeriodTransactionToMovement)
  const installments = new Map<string, { n: number; total: number }>()
  for (const tx of period.transactions) {
    const position = installmentPosition(tx)
    if (position) installments.set(tx.id, position)
  }

  const list = (
    <MovementList
      movements={movements}
      perspective={{ kind: 'account', accountId: cardId }}
      todayISO={todayISO}
      installments={installments}
      // Group by date (Hoy / Ayer / día) like the Movimientos module, so each
      // consumo shows its date. The statement's txs come date-desc, so headers
      // land in order.
      groupByDate
      emptyState={{
        variant: 'none',
        title: t('detail.movements_empty_title'),
        body: t('detail.movements_empty_body'),
      }}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      {/* The tab above already says "Movimientos": the title only has to say
          WHICH statement these are (it changes with the timeline), plus the count. */}
      <h2 className="text-lg font-bold">
        {t('detail.movements_title', { period: periodLabel, count: movements.length })}
      </h2>

      {movements.length === 0 ? (
        list
      ) : (
        <Card className="overflow-hidden">{list}</Card>
      )}
    </div>
  )
}
