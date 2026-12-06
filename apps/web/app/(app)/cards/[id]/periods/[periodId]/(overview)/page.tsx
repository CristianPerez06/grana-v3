import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, Undo2 } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { createClient } from '@/lib/supabase/server'
import { getCreditCardDetail, getCardPeriodDetail } from '@/lib/cards/queries'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { pesifiedUsdOf } from '@grana/cards'
import { getShowCents } from '@/lib/preferences'
import { getTodayAR, formatDateISO } from '@/lib/date'
import { translateCategoryLabel, translateSubcategoryLabel } from '@/lib/categories/display'
import { EditDatesSheet } from '../_components/edit-dates-sheet'
import { RevertPaymentAction } from '../_components/revert-payment-action'

const formatDate = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

type Props = {
  params: Promise<{ id: string; periodId: string }>
  // `?pagado=1` lo pone el formulario de pago al terminar y `?deshecho=1` la
  // reversión: esta pantalla es el acuse de la operación anterior, y tiene que DECIR
  // qué pasó, no solo mostrar un estado consistente.
  searchParams: Promise<{ pagado?: string; deshecho?: string; sello?: string }>
}

const PeriodDetailPage = async ({ params, searchParams }: Props) => {
  const { id, periodId } = await params
  const { pagado, deshecho, sello } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [cardDetail, period, showCents] = await Promise.all([
    getCreditCardDetail(supabase, id),
    getCardPeriodDetail(supabase, periodId),
    getShowCents(),
  ])

  if (!cardDetail || cardDetail.type !== 'credit') notFound()
  if (!period) notFound()

  const hasUSD = cardDetail.currencies.some((c) => c.currency_code === 'USD' && c.is_active)
  const totalAmount = period.has_payment ? period.paidAmountARS : period.pendingAmountARS

  const [t, tTx, tRoot] = await Promise.all([
    getTranslations('cards'),
    getTranslations('transactions'),
    getTranslations(),
  ])

  const canEditDates = !period.has_payment

  // Agrupado por fecha (Hoy / Ayer / día) igual que el listado canónico de
  // movimientos (MovementList). period.transactions ya viene ordenado desc por date.
  const todayISO = formatDateISO(getTodayAR())
  const yesterdayISO = (() => {
    const [y, m, d] = todayISO.split('-').map(Number)
    const dt = new Date(y, m - 1, d - 1)
    const mm = String(dt.getMonth() + 1).padStart(2, '0')
    const dd = String(dt.getDate()).padStart(2, '0')
    return `${dt.getFullYear()}-${mm}-${dd}`
  })()
  const formatGroupDate = (dateStr: string): string => {
    if (dateStr === todayISO) return tTx('list.today')
    if (dateStr === yesterdayISO) return tTx('list.yesterday')
    const [y, m, d] = dateStr.split('-').map(Number)
    // «Viernes, 13 de noviembre»: only the first letter up. A CSS `capitalize`
    // used to turn the «de» into «De».
    return new Date(y, m - 1, d).toLocaleDateString('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).replace(/^./, (c) => c.toUpperCase())
  }
  const txGroups = (() => {
    const groups = new Map<string, typeof period.transactions>()
    for (const tx of period.transactions) {
      const existing = groups.get(tx.date) ?? []
      existing.push(tx)
      groups.set(tx.date, existing)
    }
    return Array.from(groups.entries())
  })()

  const justPaid = pagado === '1' && period.has_payment
  // El resumen ya no tiene pago: la reversión terminó. La condición es la inversa de
  // la del acuse de pago, así que los dos avisos nunca pueden convivir.
  const justReverted = deshecho === '1' && !period.has_payment

  return (
    <>
      {justPaid && (
        <div className="flex items-start gap-2.5 rounded-[13px] border border-emerald/30 bg-emerald-soft px-4 py-2 text-sm text-emerald-deep">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{t('period.just_paid')}</span>
        </div>
      )}

      {justReverted && (
        <div className="flex flex-col gap-1.5 rounded-[13px] border border-border bg-card px-4 py-3 text-sm text-text-muted">
          <div className="flex items-start gap-2.5">
            <Undo2 className="mt-0.5 size-4 shrink-0 text-slate" aria-hidden />
            <span>{t('period.just_reverted')}</span>
          </div>
          {/* El sello ambiguo es lo único que la reversión NO pudo terminar: quedó un
              movimiento en pie y hay que decirlo acá, que es donde se lo ve. */}
          {sello === 'ambiguo' && (
            <p className="pl-[26px] text-[13px]">{t('revert.stamp_tax_ambiguous')}</p>
          )}
        </div>
      )}

      {/* Date range + edit-dates action — dynamic chrome sub-header. The
          layout chrome is sync (back-link + generic title); this is the
          per-period detail that depends on data. */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-base font-semibold">
            {`${formatDate(period.start_date)} – ${formatDate(period.end_date)}`}
          </p>
          <p className="text-sm text-muted-foreground">
            {`${t('period.due_prefix')} ${formatDate(period.due_date)}`}
          </p>
        </div>
        {canEditDates && (
          <EditDatesSheet
            periodId={period.id}
            currentEndDate={period.end_date}
            currentDueDate={period.due_date}
            nextPeriodStart={period.nextPeriodStart}
            nextPeriodIsPaid={period.nextPeriodIsPaid}
          />
        )}
      </div>

      {/* Amount summary — paid periods show what WAS paid, per currency. */}
      {/* Desde `sm`, «Deshacer pago» va a la derecha de los montos: una fila menos. En
          el celular no entra al lado del total y queda debajo. */}
      <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-3xl font-bold">{formatARS(totalAmount, showCents)}</p>
          {hasUSD && (
            <p className="text-sm text-muted-foreground">
              {formatUSD(
                period.has_payment ? period.paidAmountUSD : period.pendingAmountUSD,
                showCents,
              )}
            </p>
          )}
          {/* Un renglón por DÉBITO real: la lista se parece a lo que muestra el banco.
              Un pago en pesos que cancela pesos y dólares pesificados es un solo débito;
              pagar cada moneda por su cuenta son dos. */}
          {period.has_payment &&
            period.paymentDebits.map((d) => {
              // A pesos debit that also cancelled the dollars is bigger than the pesos
              // total above: the line under it says how many dollars, at what rate.
              const pesified = pesifiedUsdOf(d)
              return (
                <div key={d.transactionId} className="mt-1 text-xs">
                  <p className="text-green-700">
                    {t('period.paid_on_prefix')} {d.date ? formatDate(d.date) : '—'}
                    {d.accountName ? ` · ${d.accountName}` : ''} ·{' '}
                    {d.currencyCode === 'USD'
                      ? formatUSD(d.amount, showCents)
                      : formatARS(d.amount, showCents)}
                  </p>
                  {pesified && (
                    <p className="text-muted-foreground">
                      {t('period.paid_includes_usd', {
                        usd: formatUSD(pesified.usd, true),
                        rate: formatARS(pesified.rate, !Number.isInteger(pesified.rate)),
                        ars: formatARS(pesified.ars, true),
                      })}
                    </p>
                  )}
                </div>
              )
            })}
        </div>
        {period.has_payment && (
          <div className="shrink-0">
            <RevertPaymentAction
              periodId={period.id}
              debits={period.paymentDebits.map((d) => ({
                amount: d.amount,
                currencyCode: d.currencyCode,
                accountName: d.accountName,
              }))}
              // Los movimientos que vuelven a pendiente son los `paid` del resumen; si
              // el pago registró impuestos, esos se eliminan y se enuncian aparte.
              movementCount={
                period.transactions.filter((tx) => tx.status === 'paid').length -
                period.paymentChargeCount
              }
              chargeKinds={period.paymentChargeKinds}
              showCents={showCents}
            />
          </div>
        )}
      </div>

      {/* Pay CTA */}
      {!period.has_payment && (period.variant === 'cerrado_esperando_pago' || period.variant === 'vencido') && (
        <Link
          href={`/cards/${id}/periods/${periodId}/pay`}
          className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-3 text-sm font-semibold transition-colors ${
            period.variant === 'vencido'
              ? 'bg-red-600 text-white hover:bg-red-700'
              : 'bg-primary text-primary-foreground hover:bg-primary/90'
          }`}
        >
          {t('actions.pay_statement')}
        </Link>
      )}

      {/* Transactions */}
      <section>
        <h2 className="mb-3 text-sm font-medium text-muted-foreground uppercase tracking-wide">
          {t('labels.movements_with_count', { count: period.transactions.length })}
        </h2>

        {period.transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            {t('period.empty_movements_period')}
          </p>
        ) : (
          <div className="flex flex-col rounded-lg border border-border">
            {txGroups.map(([groupDate, groupTxs], groupIndex) => (
              <section
                key={groupDate}
                // Same spacing for every day: the header's own padding is the only gap.
                className={groupIndex === 0 ? '' : 'border-t border-border'}
              >
                <p className="px-4 pb-2 pt-3 text-[12px] font-extrabold text-muted-foreground">
                  {formatGroupDate(groupDate)}
                </p>
                <div className="flex flex-col divide-y divide-border">
                  {groupTxs.map((tx) => {
                    const isReimbursement = tx.type === 'reimbursement'
                    const categoryLabel = tx.category
                      ? translateCategoryLabel(
                          tx.category.name,
                          tx.category.canonical_name,
                          tx.category.user_id === null,
                          tRoot,
                        )
                      : null
                    const subcategoryLabel = tx.subcategory
                      ? translateSubcategoryLabel(
                          tx.subcategory.name,
                          tx.subcategory.canonical_name,
                          tx.subcategory.user_id === null,
                          tRoot,
                        )
                      : null
                    const taxonomy = subcategoryLabel
                      ? `${categoryLabel} · ${subcategoryLabel}`
                      : categoryLabel
                    const label =
                      tx.description ?? taxonomy ?? (isReimbursement ? tTx('reimbursement.label') : '—')
                    // Si el título ya es la taxonomía (sin descripción), no la repetimos abajo.
                    const subtitle = tx.description ? taxonomy : null
                    return (
                      <Link
                        key={tx.id}
                        href={`/transactions/${tx.id}?from=card:${id}`}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {label}
                            {tx.installments_total && tx.installments_total > 1 && (
                              <span className="ml-1.5 text-xs text-muted-foreground">
                                {tx.installment_n}/{tx.installments_total}
                              </span>
                            )}
                          </p>
                          {subtitle && (
                            <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          {/* Pagado es un tilde al lado del monto, no una línea más: «Pagado»
                              al pasar el mouse y para lectores de pantalla. Pendiente no lleva
                              marca: es el estado de todo resumen impago, y la cabecera ya lo dice. */}
                          <p
                            className={`flex items-center justify-end gap-1 text-sm font-medium ${isReimbursement ? 'text-green-600' : ''}`}
                          >
                            {isReimbursement ? '−' : ''}
                            {tx.currency_code === 'ARS'
                              ? formatARS(Number(tx.amount), showCents)
                              : formatUSD(Number(tx.amount), showCents)}
                            {!isReimbursement && tx.status === 'paid' && (
                              <span title={t('period.paid')} role="img" aria-label={t('period.paid')}>
                                <CheckCircle2 className="size-3.5 text-emerald-deep" aria-hidden />
                              </span>
                            )}
                          </p>
                          {tx.currency_code !== 'ARS' && tx.fx_rate_to_ars && (
                            <p className="text-xs text-muted-foreground">TC {tx.fx_rate_to_ars}</p>
                          )}
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

export default PeriodDetailPage
