'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Calendar, Check, Undo2 } from 'lucide-react'
import { getTodayAR } from '@/lib/date'
import { payCardPeriod } from '@/app/_actions/credit-cards'
import {
  addDaysToISO,
  computeStatementPaymentDraft,
  stampTaxChipAmounts,
  suggestStampTaxAmount,
  suggestStatementTaxes,
  USD_STATEMENT_TAX_KINDS,
  type StatementTaxRates,
  type UsdStatementTaxKind,
} from '@grana/money-logic'
import { formatDayMonth } from '@grana/cards'
import { parseMoneyInput } from '@grana/validation'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { useShowCents } from '@/lib/preferences-context'
import { MoneyAmountInput } from '@/components/ui/money-amount-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Card } from '@/components/ui/card'
import { Popover } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/form-primitives'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { checkNegativeBalance } from '@/lib/transactions/negative-balance-warning'
import { NegativeBalanceNotice } from '@/lib/transactions/components/negative-balance-notice'
import { DebitAccountSelect, type DebitAccount } from './debit-account-select'

const todayStr = () => {
  const d = getTodayAR()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const formatShortDate = (iso: string) => iso.split('-').reverse().join('/')

// Small inline money box (handoff `.money.xs`): sits at the right of its label,
// so a row reads «label ……… $ amount» on one line, also on the phone.
const SmallMoneyField = ({
  invalid = false,
  children,
}: {
  invalid?: boolean
  children: React.ReactNode
}) => (
  <div
    className={`flex w-[108px] shrink-0 items-center gap-1.5 rounded-[10px] border-[1.5px] bg-card px-2.5 py-0.5 transition-colors focus-within:ring-[3px] sm:w-[170px] sm:px-3 sm:py-1.5 ${
      invalid
        ? 'border-error focus-within:border-error focus-within:ring-error/10'
        : 'border-border focus-within:border-emerald focus-within:ring-emerald/15'
    }`}
  >
    <span className="shrink-0 text-[13px] font-semibold text-text-soft sm:text-sm">$</span>
    {children}
  </div>
)

// The box (`SmallMoneyField`) draws the focus ring; the input's own ring and fixed
// height are switched off so a focused field is not taller than the rest.
const smallInputCls =
  'h-auto w-full min-w-0 border-none focus-visible:ring-0 focus-visible:ring-offset-0 bg-transparent p-0 text-right text-sm font-semibold tabular-nums sm:text-base text-text outline-none placeholder:font-normal placeholder:text-text-soft'

const BreakdownRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex min-h-8 items-center justify-between gap-3 border-border text-text-muted sm:min-h-10 [&+&]:border-t">
    <span>{label}</span>
    <span className="font-semibold text-text">{value}</span>
  </div>
)

const formatLongDate = (iso: string) => iso.split('-').reverse().join('/')

const yesterdayStr = () => addDaysToISO(todayStr(), -1)

type PaymentAccount = DebitAccount

type Props = {
  periodId: string
  cardId: string
  pendingAmountARS: number
  /** Pending USD debt of the period; > 0 requires the payment-day fx rate. */
  pendingAmountUSD: number
  /** Persisted dates of the running cycle (P(n+1)) — the ones the statement
   * being paid announces. Pre-filled for confirmation, not projection. */
  runningEndDate: string
  runningDueDate: string
  runningIsEstimated: boolean
  /** Close of the period being paid — the running cycle must close after it. */
  paidPeriodEndDate: string
  /** Alícuota de sellos recordada de la tarjeta; null = primera vez (se pregunta). */
  stampTaxRate: number | null
  /** Tasas aprendidas de los impuestos sobre dólares; null en cada una = no la conoce. */
  statementTaxRates: StatementTaxRates
  paymentAccounts: PaymentAccount[]
  /** Preselected debit account — the card's own bank when available. */
  defaultPaymentAccountId: string
  /** Cuentas con USD activo: la deuda en dólares se puede cancelar CON dólares. */
  usdAccounts: PaymentAccount[]
  defaultUsdAccountId: string
}

