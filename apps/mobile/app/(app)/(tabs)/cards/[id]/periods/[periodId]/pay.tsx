import { Text, View } from 'react-native'
import { Info } from 'lucide-react-native'
import { formatDayMonth } from '@grana/cards'
import { formatUSD } from '@grana/i18n-messages'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { getCashAndBankAccounts } from '@grana/accounts'
import { suggestNextPeriodDates } from '@grana/money-logic'
import { getCreditCardDetail, getCardPeriodDetail } from '../../../../../../../lib/cards/queries'
import { getTodayAR } from '../../../../../../../lib/date'
import { db } from '../../../../../../../lib/backend'
import { useT } from '../../../../../../../lib/locale-context'
import { useShowCents } from '../../../../../../../lib/preferences-context'
import { colors } from '../../../../../../../lib/colors'
import { FormScreen } from '../../../../../../../components/layout/FormScreen'
import { PayCardPeriodSkeleton } from '../../../../../../../components/cards/PayCardPeriodSkeleton'
import {
  PayCardPeriodForm,
  type PaymentAccount,
} from '../../../../../../../components/cards/PayCardPeriodForm'
import { Card } from '../../../../../../../components/ui/Card'

/**
 * Pay-statement screen. Assembles the reads (card detail, period detail,
 * cash/bank accounts, next-period projection) and hands them to
 * <PayCardPeriodForm>, which owns the client-side defaults/validation and calls
 * the shared `payCardPeriod`. Only closed/overdue unpaid statements are payable.
 */
export default function PayStatementScreen() {
  const t = useT()
  const showCents = useShowCents()
  const router = useRouter()
  const { id, periodId } = useLocalSearchParams<{ id: string; periodId: string }>()

  const query = useQuery({
    queryKey: ['cards', 'pay', periodId] as const,
    queryFn: async () => {
      const [cardDetail, period, accounts] = await Promise.all([
        getCreditCardDetail(id),
        getCardPeriodDetail(periodId),
        getCashAndBankAccounts(db),
      ])
      return { cardDetail, period, accounts }
    },
  })

  const cardDetail = query.data?.cardDetail ?? null
  const period = query.data?.period ?? null
  const payable =
    !!period &&
    !period.has_payment &&
    (period.variant === 'cerrado_esperando_pago' || period.variant === 'vencido')

  const props = (() => {
    if (!query.data || !cardDetail || cardDetail.type !== 'credit' || !period || !payable) return null

    const today = getTodayAR()
    // The statement being paid announces the dates of the cycle now running —
    // P(n+1), the first period after the one being paid. Pre-fill its persisted
    // (usually estimated) dates; legacy cards without that row fall back to a
    // projection.
    const runningPeriod = cardDetail.periods.find((p) => p.start_date > period.start_date) ?? null
    const projection = suggestNextPeriodDates(cardDetail.periods, today)
    const runningEndDate = runningPeriod?.end_date ?? projection.suggestedEndDate
    const runningDueDate = runningPeriod?.due_date ?? projection.suggestedDueDate
    const runningIsEstimated = runningPeriod?.is_estimated ?? true

    // Cuentas de débito, por moneda: la deuda en dólares se puede cancelar CON dólares.
    // Espejo exacto del web — las dos listas se arman por separado y sus saldos nunca se
    // comparan entre monedas.
    const eligible = [...query.data.accounts.cash, ...query.data.accounts.bank].filter(
      (a) => a.is_active,
    )
    const withCurrency = (code: 'ARS' | 'USD') =>
      eligible.filter((a) => a.currencies.some((c) => c.currency_code === code && c.is_active))
    const toOption = (code: 'ARS' | 'USD') => (a: (typeof eligible)[number]): PaymentAccount => ({
      id: a.id,
      name: a.name,
      subtitle: a.institution && a.institution.name !== a.name ? a.institution.name : null,
      balance: a.balances[code],
      avatar: a.avatar,
    })

    const debitEligible = withCurrency('ARS')
    const paymentAccounts = debitEligible.map(toOption('ARS'))
    const usdEligible = withCurrency('USD')
    const usdAccounts = usdEligible.map(toOption('USD'))

    // Default to an account of the CARD's own bank; fall back to the first.
    const cardInstitutionId = cardDetail.institution?.id ?? null
    const defaultPaymentAccountId =
      (cardInstitutionId
        ? debitEligible.find((a) => a.institution?.id === cardInstitutionId)?.id
        : undefined) ??
      paymentAccounts[0]?.id ??
      ''
    // En dólares NO se cae a la primera: elegir entre varias cuentas equivalentes por el
    // usuario, para una operación que le mueve dólares, sería arbitrario. Se le pide.
    const usdSameInstitution = cardInstitutionId
      ? usdEligible.find((a) => a.institution?.id === cardInstitutionId)?.id
      : undefined
    const defaultUsdAccountId =
      usdSameInstitution ?? (usdAccounts.length === 1 ? usdAccounts[0].id : '')

    return {
      periodId,
      cardId: id,
      pendingAmountARS: period.pendingAmountARS,
      pendingAmountUSD: period.pendingAmountUSD,
      runningEndDate,
      runningDueDate,
      runningIsEstimated,
      paidPeriodEndDate: period.end_date,
      stampTaxRate: period.stampTaxRate,
      statementTaxRates: period.statementTaxRates,
      paymentAccounts,
      defaultPaymentAccountId,
      usdAccounts,
      defaultUsdAccountId,
    }
  })()

  return (
    <FormScreen
      title={t('cards.payment.title')}
      // Same statement context web shows next to the title.
      description={
        cardDetail && period
          ? t('cards.payment.header_context', {
              card: cardDetail.name,
              close: formatDayMonth(period.end_date),
              due: formatDayMonth(period.due_date),
            })
          : undefined
      }
      // `router.back()` returns to whichever screen opened this one (the card or
      // its statements), so the label names no destination — «Tarjetas» named one it
      // never went to (#301, finding 16).
      backLink={{ href: '/(app)/cards/[id]', label: t('common.back') }}
      onBackPress={() => router.back()}
    >
      {query.isPending ? (
        <PayCardPeriodSkeleton />
      ) : !props ? (
        <Card className="p-8">
          <Text className="text-center text-sm text-text-muted">
            {t('cards.period.pending_short')}
          </Text>
        </Card>
      ) : (
        <View className="flex-col gap-3">
          {/* La nota de dólares, como la web al ancho del celular: la pregunta del
              formulario va corta y no lleva el monto, así que lo dice esta línea. */}
          {props.pendingAmountUSD > 0 && (
            <View className="flex-row items-center gap-2 rounded-xl border border-slate/20 bg-slate-soft px-3.5 py-2">
              <Info size={14} color={colors.slate} />
              <Text numberOfLines={1} className="shrink text-xs font-semibold text-text">
                {t('cards.payment.usd_note_prefix')} {formatUSD(props.pendingAmountUSD, showCents)}.
              </Text>
            </View>
          )}
          <PayCardPeriodForm {...props} />
        </View>
      )}
    </FormScreen>
  )
}
