import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import type { FinancialMovement } from '@grana/transactions'
import { cardPeriodTransactionToMovement, installmentPosition, pesifiedUsdOf } from '@grana/cards'
import { getCardPeriodDetail } from '../../../../../../../lib/cards/queries'
import { getTodayAR, formatDateISO } from '../../../../../../../lib/date'
import { useShowCents } from '../../../../../../../lib/preferences-context'
import { useT } from '../../../../../../../lib/locale-context'
import { PageHeader } from '../../../../../../../components/ui/PageHeader'
import { Card } from '../../../../../../../components/ui/Card'
import { MovementList } from '../../../../../../../components/movements/MovementList'
import { PeriodStatusPill } from '../../../../../../../components/cards/PeriodStatusPill'
import { PeriodDetailSkeleton } from '../../../../../../../components/cards/PeriodDetailSkeleton'
import { EditDatesSheet } from '../../../../../../../components/cards/EditDatesSheet'
import { TabBarSpacer } from '../../../../../../../components/layout/TabBar'

const fmt = (iso: string): string => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y.slice(2)}`
}

/**
 * Statement (period) detail — thin consumer of `getCardPeriodDetail`. Shows the
 * header (range, due, Editar fechas when unpaid), the amount summary, the period's
 * movements (grouped, navigable) and a Pay CTA for a closed/overdue unpaid
 * statement. Editing dates opens a native sheet over `updatePeriodDates`.
 */
export default function StatementDetailScreen() {
  const t = useT()
  const router = useRouter()
  const showCents = useShowCents()
  // `pagado=1` lo pone el formulario de pago al terminar: esta pantalla es el acuse
  // de la anterior, y tiene que DECIR que el pago se registró.
  const { id, periodId, pagado } = useLocalSearchParams<{
    id: string
    periodId: string
    pagado?: string
  }>()
  const [editOpen, setEditOpen] = useState(false)

  const query = useQuery({
    queryKey: ['cards', 'period', periodId] as const,
    queryFn: () => getCardPeriodDetail(periodId),
  })

  const period = query.data ?? null
  const todayISO = formatDateISO(getTodayAR())

  const canPay =
    !!period &&
    !period.has_payment &&
    (period.variant === 'cerrado_esperando_pago' || period.variant === 'vencido')
  const canEditDates = !!period && !period.has_payment

  const goPay = () =>
    router.push({
      pathname: '/(app)/cards/[id]/periods/[periodId]/pay',
      params: { id, periodId },
    })
  const goMovement = (movement: FinancialMovement) =>
    router.push({ pathname: '/(app)/activity/[txId]', params: { txId: movement.id } })

  const movements = period ? period.transactions.map(cardPeriodTransactionToMovement) : []
  const installments = new Map<string, { n: number; total: number }>()
  const paidIds = new Set<string>()
  if (period) {
    for (const tx of period.transactions) {
      if (tx.type !== 'reimbursement' && tx.status === 'paid') paidIds.add(tx.id)
      const position = installmentPosition(tx)
      if (position) installments.set(tx.id, position)
    }
  }

  const totalARS = period ? (period.has_payment ? period.paidAmountARS : period.pendingAmountARS) : 0
  const totalUSD = period ? (period.has_payment ? period.paidAmountUSD : period.pendingAmountUSD) : 0

  return (
    <View className="flex-1 bg-page">
      <PageHeader
        title={t('cards.period.detail_title')}
        // `router.back()` returns to whichever screen opened this one (the card or
        // its statements), so the label names no destination — «Tarjetas» named one it
        // never went to (#301, finding 16).
        backLink={{ href: '/(app)/cards/[id]', label: t('common.back') }}
        onBackPress={() => router.back()}
        actions={
          canEditDates ? (
            <Pressable onPress={() => setEditOpen(true)} hitSlop={8} accessibilityRole="button">
              <Text className="text-sm font-semibold text-white">
                {t('cards.actions.edit_dates')}
              </Text>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerClassName="gap-4 px-6 py-4">
        {query.isPending ? (
          <PeriodDetailSkeleton />
        ) : !period ? (
          <Card className="p-8">
            <Text className="text-center text-base font-bold text-text">
              {t('notFound.cards.title')}
            </Text>
          </Card>
        ) : (
          <>
            {/* Header: range + status + due */}
            {pagado === '1' && period.has_payment && (
              <View className="rounded-2xl border border-emerald/30 bg-emerald-soft px-4 py-2">
                <Text className="text-sm text-emerald-deep">{t('cards.period.just_paid')}</Text>
              </View>
            )}

            <View className="flex-col gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="text-base font-semibold text-text">
                  {fmt(period.start_date)} – {fmt(period.end_date)}
                </Text>
                <PeriodStatusPill variant={period.variant} />
                {period.is_estimated && (
                  <Text className="text-[11px] text-text-soft">
                    {t('cards.period.estimated_badge')}
                  </Text>
                )}
              </View>
              <Text className="text-sm text-text-muted">
                {t('cards.period.due_prefix')} {fmt(period.due_date)}
              </Text>
            </View>

            {/* Amount summary */}
            <Card className="flex-col gap-1 p-4">
              <Text className="text-3xl font-extrabold tracking-tight text-text">
                {formatARS(totalARS, showCents)}
              </Text>
              {totalUSD > 0 && (
                <Text className="text-sm text-text-muted">{formatUSD(totalUSD, showCents)}</Text>
              )}
              {/* Un renglón por DÉBITO real, como en web: la lista se parece a lo que
                  muestra el banco, y cada monto va en su moneda. */}
              {period.has_payment &&
                period.paymentDebits.map((d) => {
                  // Igual que en web: si el débito en pesos canceló también los dólares,
                  // la línea de abajo dice cuántos y a qué cotización.
                  const pesified = pesifiedUsdOf(d)
                  return (
                    <View key={d.transactionId} className="mt-1">
                      <Text className="text-xs text-emerald-deep">
                        {t('cards.period.paid_on_prefix')} {d.date ? fmt(d.date) : '—'}
                        {d.accountName ? ` · ${d.accountName}` : ''} ·{' '}
                        {d.currencyCode === 'USD'
                          ? formatUSD(d.amount, showCents)
                          : formatARS(d.amount, showCents)}
                      </Text>
                      {pesified && (
                        <Text className="text-xs text-text-muted">
                          {t('cards.period.paid_includes_usd', {
                            usd: formatUSD(pesified.usd, true),
                            rate: formatARS(pesified.rate, !Number.isInteger(pesified.rate)),
                            ars: formatARS(pesified.ars, true),
                          })}
                        </Text>
                      )}
                    </View>
                  )
                })}
            </Card>

            {canPay && (
              <Pressable
                onPress={goPay}
                accessibilityRole="button"
                className={`w-full items-center justify-center rounded-xl py-3 ${
                  period.variant === 'vencido' ? 'bg-terracotta' : 'bg-emerald'
                }`}
              >
                <Text className="text-base font-semibold text-white">
                  {t('cards.actions.pay_statement')}
                </Text>
              </Pressable>
            )}

            {/* Movements */}
            <View className="flex-col gap-3">
              <Text className="text-sm font-bold uppercase tracking-wide text-text-muted">
                {t('cards.labels.movements_with_count', { count: movements.length })}
              </Text>
              {movements.length === 0 ? (
                <Text className="py-6 text-center text-sm text-text-muted">
                  {t('cards.period.empty_movements_period')}
                </Text>
              ) : (
                <Card className="overflow-hidden">
                  <MovementList
                    movements={movements}
                    perspective={{ kind: 'account', accountId: id }}
                    todayISO={todayISO}
                    installments={installments}
                    paidIds={paidIds}
                    groupByDate
                    onPressMovement={goMovement}
                  />
                </Card>
              )}
            </View>
          </>
        )}
        <TabBarSpacer />
      </ScrollView>

      {period && canEditDates && (
        <EditDatesSheet
          visible={editOpen}
          onClose={() => setEditOpen(false)}
          periodId={period.id}
          currentEndDate={period.end_date}
          currentDueDate={period.due_date}
          nextPeriodStart={period.nextPeriodStart}
          nextPeriodIsPaid={period.nextPeriodIsPaid}
        />
      )}
    </View>
  )
}
