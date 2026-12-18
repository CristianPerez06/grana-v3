import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { createClient } from '@/lib/backend/server'
import { getCreditCardDetail, getCardPeriodDetail } from '@/lib/cards/queries'
import { getAccounts } from '@/lib/accounts/queries'
import { suggestNextPeriodDates } from '@/lib/cards/utils'
import { getTodayAR } from '@/lib/date'
import { cardAccent, cardMonogram, formatDayMonth } from '@grana/cards'
import { PayCardPeriodForm } from './_components/pay-card-period-form'
import { USDSubordinatedNote } from './_components/usd-subordinated-note'

type Props = {
  params: Promise<{ id: string; periodId: string }>
  /** `from=card`: opened from the card detail, so «back» returns there. */
  searchParams: Promise<{ from?: string }>
}

const PayPeriodPage = async ({ params, searchParams }: Props) => {
  const { id, periodId } = await params
  const { from } = await searchParams

  const supabase = await createClient()
  const userId = await supabase.getUserId()
  if (!userId) redirect('/login')

  const [cardDetail, period, accountGroups] = await Promise.all([
    getCreditCardDetail(supabase, id),
    getCardPeriodDetail(supabase, periodId),
    getAccounts(supabase),
  ])

  if (!cardDetail || cardDetail.type !== 'credit') notFound()
  if (!period) notFound()

  // Only allow paying closed/overdue periods
  if (period.variant !== 'cerrado_esperando_pago' && period.variant !== 'vencido') {
    redirect(`/cards/${id}/periods/${periodId}`)
  }

  const today = getTodayAR()

  // The statement being paid announces the dates of the cycle now running —
  // P(n+1), the first period after the one being paid. The form pre-fills its
  // persisted (usually estimated) dates so the user confirms them against the
  // statement in hand. Legacy cards without that row fall back to a projection.
  const runningPeriod =
    cardDetail.periods.find((p) => p.start_date > period.start_date) ?? null
  const projection = suggestNextPeriodDates(cardDetail.periods, today)
  const runningEndDate = runningPeriod?.end_date ?? projection.suggestedEndDate
  const runningDueDate = runningPeriod?.due_date ?? projection.suggestedDueDate
  const runningIsEstimated = runningPeriod?.is_estimated ?? true

  // Cuentas de débito, por moneda. La deuda en dólares se puede cancelar CON dólares,
  // así que las dos listas se arman por separado: una cuenta puede estar en una y no en
  // la otra, y sus saldos nunca se comparan entre monedas.
  const eligible = [...accountGroups.cash, ...accountGroups.bank].filter((a) => a.is_active)
  const withCurrency = (code: 'ARS' | 'USD') =>
    eligible.filter((a) => a.currencies.some((c) => c.currency_code === code && c.is_active))

  const toOption = (code: 'ARS' | 'USD') => (a: (typeof eligible)[number]) => ({
    id: a.id,
    name: a.name,
    // Secondary line: the issuing institution when it differs from the name
    // (matches the accounts listing's name / institution split).
    subtitle: a.institution && a.institution.name !== a.name ? a.institution.name : null,
    balance: a.balances[code],
    avatar: a.avatar,
  })

  const debitEligible = withCurrency('ARS')
  const paymentAccounts = debitEligible.map(toOption('ARS'))
  const usdEligible = withCurrency('USD')
  const usdAccounts = usdEligible.map(toOption('USD'))

  // Default the debit account to one of the CARD's own bank (same institution),
  // so paying a Galicia card defaults to the Galicia account instead of the
  // first account in the list. Falls back to the first eligible account.
  const cardInstitutionId = cardDetail.institution?.id ?? null
  const defaultPaymentAccountId =
    (cardInstitutionId
      ? debitEligible.find((a) => a.institution?.id === cardInstitutionId)?.id
      : undefined) ??
    paymentAccounts[0]?.id ??
    ''
  // Default de la cuenta en dólares, con una regla distinta a la de pesos a propósito.
  //
  // En pesos, "pagá la Galicia desde tu cuenta Galicia" es una señal fuerte y por eso
  // se cae a la primera de la lista cuando no hay match. En dólares esa caída sería
  // ARBITRARIA: elegir por el usuario entre varias cuentas equivalentes, para una
  // operación que le va a mover dólares. Así que cuando hay más de una candidata y
  // ninguna es del banco de la tarjeta, NO se elige: se le pide que elija.
  const usdSameInstitution = cardInstitutionId
    ? usdEligible.find((a) => a.institution?.id === cardInstitutionId)?.id
    : undefined
  const defaultUsdAccountId =
    usdSameInstitution ?? (usdAccounts.length === 1 ? usdAccounts[0].id : '')

  const t = await getTranslations('cards')
  const accent = cardAccent(cardDetail, cardDetail.institution)
  const monogram = cardMonogram(cardDetail.name)

  return (
    // Gap propio, más corto que el del layout: la pantalla tiene que entrar sin scroll.
    <div className="flex flex-col gap-3">
      {/* Rich header: card identity (mark) + statement context, per the handoff. */}
      <header className="flex flex-col gap-3">
        {/* «Back» returns to where the payment was opened: the card detail (named by
            the card) or the statement. Native gets this from `router.back()`. It is
            the «ficha con encabezado propio» form of spec `page-header`, the same
            line as the card detail's (#301, finding 33). */}
        <Link
          href={from === 'card' ? `/cards/${id}` : `/cards/${id}/periods/${periodId}`}
          className="w-fit text-[13px] font-extrabold text-text-muted transition-colors hover:text-foreground"
        >
          {`← ${from === 'card' ? cardDetail.name : t('payment.back_label')}`}
        </Link>
        <div className="flex items-center gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-[12px] text-base font-extrabold text-white"
            style={{ backgroundColor: accent }}
            aria-hidden
          >
            {monogram}
          </span>
          {/* The statement context sits next to the title from `sm` up; on a phone
              it wraps below, where it fits. */}
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-2xl font-semibold tracking-tight">{t('payment.title')}</h1>
            <p className="text-sm text-muted-foreground">
              {t('payment.header_context', {
                card: cardDetail.name,
                close: formatDayMonth(period.end_date),
                due: formatDayMonth(period.due_date),
              })}
            </p>
          </div>
        </div>
      </header>

      {period.pendingAmountUSD > 0 && (
        // From `sm` up the amount goes into the form's first question instead, so
        // the screen fits without scrolling; on a phone that question is too short to
        // carry it and the note stays.
        <USDSubordinatedNote usdAmount={period.pendingAmountUSD} className="sm:hidden" />
      )}

      <PayCardPeriodForm
        periodId={periodId}
        cardId={id}
        pendingAmountARS={period.pendingAmountARS}
        pendingAmountUSD={period.pendingAmountUSD}
        runningEndDate={runningEndDate}
        runningDueDate={runningDueDate}
        runningIsEstimated={runningIsEstimated}
        paidPeriodEndDate={period.end_date}
        stampTaxRate={period.stampTaxRate}
        statementTaxRates={period.statementTaxRates}
        paymentAccounts={paymentAccounts}
        defaultPaymentAccountId={defaultPaymentAccountId}
        usdAccounts={usdAccounts}
        defaultUsdAccountId={defaultUsdAccountId}
      />
    </div>
  )
}

export default PayPeriodPage
