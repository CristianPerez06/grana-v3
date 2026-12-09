import { useState, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { AlertTriangle, ChevronDown, Undo2 } from 'lucide-react-native'
import type { ResolvedAccountAvatar } from '@grana/ui-contracts'
import { useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  addDaysToISO,
  checkNegativeBalance,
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
import { getTodayAR, formatDateISO } from '../../lib/date'
import { payCardPeriod } from '../../lib/cards/mutations'
import { useShowCents } from '../../lib/preferences-context'
import { useT } from '../../lib/locale-context'
import { Label } from '../ui/Label'
import { MoneyAmountInput } from '../ui/MoneyAmountInput'
import { DateField } from '../ui/DateField'
import { Button } from '../ui/Button'
import { FormError } from '../ui/FormError'
import { Popover } from '../ui/Popover'
import { SelectSheet } from '../ui/SelectSheet'
import { Segmented } from '../ui/Segmented'
import { AccountAvatar } from '../ui/AccountAvatar'
import { colors } from '../../lib/colors'

export type PaymentAccount = {
  id: string
  name: string
  subtitle: string | null
  /** Saldo disponible en la moneda del débito. */
  balance: number
  /** Identidad visual de la cuenta, la misma que en el listado (y que en la web). */
  avatar: ResolvedAccountAvatar
}

type Props = {
  periodId: string
  cardId: string
  pendingAmountARS: number
  /** Pending USD debt of the period; > 0 requires the payment-day fx rate. */
  pendingAmountUSD: number
  /** Persisted dates of the running cycle — pre-filled for confirmation. */
  runningEndDate: string
  runningDueDate: string
  runningIsEstimated: boolean
  /** Close of the period being paid — the running cycle must close after it. */
  paidPeriodEndDate: string
  /** Alícuota de sellos recordada; null = primera vez (se pregunta). */
  stampTaxRate: number | null
  /** Tasas aprendidas de los impuestos sobre dólares; null en cada una = no la conoce. */
  statementTaxRates: StatementTaxRates
  paymentAccounts: PaymentAccount[]
  /** Cuentas con USD activo: la deuda en dólares se puede cancelar CON dólares. */
  usdAccounts: PaymentAccount[]
  defaultUsdAccountId: string
  /** Preselected debit account — the card's own bank when available. */
  defaultPaymentAccountId: string
}

const formatShortDate = (iso: string) => iso.split('-').reverse().join('/')

/**
 * Native pay-statement form, mirror of web's pay-card-period-form: one column, in
 * the order the user answers it (spec `cards`). Every number on screen comes from
 * `computeStatementPaymentDraft` (@grana/money-logic), the same calculation web
 * uses; this file only holds what the user typed and assembles the input.
 */
export function PayCardPeriodForm({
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
}: Props) {
  const t = useT()
  const router = useRouter()
  const queryClient = useQueryClient()
  const showCents = useShowCents()
  const fmtARS = (n: number) => formatARS(n, showCents)

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [accountSheet, setAccountSheet] = useState(false)
  const [usdAccountSheet, setUsdAccountSheet] = useState(false)
  const [baseInfoOpen, setBaseInfoOpen] = useState(false)
  const [openPicker, setOpenPicker] = useState<'payment' | 'nextEnd' | 'nextDue' | null>(null)

  const hasUsdDebt = pendingAmountUSD > 0
  const todayStr = formatDateISO(getTodayAR())
  const yesterdayStr = addDaysToISO(todayStr, -1)

  const [fxRate, setFxRate] = useState('')
  const [paymentAccountId, setPaymentAccountId] = useState(
    defaultPaymentAccountId || paymentAccounts[0]?.id || '',
  )
  // Espejo del web: los dólares se cancelan CON dólares por defecto cuando hay cuenta.
  const [payUsdInUsd, setPayUsdInUsd] = useState(hasUsdDebt && usdAccounts.length > 0)
  const [usdAccountId, setUsdAccountId] = useState(defaultUsdAccountId)
  const [paymentDate, setPaymentDate] = useState(todayStr)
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

  const selectedAccount = paymentAccounts.find((a) => a.id === paymentAccountId)
  const selectedUsdAccount = usdAccounts.find((a) => a.id === usdAccountId)
  // El aviso corre por moneda, contra la cuenta de cada débito: los saldos nunca se
  // comparan entre monedas.
  const usdNegativeWarning =
    payUsdInUsd && selectedUsdAccount && pendingAmountUSD > 0
      ? checkNegativeBalance(selectedUsdAccount.balance, pendingAmountUSD)
      : null
  /**
   * Los débitos reales de la operación, uno por moneda y sin sumarse nunca. Pagando los
   * dólares con dólares son dos —o uno solo en dólares, si el resumen no debe pesos ni
   * hubo sello—. Pesificando hay un único débito en pesos.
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
  const negativeWarning =
    selectedAccount && arsDebit !== null && arsDebit > 0
      ? checkNegativeBalance(selectedAccount.balance, arsDebit)
      : null

  const validate = () => {
    const errs: Record<string, string> = {}
    // La cotización se exige SOLO al pesificar: pagar dólares con dólares no convierte.
    if (pesifyUsd && (parsedFx === null || parsedFx <= 0)) errs.fxRate = t('cards.errors.fx_required')
    // La base se pide solo si hay algún impuesto sobre dólares: con ella se aprenden
    // las tasas para el próximo resumen.
    if (pesifyUsd && draft.usdTaxesTotal > 0 && (parsedBase === null || parsedBase <= 0)) {
      errs.usdTaxBase = t('cards.errors.usd_tax_base_required')
    }
    if (payUsdInUsd && !usdAccountId) errs.usdAccountId = t('cards.errors.account_required')
    if (arsToSettle > 0 && !paymentAccountId) {
      errs.paymentAccountId = t('cards.errors.account_required')
    }
    if (!paymentDate) errs.paymentDate = t('common.required_short')
    if (!nextEndDate) errs.nextEndDate = t('common.required_short')
    if (!nextDueDate) errs.nextDueDate = t('common.required_short')
    if (nextEndDate && nextEndDate <= paidPeriodEndDate) {
      errs.nextEndDate = t('cards.errors.next_end_before_known', {
        date: formatShortDate(paidPeriodEndDate),
      })
    }
    if (nextEndDate && nextDueDate && nextDueDate <= nextEndDate) {
      errs.nextDueDate = t('cards.errors.due_after_close')
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async () => {
    setFormError(null)
    if (!validate()) return
    setSubmitting(true)
    // Espejo exacto del web: un pago = UN débito real, con lo que ese débito cancela.
    // Dólares con dólares → dos débitos. Dólares pesificados → uno, con dos imputaciones.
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

    const result = await payCardPeriod(queryClient, {
      period_id: periodId,
      payments,
      next_end_date: nextEndDate,
      next_due_date: nextDueDate,
      charges: draft.charges,
      usd_tax_base: pesifyUsd && draft.usdTaxesTotal > 0 ? parsedBase : null,
    })
    setSubmitting(false)
    if (!result.ok) {
      setFormError(t(result.errorKey))
      return
    }
    // El acuse ES la pantalla siguiente: la del resumen recién pagado, que dice qué se
    // debitó de cada cuenta. Aterrizar en la tarjeta mostraba el ciclo EN CURSO, vacío
    // y en cero, sin decir qué pasó.
    router.replace({
      pathname: '/(app)/cards/[id]/periods/[periodId]',
      params: { id: cardId, periodId, pagado: '1' },
    })
  }

  const usdTaxLabel = (kind: UsdStatementTaxKind) =>
    kind === 'perception_income_tax' ? (
      <Text className="flex-1 text-[13px] text-text-muted">
        {t('cards.payment.tax_perception_income_tax')}{' '}
        <Text className="text-[11.5px] text-text-soft">
          · {t('cards.payment.tax_perception_income_tax_note')}
        </Text>
      </Text>
    ) : (
      <Text className="flex-1 text-[13px] text-text-muted">{t(`cards.payment.tax_${kind}`)}</Text>
    )

  return (
    <View className="flex-col gap-3">
      <View className="flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        {/* 1 · Cómo se pagan los dólares: lo primero, porque de la respuesta depende
            qué sigue. Pregunta corta y selector chico (a la medida del texto del título)
            en la misma línea, igual que la web al ancho del celular. En un teléfono
            angosto el selector baja de línea: nunca se sale del borde. */}
        {hasUsdDebt && (
          <View className="flex-col gap-1.5">
            <View className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <Label>{t('cards.payment.usd_mode_label_short')}</Label>
              <View>
                <Segmented
                  size="sm"
                  ariaLabel={t('cards.payment.usd_mode_label')}
                  value={payUsdInUsd ? 'usd' : 'ars'}
                  onValueChange={(v) => setPayUsdInUsd(v === 'usd')}
                  options={[
                    {
                      value: 'usd',
                      label: t('cards.payment.usd_mode_in_usd'),
                      disabled: usdAccounts.length === 0,
                    },
                    { value: 'ars', label: t('cards.payment.usd_mode_in_ars') },
                  ]}
                />
              </View>
            </View>
            {usdAccounts.length === 0 && (
              <Text className="text-xs text-text-muted">{t('cards.payment.usd_no_account')}</Text>
            )}
          </View>
        )}

        {/* 2 · Solo pesificando: cotización del día e impuestos sobre dólares. */}
        {pesifyUsd && (
          <View className="flex-col gap-1.5">
            <View className="flex-row items-center justify-between gap-3">
              <Label>{t('cards.payment.fx_label')}</Label>
              <SmallMoneyField invalid={Boolean(errors.fxRate)}>
                <MoneyAmountInput
                  bare
                  groupThousands={false}
                  value={fxRate}
                  onChangeText={setFxRate}
                  placeholder={t('cards.payment.fx_placeholder')}
                  accessibilityLabel={t('cards.payment.fx_label')}
                  className={smallInputCls}
                />
              </SmallMoneyField>
            </View>
            {errors.fxRate && <Text className="text-xs text-error">{errors.fxRate}</Text>}
            {usdConvertedARS !== null && (
              <Text className="text-xs tabular-nums text-text-muted">
                {t('cards.payment.fx_calc', {
                  usd: formatUSD(pendingAmountUSD, true),
                  rate: fxRate,
                })}{' '}
                <Text className="font-semibold text-text">{fmtARS(usdConvertedARS)}</Text>
              </Text>
            )}
          </View>
        )}

        {pesifyUsd && (
          <View className="flex-col gap-1.5">
            <Label>{t('cards.payment.usd_taxes_title')}</Label>
            <Text className="text-xs text-text-muted">
              {usdTaxesKnown
                ? t('cards.payment.usd_taxes_known_hint')
                : t('cards.payment.usd_taxes_first_time_hint')}
            </Text>
            <View className="rounded-xl border border-border bg-page px-3">
              <View className="min-h-[40px] flex-row items-center justify-between gap-2 py-1">
                <View className="flex-1 flex-row items-center gap-1.5">
                  <Text className="text-[13px] font-semibold text-text">
                    {t('cards.payment.usd_tax_base_label')}
                  </Text>
                  <Popover
                    open={baseInfoOpen}
                    onOpenChange={setBaseInfoOpen}
                    trigger={
                      // 44px touch target via hitSlop: the visible ⓘ is 16px.
                      <View
                        hitSlop={14}
                        accessibilityRole="button"
                        accessibilityLabel={t('cards.payment.usd_tax_base_info')}
                        className="size-4 items-center justify-center rounded-full border border-text-soft"
                      >
                        <Text className="text-[10px] font-extrabold text-text-muted">i</Text>
                      </View>
                    }
                  >
                    {/* El ejemplo se ve como el renglón del resumen: el número a copiar
                        es el que está entre paréntesis. */}
                    <View className="flex-col gap-3 px-5 pb-6 pt-2">
                      <Text className="text-sm text-text">{t('cards.payment.usd_tax_base_info')}</Text>
                      <View className="rounded-lg bg-page px-3 py-2">
                        <Text className="font-mono text-xs text-text">
                          {t('cards.payment.usd_tax_base_example_vat', { base: '10932,09' })}
                        </Text>
                        <Text className="font-mono text-xs text-text">
                          {t('cards.payment.usd_tax_base_example_income', { base: '10932,09' })}
                        </Text>
                      </View>
                    </View>
                  </Popover>
                </View>
                <SmallMoneyField invalid={Boolean(errors.usdTaxBase)}>
                  <MoneyAmountInput
                    bare
                    value={usdTaxBase}
                    onChangeText={setUsdTaxBase}
                    accessibilityLabel={t('cards.payment.usd_tax_base_label')}
                    className={smallInputCls}
                  />
                </SmallMoneyField>
              </View>
              {USD_STATEMENT_TAX_KINDS.map((kind) => (
                <View
                  key={kind}
                  className="min-h-[40px] flex-row items-center justify-between gap-2 border-t border-border py-1"
                >
                  {usdTaxLabel(kind)}
                  <SmallMoneyField>
                    <MoneyAmountInput
                      bare
                      value={usdTaxText(kind)}
                      onChangeText={(v) => setUsdTaxEdits((prev) => ({ ...prev, [kind]: v }))}
                      accessibilityLabel={t(`cards.payment.tax_${kind}`)}
                      className={smallInputCls}
                    />
                  </SmallMoneyField>
                </View>
              ))}
            </View>
            {errors.usdTaxBase && <Text className="text-xs text-error">{errors.usdTaxBase}</Text>}
          </View>
        )}

        {/* 3 · Impuesto de sellos sobre pesos: monto en la línea de la etiqueta. Las
            sugerencias van debajo, alineadas al monto, solo cuando hay algo que elegir:
            la primera vez, o al tocar el campo para cambiarlo —igual que la web—. */}
        <View className="flex-col gap-1.5">
          <View className="flex-row items-center justify-between gap-3">
            <Label>
              {t('cards.payment.stamp_tax_label')}{' '}
              <Text className="text-xs font-normal text-text-muted">
                {t('cards.payment.stamp_tax_currency')}
              </Text>
            </Label>
            <SmallMoneyField>
              <MoneyAmountInput
                bare
                value={stampText}
                onChangeText={setStampEdit}
                onFocus={() => setStampSuggestionsOpen(true)}
                accessibilityLabel={t('cards.payment.stamp_tax_label')}
                placeholder={
                  stampTaxRate == null ? t('cards.payment.stamp_tax_other_placeholder') : undefined
                }
                className={smallInputCls}
              />
            </SmallMoneyField>
          </View>
          {stampSuggestionsOpen && stampSuggestions.length > 0 && (
            <View className="flex-row flex-wrap justify-end gap-1.5">
                {stampSuggestions.map((amt) => (
                  <Chip
                    key={amt}
                    small
                    active={parsedStamp === amt}
                    onPress={() => setStampEdit(String(amt))}
                    label={fmtARS(amt)}
                  />
                ))}
                <Chip
                  small
                  ghost
                  active={parsedStamp === 0 && stampText !== ''}
                  onPress={() => setStampEdit('0')}
                  label={t('cards.payment.stamp_tax_none')}
                />
            </View>
          )}
          {stampTaxRate == null && (
            <Text className="text-xs text-text-muted">
              {t('cards.payment.stamp_tax_first_time_hint')}
            </Text>
          )}
        </View>

        <View className="h-px bg-border" />

        {/* 4 · Desde dónde se paga: un solo título, «Pagás desde», y debajo la cuenta
            en pesos y, pagando dólares con dólares, la de dólares —igual que la web en el
            celular—. La moneda no va en el título: cada fila la dice en su saldo. */}
        <View className="flex-col gap-1.5">
          <Label>{t('cards.payment.pay_from_label')}</Label>
          {arsToSettle > 0 && (
            <View className="flex-col gap-1.5">
              <AccountRow
                account={selectedAccount}
                balance={selectedAccount ? fmtARS(selectedAccount.balance) : null}
                placeholder={t('cards.errors.account_required')}
                invalid={Boolean(errors.paymentAccountId)}
                onPress={() => setAccountSheet(true)}
              />
              {errors.paymentAccountId && (
                <Text className="text-xs text-error">{errors.paymentAccountId}</Text>
              )}
            </View>
          )}

          {payUsdInUsd && (
            <View className="flex-col gap-1.5">
              <AccountRow
                account={selectedUsdAccount}
                balance={selectedUsdAccount ? formatUSD(selectedUsdAccount.balance, showCents) : null}
                placeholder={t('cards.errors.account_required')}
                invalid={Boolean(errors.usdAccountId)}
                onPress={() => setUsdAccountSheet(true)}
              />
              {errors.usdAccountId && (
                <Text className="text-xs text-error">{errors.usdAccountId}</Text>
              )}
            </View>
          )}
          {/* Los avisos de saldo negativo van debajo de las dos cuentas, como en la web;
              el monto dice de qué moneda es. */}
          {negativeWarning?.negative && (
            <NegativeNotice
              text={t('transactions.negative_balance_notice.compact', {
                formatted: `−${fmtARS(Math.abs(negativeWarning.projected))}`,
              })}
            />
          )}
          {usdNegativeWarning?.negative && (
            <NegativeNotice
              text={t('transactions.negative_balance_notice.compact', {
                formatted: `−${formatUSD(Math.abs(usdNegativeWarning.projected), showCents)}`,
              })}
            />
          )}
        </View>

        {/* 5 · Monto a pagar: DERIVADO de lo que se cancela, nunca un campo libre. Con
            dólares pagados con dólares van los dos débitos, sin sumarse. */}
        <View className="flex-col gap-1.5">
          <View className="flex-row items-start justify-between gap-3">
            <Label>{t('cards.labels.amount_to_pay')}</Label>
            {debitRows !== null ? (
              <View className="items-end">
                {debitRows.map((d) => (
                  <Text key={d.key} className="text-sm font-semibold tabular-nums text-text">
                    <Text className="text-xs font-normal text-text-muted">
                      {d.account
                        ? t('cards.payment.debit_from_short', { account: d.account })
                        : t('cards.payment.debit_account_pending')}{' '}
                    </Text>
                    {d.value}
                  </Text>
                ))}
              </View>
            ) : (
              // Sin cotización no hay total: se dice qué falta, no una raya muda.
              <Text
                className={`tabular-nums ${
                  arsDebit !== null ? 'text-base font-bold text-text' : 'text-sm text-text-soft'
                }`}
              >
                {arsDebit !== null ? fmtARS(arsDebit) : t('cards.payment.fx_missing')}
              </Text>
            )}
          </View>

          {pesifyUsd && (
            <View className="rounded-xl border border-border bg-page px-3">
              <BreakdownRow
                first
                label={t('cards.payment.breakdown_ars_consumos')}
                value={fmtARS(pendingAmountARS)}
              />
              <BreakdownRow
                label={`${formatUSD(pendingAmountUSD, true)}${
                  parsedFx !== null && parsedFx > 0 ? ` × ${fxRate}` : ''
                }`}
                value={usdConvertedARS !== null ? fmtARS(usdConvertedARS) : t('cards.payment.fx_missing')}
              />
              {draft.usdTaxesTotal > 0 && (
                <BreakdownRow
                  label={t('cards.payment.breakdown_usd_taxes')}
                  value={fmtARS(draft.usdTaxesTotal)}
                />
              )}
              {parsedStamp > 0 && (
                <BreakdownRow label={t('cards.payment.stamp_tax_label')} value={fmtARS(parsedStamp)} />
              )}
            </View>
          )}
        </View>

        {/* 6 · Fecha del pago, con Hoy / Ayer como en el alta de movimientos. El
            calendario es el del sistema (divergencia de plataforma). */}
        <View className="flex-col gap-1.5">
          {/* On a narrow phone the date controls drop below the label, never past the
              edge — same as web. */}
          <View className="flex-row flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <Label>{t('cards.labels.payment_date')}</Label>
            <View className="ml-auto flex-row items-center gap-1">
              <DateField
                bare
                value={paymentDate}
                onChange={setPaymentDate}
                open={openPicker === 'payment'}
                onOpenChange={(o) => setOpenPicker(o ? 'payment' : null)}
              />
              {(
                [
                  { key: 'today', label: t('transactions.form.date_today'), value: todayStr },
                  { key: 'yesterday', label: t('transactions.form.date_yesterday'), value: yesterdayStr },
                ] as const
              ).map((opt) => {
                const active = paymentDate === opt.value
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setPaymentDate(opt.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`rounded-md px-1.5 py-1 ${active ? 'bg-navy' : 'border border-border'}`}
                  >
                    <Text className={`text-xs font-semibold ${active ? 'text-white' : 'text-text-muted'}`}>
                      {opt.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
          {errors.paymentDate && <Text className="text-xs text-error">{errors.paymentDate}</Text>}
        </View>

        {/* Ciclo en curso: el resumen que se paga anuncia sus fechas. Habla del próximo
            resumen, no de este pago: al final de la misma tarjeta, con una línea y su
            propio título —igual que la web—. */}
        <View className="h-px bg-border" />
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-[11px] font-bold uppercase tracking-wider text-text-soft">
            {t('cards.payment.section_next_period')}
          </Text>
          {runningIsEstimated && (
            <View className="rounded-full bg-border-soft px-2 py-0.5">
              <Text className="text-[10px] font-semibold text-text-muted">
                {t('cards.payment.estimated_badge')}
              </Text>
            </View>
          )}
        </View>
        <Text numberOfLines={1} className="text-xs text-text-muted">
          {t('cards.payment.next_period_confirm', { date: formatDayMonth(paidPeriodEndDate) })}
        </Text>

        {/* Cada fecha en una fila: etiqueta a la izquierda y, en la misma línea, el
            ícono que abre el calendario con la fecha, igual que «Fecha del pago». */}
        {(
          [
            {
              key: 'nextEnd',
              label: t('cards.labels.close_date'),
              value: nextEndDate,
              onChange: setNextEndDate,
              error: errors.nextEndDate,
            },
            {
              key: 'nextDue',
              label: t('cards.labels.due_date'),
              value: nextDueDate,
              onChange: setNextDueDate,
              error: errors.nextDueDate,
            },
          ] as const
        ).map((d) => (
          <View key={d.key} className="flex-col gap-1">
            {/* La fecha va pegada a su etiqueta, no en la otra punta de la fila. */}
            <View className="flex-row items-center gap-3">
              <View className="w-24">
                <Label>{d.label}</Label>
              </View>
              <DateField
                bare
                value={d.value}
                onChange={d.onChange}
                invalid={Boolean(d.error)}
                open={openPicker === d.key}
                onOpenChange={(o) => setOpenPicker(o ? d.key : null)}
              />
            </View>
            {d.error && <Text className="text-xs text-error">{d.error}</Text>}
          </View>
        ))}
      </View>

      {/* El pago se puede deshacer desde el resumen. */}
      <View className="flex-row gap-2 px-1">
        <Undo2 size={14} color={colors.textSoft} />
        <Text className="flex-1 text-xs leading-relaxed text-text-muted">
          {t('cards.payment.warning')}
        </Text>
      </View>

      <FormError message={formError} />

      <Button onPress={handleSubmit} loading={submitting} size="lg">
        {t('cards.actions.confirm_payment')}
      </Button>

      <SelectSheet
        visible={usdAccountSheet}
        onClose={() => setUsdAccountSheet(false)}
        title={t('cards.payment.usd_account_label')}
        items={usdAccounts}
        keyExtractor={(a) => a.id}
        renderRow={(a) => (
          <Pressable
            onPress={() => {
              setUsdAccountId(a.id)
              setUsdAccountSheet(false)
            }}
            className="flex-row items-center justify-between gap-3 rounded-xl px-3 py-3 active:bg-border-soft"
          >
            <View className="flex-1">
              <Text className="text-sm font-medium text-text">{a.name}</Text>
              {a.subtitle && <Text className="text-xs text-text-muted">{a.subtitle}</Text>}
            </View>
            <Text className="text-xs tabular-nums text-text-muted">
              {formatUSD(a.balance, showCents)}
            </Text>
          </Pressable>
        )}
      />

      <SelectSheet
        visible={accountSheet}
        onClose={() => setAccountSheet(false)}
        title={t('cards.payment.ars_account_label')}
        items={paymentAccounts}
        keyExtractor={(a) => a.id}
        renderRow={(a) => (
          <Pressable
            onPress={() => {
              setPaymentAccountId(a.id)
              setAccountSheet(false)
            }}
            className="flex-row items-center justify-between gap-3 rounded-xl px-3 py-3 active:bg-border-soft"
          >
            <View className="flex-1">
              <Text className="text-sm font-medium text-text">{a.name}</Text>
              {a.subtitle && <Text className="text-xs text-text-muted">{a.subtitle}</Text>}
            </View>
            <Text className="text-xs tabular-nums text-text-muted">{fmtARS(a.balance)}</Text>
          </Pressable>
        )}
      />
    </View>
  )
}

const smallInputCls = 'flex-1 p-0 text-right text-sm font-semibold text-text'

/** Small inline money box: sits at the right of its label, as on web. */
function SmallMoneyField({ invalid = false, children }: { invalid?: boolean; children: ReactNode }) {
  return (
    <View
      className={`h-8 w-[112px] flex-row items-center gap-1 rounded-[10px] border-[1.5px] bg-card px-2.5 ${
        invalid ? 'border-error' : 'border-border'
      }`}
    >
      <Text className="text-[13px] font-semibold text-text-soft">$</Text>
      {children}
    </View>
  )
}

function Chip({
  label,
  active,
  onPress,
  disabled = false,
  small = false,
  ghost = false,
}: {
  label: string
  active: boolean
  onPress: () => void
  disabled?: boolean
  small?: boolean
  ghost?: boolean
}) {
  return (
    <Pressable
      onPress={() => !disabled && onPress()}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      className={`rounded-full border px-2.5 ${small ? 'py-0.5' : 'py-1'} ${
        active ? 'border-emerald bg-emerald-soft' : 'border-border bg-card'
      } ${disabled ? 'opacity-40' : ''}`}
    >
      <Text
        numberOfLines={1}
        className={`text-xs font-medium tabular-nums ${
          active ? 'text-emerald-deep' : ghost ? 'text-text-soft' : 'text-text-muted'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/** The debit account as one low row: name and bank, balance and «disponible» right. */
function AccountRow({
  account,
  balance,
  placeholder,
  invalid,
  onPress,
}: {
  account: PaymentAccount | undefined
  balance: string | null
  placeholder: string
  invalid: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className={`h-11 flex-row items-center gap-2 rounded-lg border bg-card px-3 ${
        invalid ? 'border-error' : 'border-border'
      }`}
    >
      {account ? (
        <>
          <AccountAvatar {...account.avatar} size="sm" />
          <View className="flex-1 flex-row items-baseline gap-1.5">
            <Text numberOfLines={1} className="shrink text-sm font-medium text-text">
              {account.name}
            </Text>
            {account.subtitle && (
              <Text numberOfLines={1} className="shrink text-xs text-text-muted">
                {account.subtitle}
              </Text>
            )}
          </View>
          <Text className="text-sm font-semibold tabular-nums text-text">
            {balance}
          </Text>
        </>
      ) : (
        <Text className="flex-1 text-sm text-text-soft">{placeholder}</Text>
      )}
      <ChevronDown size={16} color={colors.textSoft} />
    </Pressable>
  )
}

/** The compact negative-balance warning, boxed like web's `NegativeBalanceNotice compact`. */
function NegativeNotice({ text }: { text: string }) {
  return (
    <View
      accessibilityRole="alert"
      className="flex-row items-center gap-1.5 rounded-md border border-warning/40 bg-warning-soft px-2.5 py-1"
    >
      <AlertTriangle size={13} color={colors.warningDeep} />
      <Text numberOfLines={1} className="shrink text-xs text-warning-deep">
        {text}
      </Text>
    </View>
  )
}

function BreakdownRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View
      className={`min-h-8 flex-row items-center justify-between py-2 ${first ? '' : 'border-t border-border'}`}
    >
      <Text className="text-xs text-text-muted">{label}</Text>
      <Text className="text-xs font-semibold tabular-nums text-text">{value}</Text>
    </View>
  )
}