const FieldLabel = ({ children }: { children: React.ReactNode }) => (
  // Phone keeps the compact 14px the screen needs to fit; from `sm` the labels go
  // to the 16px body size the card detail uses, so both screens read as one app.
  <Label className="sm:text-base">{children}</Label>
)

const Hint = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs text-text-muted sm:text-sm">{children}</p>
)

const FieldError = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs text-error sm:text-sm">{children}</p>
)

export const PayCardPeriodForm = ({
  periodId,
  cardId,
  pendingAmountARS,
  pendingAmountUSD,
  runningEndDate,
  runningDueDate,
  runningIsEstimated,
  paidPeriodEndDate,
  stampTaxRate,
  statementTaxRates,
  paymentAccounts,
  defaultPaymentAccountId,
  usdAccounts,
  defaultUsdAccountId,
}: Props) => {
  const router = useRouter()
  const t = useTranslations('cards')
  const tCommon = useTranslations('common')
  const tTx = useTranslations('transactions')
  const [baseInfoOpen, setBaseInfoOpen] = useState(false)
  const showCents = useShowCents()
  const fmtARS = (n: number) => formatARS(n, showCents)
  const [isPending, startTransition] = useTransition()
  const [formError, setFormError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const hasUsdDebt = pendingAmountUSD > 0

  // Lo que se ve y se manda sale de `computeStatementPaymentDraft` (@grana/money-logic),
  // el mismo cálculo que usa la app: base del sello, impuestos, débito único en pesos.
  const [fxRate, setFxRate] = useState('')
  // La deuda en dólares se cancela CON dólares por defecto cuando hay una cuenta en
  // dólares: es lo que hace el banco y lo que el usuario pidió. Pesificarla sigue
  // disponible, pero deja de ser la única opción.
  const [payUsdInUsd, setPayUsdInUsd] = useState(hasUsdDebt && usdAccounts.length > 0)
  // Vacío a propósito cuando hay varias candidatas y ninguna es del banco de la
  // tarjeta: la validación lo pide, en vez de mover dólares desde una cuenta que el
  // usuario no eligió.
  const [usdAccountId, setUsdAccountId] = useState(defaultUsdAccountId)
  const [paymentAccountId, setPaymentAccountId] = useState(
    defaultPaymentAccountId || paymentAccounts[0]?.id || '',
  )
  const [paymentDate, setPaymentDate] = useState(todayStr())
  const [nextEndDate, setNextEndDate] = useState(runningEndDate)
  const [nextDueDate, setNextDueDate] = useState(runningDueDate)

  // Impuestos sobre dólares: la base primero. Un monto que el usuario no tocó sigue a
  // la sugerencia (tasa aprendida × base); uno que tocó queda como lo escribió.
  const [usdTaxBase, setUsdTaxBase] = useState('')
  const [usdTaxEdits, setUsdTaxEdits] = useState<Partial<Record<UsdStatementTaxKind, string>>>({})
  // Sello sobre pesos: null = sigue la sugerencia; string = lo que eligió o escribió.
  const [stampEdit, setStampEdit] = useState<string | null>(null)
  // Once the rate is learned the amount comes prefilled, so the suggestions stay out
  // of the way until the field is touched. The first time they show: there is a choice.
  const [stampSuggestionsOpen, setStampSuggestionsOpen] = useState(stampTaxRate == null)

  /** ¿La porción en dólares se pesifica? Solo entonces hay cotización e impuestos. */
  const pesifyUsd = hasUsdDebt && !payUsdInUsd
  const parsedFx = fxRate ? parseMoneyInput(fxRate, { decimalPlaces: 6 }) : null
  const parsedBase = usdTaxBase ? parseMoneyInput(usdTaxBase) : null
  const suggestedUsdTaxes = suggestStatementTaxes({ base: parsedBase, rates: statementTaxRates })
  const usdTaxesKnown = USD_STATEMENT_TAX_KINDS.some((k) => statementTaxRates[k] != null)
  const usdTaxText = (kind: UsdStatementTaxKind) =>
    usdTaxEdits[kind] ?? (suggestedUsdTaxes[kind] != null ? String(suggestedUsdTaxes[kind]) : '')
  const usdTaxAmounts = Object.fromEntries(
    USD_STATEMENT_TAX_KINDS.map((k) => [k, parseMoneyInput(usdTaxText(k)) ?? null]),
  ) as Record<UsdStatementTaxKind, number | null>

  // La base del sello depende de las percepciones, y la sugerencia del sello de la base.
  const stampBase = computeStatementPaymentDraft({
    pendingARS: pendingAmountARS,
    pendingUSD: pendingAmountUSD,
    pesifyUsd,
    fxRate: parsedFx,
    stampARS: 0,
    usdTaxes: usdTaxAmounts,
  }).stampBase
  const suggestedStamp = stampTaxRate != null ? suggestStampTaxAmount(stampBase, stampTaxRate) : 0
  const stampText = stampEdit ?? (suggestedStamp > 0 ? String(suggestedStamp) : '')
  const parsedStamp = parseMoneyInput(stampText) ?? 0
  const stampSuggestions = stampTaxChipAmounts(stampBase, stampTaxRate)

  const draft = computeStatementPaymentDraft({
    pendingARS: pendingAmountARS,
    pendingUSD: pendingAmountUSD,
    pesifyUsd,
    fxRate: parsedFx,
    stampARS: parsedStamp,
    usdTaxes: usdTaxAmounts,
  })
  const { usdConvertedARS, arsToSettle, arsDebit } = draft

  // Soft, non-blocking warning: paying from this account would leave its ARS
  // available balance negative. Statement payments are always in ARS.
  const selectedAccount = paymentAccounts.find((a) => a.id === paymentAccountId)
  const negativeWarning =
    selectedAccount && arsDebit !== null && arsDebit > 0
      ? checkNegativeBalance(selectedAccount.balance, arsDebit)
      : null
  // El mismo aviso, para la cuenta en dólares. Los saldos NUNCA se comparan entre
  // monedas: cada débito se chequea contra el suyo.
  const selectedUsdAccount = usdAccounts.find((a) => a.id === usdAccountId)
  /**
   * Los débitos reales de la operación, uno por moneda y sin sumarse nunca. Pagando los
   * dólares con dólares son dos —o uno solo en dólares, si el resumen no debe pesos ni
   * hubo sello—. Pesificando hay un único débito en pesos, que muestra el campo de abajo.
   */
  const debitRows =
    payUsdInUsd && pendingAmountUSD > 0
      ? [
          ...(arsToSettle > 0
            ? [
                {
                  key: 'ars',
                  account: selectedAccount?.name ?? null,
                  value: arsDebit !== null ? fmtARS(arsDebit) : '—',
                },
              ]
            : []),
          {
            key: 'usd',
            account: selectedUsdAccount?.name ?? null,
            value: formatUSD(pendingAmountUSD, showCents),
          },
        ]
      : null
  const usdNegativeWarning =
    payUsdInUsd && selectedUsdAccount && pendingAmountUSD > 0
      ? checkNegativeBalance(selectedUsdAccount.balance, pendingAmountUSD)
      : null

  const validate = () => {
    const errs: Record<string, string> = {}
    // La cotización se exige SOLO al pesificar: pagar dólares con dólares no convierte
    // nada, y pedirla sería inventar un dato.
    if (pesifyUsd && (parsedFx === null || parsedFx <= 0)) {
      errs.fxRate = t('errors.fx_required')
    }
    // La base se pide solo si hay algún impuesto sobre dólares: con ella se aprenden
    // las tasas para el próximo resumen.
    if (pesifyUsd && draft.usdTaxesTotal > 0 && (parsedBase === null || parsedBase <= 0)) {
      errs.usdTaxBase = t('errors.usd_tax_base_required')
    }
    if (payUsdInUsd && !usdAccountId) errs.usdAccountId = t('errors.account_required')
    if (arsToSettle > 0 && !paymentAccountId) errs.paymentAccountId = t('errors.account_required')
    if (!paymentDate) errs.paymentDate = tCommon('required_short')
    if (!nextEndDate) errs.nextEndDate = tCommon('required_short')
    if (!nextDueDate) errs.nextDueDate = tCommon('required_short')
    // The running cycle starts right after the paid statement closes, so its
    // confirmed close must fall after that anchor.
    if (nextEndDate && nextEndDate <= paidPeriodEndDate) {
      errs.nextEndDate = t('errors.next_end_before_known', {
        date: formatShortDate(paidPeriodEndDate),
      })
    }
    if (nextEndDate && nextDueDate && nextDueDate <= nextEndDate) {
      errs.nextDueDate = t('errors.due_after_close')
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setFormError(null)
    startTransition(async () => {
      // Un pago = UN débito real de una cuenta, con lo que ese débito cancela. Los
      // montos NO viajan: los deriva la base de las imputaciones declaradas.
      //
      //   · dólares con dólares  → DOS débitos: uno en pesos y uno en dólares.
      //   · dólares pesificados  → UN débito en pesos con dos imputaciones, que es
      //                            exactamente lo que hace la app hoy.
      const payments = [
        ...(arsToSettle > 0
          ? [
              {
                payment_account_id: paymentAccountId,
                payment_date: paymentDate,
                allocations: [
                  { settles_currency: 'ARS' as const, settles_amount: arsToSettle },
                  ...(pesifyUsd && parsedFx !== null && parsedFx > 0
                    ? [
                        {
                          settles_currency: 'USD' as const,
                          settles_amount: pendingAmountUSD,
                          fx_rate_to_ars: parsedFx,
                        },
                      ]
                    : []),
                ],
              },
            ]
          : []),
        ...(payUsdInUsd && pendingAmountUSD > 0
          ? [
              {
                payment_account_id: usdAccountId,
                payment_date: paymentDate,
                allocations: [
                  { settles_currency: 'USD' as const, settles_amount: pendingAmountUSD },
                ],
              },
            ]
          : []),
      ]

      const result = await payCardPeriod({
        period_id: periodId,
        payments,
        next_end_date: nextEndDate,
        next_due_date: nextDueDate,
        charges: draft.charges,
        usd_tax_base: pesifyUsd && draft.usdTaxesTotal > 0 ? parsedBase : null,
      })

      if (!result.ok) {
        setFormError(result.formError ?? t('errors.payment_failed'))
        return
      }

      // El acuse ES la pantalla siguiente (regla del repo): la del resumen recién
      // pagado, que dice qué se debitó de cada cuenta y ofrece deshacerlo. Aterrizar en
      // la tarjeta mostraba el ciclo EN CURSO, vacío y en cero, sin decir qué pasó.
      router.push(`/cards/${cardId}/periods/${periodId}?pagado=1`)
    })
  }

  const chipCls = (active: boolean, ghost = false) =>
    `shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums transition-colors sm:px-3 sm:py-1 sm:text-sm ${
      active
        ? 'border-emerald bg-emerald-soft text-emerald-deep'
        : `border-border bg-card hover:bg-page ${ghost ? 'text-text-soft' : 'text-text-muted'}`
    }`

  const usdTaxLabel = (kind: UsdStatementTaxKind) =>
    kind === 'perception_income_tax' ? (
      <span>
        {t('payment.tax_perception_income_tax')}{' '}
        {/* Al ancho del celular la nota no entra en la línea: se oculta, como en el bosquejo. */}
        <span className="hidden text-[11.5px] text-text-soft sm:inline">
          · {t('payment.tax_perception_income_tax_note')}
        </span>
      </span>
    ) : (
      <span>{t(`payment.tax_${kind}`)}</span>
    )

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
      {/* Una sola columna, en el orden en que se responde (spec `cards`). */}
      <Card>
        <div className="flex flex-col gap-3 p-4 sm:gap-4 sm:p-7">
          {/* 1 · Cómo se pagan los dólares: lo primero, porque de la respuesta depende
              qué sigue. Pregunta y selector chico (a la medida del texto del título) en la
              misma línea; en el celular, con la pregunta corta para que entre. En un
              teléfono angosto ni así entra: el selector baja, nunca se sale del borde. */}
          {hasUsdDebt && (
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <FieldLabel>
                  <span className="whitespace-nowrap sm:hidden">{t('payment.usd_mode_label_short')}</span>
                  {/* Desde `sm` la pregunta lleva el monto: reemplaza a la nota de arriba. */}
                  <span className="hidden sm:inline">
                    {t('payment.usd_mode_label_amount', {
                      amount: formatUSD(pendingAmountUSD, showCents),
                    })}
                  </span>
                </FieldLabel>
                {/* The selector follows the label's size: compact on the phone, regular
                    from `sm`. Only one of the two is ever displayed. */}
                {(['sm', 'md'] as const).map((size) => (
                  <Segmented
                    key={size}
                    ariaLabel={t('payment.usd_mode_label')}
                    value={payUsdInUsd ? 'usd' : 'ars'}
                    onValueChange={(v) => setPayUsdInUsd(v === 'usd')}
                    options={[
                      { value: 'usd', label: t('payment.usd_mode_in_usd'), disabled: usdAccounts.length === 0 },
                      { value: 'ars', label: t('payment.usd_mode_in_ars') },
                    ]}
                    size={size}
                    className={`w-auto shrink-0 [&>button]:whitespace-nowrap ${size === 'sm' ? 'sm:hidden' : 'hidden sm:flex'}`}
                  />
                ))}
              </div>
              {usdAccounts.length === 0 && <Hint>{t('payment.usd_no_account')}</Hint>}
            </div>
          )}

          {/* 2 · Solo pesificando: cotización del día e impuestos sobre dólares. */}
          {pesifyUsd && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <FieldLabel>
                  {t('payment.fx_label')}{' '}
                  <span className="hidden text-xs font-normal text-text-muted sm:inline">
                    {t('payment.fx_unit')}
                  </span>
                </FieldLabel>
                <SmallMoneyField invalid={Boolean(errors.fxRate)}>
                  <MoneyAmountInput
                    id="pay-fx"
                    required
                    groupThousands={false}
                    value={fxRate}
                    onChange={setFxRate}
                    placeholder={t('payment.fx_placeholder')}
                    aria-label={t('payment.fx_label')}
                    className={smallInputCls}
                  />
                </SmallMoneyField>
              </div>
              {errors.fxRate && <FieldError>{errors.fxRate}</FieldError>}
              {usdConvertedARS !== null && (
                <p className="text-xs text-text-muted tabular-nums sm:text-sm">
                  {t('payment.fx_calc', {
                    usd: formatUSD(pendingAmountUSD, true),
                    rate: fxRate,
                  })}{' '}
                  <span className="font-semibold text-text">{fmtARS(usdConvertedARS)}</span>
                </p>
              )}
            </div>
          )}

          {pesifyUsd && (
            <div className="flex flex-col gap-1.5">
              <FieldLabel>{t('payment.usd_taxes_title')}</FieldLabel>
              <Hint>
                {usdTaxesKnown
                  ? t('payment.usd_taxes_known_hint')
                  : t('payment.usd_taxes_first_time_hint')}
              </Hint>
              <div className="rounded-[12px] border border-border bg-page px-3.5 text-[13px] text-text-muted sm:px-4 sm:text-sm">
                <div className="flex min-h-[38px] items-center justify-between gap-3 py-1 sm:min-h-11">
                  <span className="flex items-center gap-1.5">
                    <b className="font-semibold text-text">{t('payment.usd_tax_base_label')}</b>
                    <Popover
                      open={baseInfoOpen}
                      onOpenChange={setBaseInfoOpen}
                      trigger={
                        <button
                          type="button"
                          aria-label={t('payment.usd_tax_base_info')}
                          className="relative inline-flex size-4 items-center justify-center rounded-full border border-text-soft text-[10px] font-extrabold text-text-muted after:absolute after:-inset-3.5 after:content-['']"
                        >
                          i
                        </button>
                      }
                    >
                      {/* El ejemplo se ve como el renglón del resumen: el número a copiar
                          es el que está entre paréntesis. */}
                      <div className="flex flex-col gap-2 p-3 text-xs">
                        <p className="text-text">{t('payment.usd_tax_base_info')}</p>
                        <p className="rounded-md bg-page px-2 py-1.5 font-mono text-[11px] leading-relaxed text-text">
                          {t('payment.usd_tax_base_example_vat', { base: '10932,09' })}
                          <br />
                          {t('payment.usd_tax_base_example_income', { base: '10932,09' })}
                        </p>
                      </div>
                    </Popover>
                  </span>
                  <SmallMoneyField invalid={Boolean(errors.usdTaxBase)}>
                    <MoneyAmountInput
                      value={usdTaxBase}
                      onChange={setUsdTaxBase}
                      aria-label={t('payment.usd_tax_base_label')}
                      className={smallInputCls}
                    />
                  </SmallMoneyField>
                </div>
                {USD_STATEMENT_TAX_KINDS.map((kind) => (
                  <div
                    key={kind}
                    className="flex min-h-[38px] items-center justify-between gap-3 border-t border-border py-1 sm:min-h-11"
                  >
                    {usdTaxLabel(kind)}
                    <SmallMoneyField>
                      <MoneyAmountInput
                        value={usdTaxText(kind)}
                        onChange={(v) => setUsdTaxEdits((prev) => ({ ...prev, [kind]: v }))}
                        aria-label={t(`payment.tax_${kind}`)}
                        className={smallInputCls}
                      />
                    </SmallMoneyField>
                  </div>
                ))}
              </div>
              {errors.usdTaxBase && <FieldError>{errors.usdTaxBase}</FieldError>}
            </div>
          )}

          {/* 3 · Impuesto de sellos sobre pesos: etiqueta y monto en un renglón —como
              «Monto a pagar»—. Las sugerencias van debajo, alineadas al monto, solo cuando
              hay algo que elegir: la primera vez, o al tocar el campo para cambiarlo. La
              primera vez, además, el aviso de que se pregunta solo esa vez. */}
          <div className="flex flex-col gap-1.5 sm:gap-2">
            <div className="flex items-center justify-between gap-3">
              <FieldLabel>
                {t('payment.stamp_tax_label')}{' '}
                <span className="text-xs font-normal text-text-muted sm:text-sm">
                  {t('payment.stamp_tax_currency')}
                </span>
              </FieldLabel>
              <div onFocus={() => setStampSuggestionsOpen(true)}>
                <SmallMoneyField>
                  <MoneyAmountInput
                    value={stampText}
                    onChange={setStampEdit}
                    aria-label={t('payment.stamp_tax_label')}
                    placeholder={stampTaxRate == null ? t('payment.stamp_tax_other_placeholder') : undefined}
                    className={smallInputCls}
                  />
                </SmallMoneyField>
              </div>
            </div>
            {stampSuggestionsOpen && stampSuggestions.length > 0 && (
              <div className="flex flex-wrap justify-end gap-1.5">
                {stampSuggestions.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setStampEdit(String(amt))}
                    aria-pressed={parsedStamp === amt}
                    className={chipCls(parsedStamp === amt)}
                  >
                    {fmtARS(amt)}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setStampEdit('0')}
                  aria-pressed={parsedStamp === 0 && stampText !== ''}
                  className={chipCls(parsedStamp === 0 && stampText !== '', true)}
                >
                  {t('payment.stamp_tax_none')}
                </button>
              </div>
            )}
            {stampTaxRate == null && <Hint>{t('payment.stamp_tax_first_time_hint')}</Hint>}
          </div>

          <div className="h-px bg-border" />

          {/* 4 · Desde dónde se paga: un solo título, «Pagás desde», y a su derecha la
              cuenta en pesos y, pagando dólares con dólares, la de dólares. No hace falta
              nombrar la moneda en el título: cada caja la dice en su saldo. En el celular
              el título va arriba y las cuentas una debajo de la otra. */}
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-4">
            {/* From `sm` the label sits beside the boxes: centred on their first line. */}
            <div className="shrink-0 sm:flex sm:min-h-[52px] sm:items-center">
              <FieldLabel>{t('payment.pay_from_label')}</FieldLabel>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div
                className={`grid grid-cols-[minmax(0,1fr)] gap-2 sm:gap-3 ${arsToSettle > 0 && payUsdInUsd ? 'sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}`}
              >
                {arsToSettle > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <DebitAccountSelect
                      compact
                      accounts={paymentAccounts}
                      value={paymentAccountId}
                      onChange={setPaymentAccountId}
                      label={t('payment.ars_account_label')}
                      placeholder={t('errors.account_required')}
                      invalid={Boolean(errors.paymentAccountId)}
                    />
                    {errors.paymentAccountId && <FieldError>{errors.paymentAccountId}</FieldError>}
                  </div>
                )}

                {payUsdInUsd && (
                  <div className="flex flex-col gap-1.5">
                    <DebitAccountSelect
                      compact
                      accounts={usdAccounts}
                      currency="USD"
                      value={usdAccountId}
                      onChange={setUsdAccountId}
                      label={t('payment.usd_account_label')}
                      placeholder={t('errors.account_required')}
                      invalid={Boolean(errors.usdAccountId)}
                    />
                    {errors.usdAccountId && <FieldError>{errors.usdAccountId}</FieldError>}
                  </div>
                )}
              </div>
              {/* The negative-balance notices go under both boxes, full width: under one
                  half-width box they got cut. The amount says which currency it is. */}
              {negativeWarning?.negative && (
                <NegativeBalanceNotice compact projected={negativeWarning.projected} currency="ARS" />
              )}
              {usdNegativeWarning?.negative && (
                <NegativeBalanceNotice compact projected={usdNegativeWarning.projected} currency="USD" />
              )}
            </div>
          </div>

          {/* 5 · Monto a pagar: DERIVADO de lo que se cancela, nunca un campo libre.
              Con dólares pagados con dólares van los dos débitos, sin sumarse. */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-3">
              <FieldLabel>{t('labels.amount_to_pay')}</FieldLabel>
              {debitRows !== null ? (
                <div className="flex flex-col items-end">
                  {debitRows.map((d) => (
                    <p
                      key={d.key}
                      className="text-sm font-semibold leading-snug tabular-nums text-text sm:text-lg sm:font-bold"
                    >
                      <span className="mr-1.5 text-xs font-normal text-text-muted sm:text-sm">
                        {d.account
                          ? t('payment.debit_from_short', { account: d.account })
                          : t('payment.debit_account_pending')}
                      </span>
                      {d.value}
                    </p>
                  ))}
                </div>
              ) : (
                // Sin cotización no hay total: se dice qué falta, no una raya muda.
                <output
                  className={`leading-none tabular-nums ${
                    arsDebit !== null ? 'text-base font-bold text-text sm:text-xl' : 'text-sm text-text-soft sm:text-base'
                  }`}
                >
                  {arsDebit !== null ? fmtARS(arsDebit) : t('payment.fx_missing')}
                </output>
              )}
            </div>

            {pesifyUsd && (
              <div className="rounded-[12px] border border-border bg-page px-3.5 text-xs tabular-nums sm:px-4 sm:text-sm">
                <BreakdownRow label={t('payment.breakdown_ars_consumos')} value={fmtARS(pendingAmountARS)} />
                <BreakdownRow
                  label={`${formatUSD(pendingAmountUSD, true)}${parsedFx !== null && parsedFx > 0 ? ` × ${fxRate}` : ''}`}
                  value={usdConvertedARS !== null ? fmtARS(usdConvertedARS) : t('payment.fx_missing')}
                />
                {draft.usdTaxesTotal > 0 && (
                  <BreakdownRow label={t('payment.breakdown_usd_taxes')} value={fmtARS(draft.usdTaxesTotal)} />
                )}
                {parsedStamp > 0 && (
                  <BreakdownRow label={t('payment.stamp_tax_label')} value={fmtARS(parsedStamp)} />
                )}
              </div>
            )}
          </div>

          {/* 6 · Fecha del pago, con Hoy / Ayer como en el alta de movimientos. */}
          <div className="flex flex-col gap-1.5">
            {/* On a narrow phone the date controls drop below the label, never past the edge. */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <FieldLabel>
                <span className="whitespace-nowrap">{t('labels.payment_date')}</span>
              </FieldLabel>
              <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
                <DatePicker
                  value={paymentDate}
                  onChange={setPaymentDate}
                  align="end"
                  trigger={
                    <button
                      type="button"
                      aria-label={t('labels.payment_date')}
                      className="flex items-center gap-1 text-sm font-medium tabular-nums text-text sm:gap-2 sm:text-base"
                    >
                      <span className="flex size-6 items-center justify-center rounded-md bg-page text-text-muted sm:size-7">
                        <Calendar className="size-4" aria-hidden />
                      </span>
                      {formatLongDate(paymentDate)}
                    </button>
                  }
                />
                {(
                  [
                    { label: tTx('form.date_today'), value: todayStr() },
                    { label: tTx('form.date_yesterday'), value: yesterdayStr() },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setPaymentDate(o.value)}
                    aria-pressed={paymentDate === o.value}
                    className={`rounded-md px-1.5 py-1 text-xs font-semibold transition-colors sm:px-3 sm:py-1.5 sm:text-sm ${
                      paymentDate === o.value
                        ? 'bg-navy text-white'
                        : 'border border-border text-text-muted'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            {errors.paymentDate && <FieldError>{errors.paymentDate}</FieldError>}
          </div>

          {/* Ciclo en curso: el resumen que se paga anuncia sus fechas. Habla del
              próximo resumen, no de este pago, así que va al final de la misma tarjeta,
              separado por una línea y con su propio título. */}
          <div className="h-px bg-border" />
          {/* El pedido de confirmar va en la línea del título, a la derecha. En el
              celular no entra: baja a su propia línea. */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <SectionLabel className="mb-0! sm:text-xs">{t('payment.section_next_period')}</SectionLabel>
            {runningIsEstimated && (
              <span className="rounded-full bg-slate-soft px-2 py-0.5 text-[11px] font-semibold text-slate sm:text-xs">
                {t('payment.estimated_badge')}
              </span>
            )}
            <p className="basis-full text-xs text-text-muted sm:ml-auto sm:basis-auto sm:text-sm">
              {t('payment.next_period_confirm', { date: formatDayMonth(paidPeriodEndDate) })}
            </p>
          </div>

          {/* Cada fecha en una fila: etiqueta a la izquierda y, en la misma línea, el
              ícono que abre el calendario con la fecha —igual que «Fecha del pago»—.
              Lado a lado desde `sm`; en el celular, una debajo de la otra. */}
          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {(
              [
                {
                  key: 'nextEnd',
                  label: t('labels.close_date'),
                  value: nextEndDate,
                  onChange: setNextEndDate,
                  min: paidPeriodEndDate,
                  error: errors.nextEndDate,
                },
                {
                  key: 'nextDue',
                  label: t('labels.due_date'),
                  value: nextDueDate,
                  onChange: setNextDueDate,
                  min: nextEndDate || paidPeriodEndDate,
                  error: errors.nextDueDate,
                },
              ] as const
            ).map((d) => (
              <div key={d.key} className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <span className="w-24 shrink-0 sm:w-auto">
                    <FieldLabel>{d.label}</FieldLabel>
                  </span>
                  <DatePicker
                    value={d.value}
                    onChange={d.onChange}
                    min={d.min}
                    align="start"
                    trigger={
                      <button
                        type="button"
                        aria-label={d.label}
                        className="flex items-center gap-1 text-sm font-medium tabular-nums text-text sm:gap-2 sm:text-base"
                      >
                        <span className="flex size-6 items-center justify-center rounded-md bg-page text-text-muted sm:size-7">
                          <Calendar className="size-4" aria-hidden />
                        </span>
                        {formatLongDate(d.value)}
                      </button>
                    }
                  />
                </div>
                {d.error && <FieldError>{d.error}</FieldError>}
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Hasta cuándo se puede deshacer: neutral, informativo. */}
      <div className="flex gap-2 px-1">
        <Undo2 className="mt-0.5 size-3.5 shrink-0 text-text-soft" aria-hidden />
        <p className="text-xs leading-relaxed text-text-muted sm:text-sm">{t('payment.warning')}</p>
      </div>

      {formError && <FieldError>{formError}</FieldError>}

      <Button type="submit" loading={isPending} size="lg">
        {isPending ? (
          tCommon('processing')
        ) : (
          <>
            <Check className="size-4" aria-hidden />
            {t('actions.confirm_payment')}
          </>
        )}
      </Button>
    </form>
  )
}
