import { Fragment, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, ChevronRight } from 'lucide-react-native'
import { formatForDisplay, parseMoneyInput } from '@grana/validation'
import { formatDateISO, getTodayAR, type BalanceCurrency } from '@grana/money-logic'
import { getHousehold, getHouseholdDebt } from '../../../../lib/shared/queries'
import { useAccountsList } from '../../../../lib/accounts/queries'
import { registerSettlement } from '../../../../lib/shared/mutators'
import { initialSettleAmount, settleAmountFor } from '../../../../lib/shared/settle-amount'
import { FormScreen } from '../../../../components/layout/FormScreen'
import { MoneyAmountInput } from '../../../../components/ui/MoneyAmountInput'
import { DateField } from '../../../../components/ui/DateField'
import { Segmented } from '../../../../components/ui/Segmented'
import { SelectSheet } from '../../../../components/ui/SelectSheet'
import { AccountAvatar } from '../../../../components/ui/AccountAvatar'
import { Button } from '../../../../components/ui/Button'
import { Alert } from '../../../../components/ui/Alert'
import { SkeletonBlock } from '../../../../components/ui/SkeletonBlock'
import { useT } from '../../../../lib/locale-context'
import { fmtMoney } from '../../../../components/shared/money'
import { CARD } from '../../../../components/shared/ui'
import { MoneyCalculator } from '../../../../components/ui/MoneyCalculator'
import { colors } from '../../../../lib/colors'

const CURRENCIES: BalanceCurrency[] = ['ARS', 'USD']
const CURRENCY_SYMBOL: Record<BalanceCurrency, string> = { ARS: '$', USD: 'U$D' }

const yesterdayISO = (): string => {
  const d = getTodayAR()
  d.setDate(d.getDate() - 1)
  return formatDateISO(d)
}

export default function SettleScreen() {
  const t = useT()
  const router = useRouter()
  const queryClient = useQueryClient()

  const householdQuery = useQuery({ queryKey: ['shared', 'household'], queryFn: getHousehold })
  const debtQuery = useQuery({ queryKey: ['shared', 'debt'], queryFn: () => getHouseholdDebt() })
  const accountsQuery = useAccountsList()

  const household = householdQuery.data ?? null
  const youId = household?.members[0]?.userId
  const partnerName = household?.members[1]?.fullName ?? ''

  const owed = useMemo(() => {
    const out: Partial<Record<BalanceCurrency, number>> = {}
    const debt = debtQuery.data
    if (debt && youId) {
      for (const cur of CURRENCIES) {
        const e = debt[cur]
        if (e.kind === 'owes' && e.from === youId) out[cur] = e.amount
      }
    }
    return out
  }, [debtQuery.data, youId])

  const currencies = Object.keys(owed) as BalanceCurrency[]
  const [currency, setCurrency] = useState<BalanceCurrency | null>(null)
  const activeCurrency = currency ?? currencies[0] ?? 'ARS'
  const owedNow = owed[activeCurrency] ?? 0

  const [amount, setAmount] = useState('')
  // «Total precarga la deuda» (design handoff), same as web. The debt arrives
  // asynchronously, so the field is seeded once, when it lands — not from the
  // first render, where `activeCurrency` is still the 'ARS' fallback and the
  // debt is 0. Adjusting state during render (not in an effect) so the first
  // paint of the form already shows the amount.
  const [seeded, setSeeded] = useState(false)
  if (!seeded) {
    const seed = initialSettleAmount(owed, currency, amount)
    if (seed !== null) {
      setSeeded(true)
      setAmount(seed)
    }
  }
  const [date, setDate] = useState(formatDateISO(getTodayAR()))
  const [accountId, setAccountId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState<{ amount: number; currency: BalanceCurrency } | null>(null)

  const accounts = useMemo(() => {
    const g = accountsQuery.data
    return [...(g?.cash ?? []), ...(g?.bank ?? [])].map((a) => ({
      id: a.id,
      name: a.name,
      balance: a.balances[activeCurrency] ?? 0,
      // Same visual identity as the accounts list and web's picker.
      avatar: a.avatar,
    }))
  }, [accountsQuery.data, activeCurrency])
  // Same default as web: the first account is preselected, so the form opens
  // ready to pay and «Qué pasa al pagar» shows right away.
  const effectiveAccountId = accountId ?? accounts[0]?.id ?? null
  const selected = accounts.find((a) => a.id === effectiveAccountId) ?? null

  const amt = parseMoneyInput(amount) ?? 0
  const accAfter = selected ? selected.balance - amt : 0
  const remaining = Math.max(owedNow - amt, 0)
  // Overpayment settles the debt and flips the balance: the partner owes the excess.
  const excess = Math.max(amt - owedNow, 0)
  const goesNegative = selected != null && accAfter < 0
  const half = Math.round((owedNow / 2) * 100) / 100

  const submit = async () => {
    if (!effectiveAccountId || amt <= 0) return
    setError(null)
    setSubmitting(true)
    try {
      const res = await registerSettlement(queryClient, {
        currency_code: activeCurrency,
        amount: amt,
        account_id: effectiveAccountId,
        date,
      })
      if (res.ok) setSent({ amount: amt, currency: activeCurrency })
      else
        setError(res.formError ?? Object.values(res.fieldErrors ?? {})[0] ?? 'No se pudo registrar.')
    } finally {
      setSubmitting(false)
    }
  }

  const backLink = { href: '/home', label: t('common.back') }

  if (sent) {
    return (
      <FormScreen
        title={t('shared.settle.title')}
        backLink={backLink}
        contentClassName="px-6 pt-6"
      >
        <View className="flex-col gap-3 rounded-2xl border border-border bg-card shadow-sm p-5">
          <Text className="text-lg font-semibold text-text">
            {t('shared.settle.sent_title', { amount: fmtMoney(sent.amount, sent.currency) })}
          </Text>
          <Text className="text-sm text-text-muted">
            {t('shared.settle.sent_waiting', { name: partnerName })}
          </Text>
          <Button variant="primary" onPress={() => router.back()}>
            {t('shared.settle.sent_done')}
          </Button>
        </View>
      </FormScreen>
    )
  }

  const loading = householdQuery.isPending || debtQuery.isPending

  return (
    <FormScreen
      title={t('shared.settle.title')}
      backLink={backLink}
      contentClassName="px-6 py-6 pb-16"
    >
        {loading ? (
          <View className="flex-col gap-4">
            <View className={`${CARD} p-5`}>
              <SkeletonBlock className="h-4 w-24 rounded" />
              <View className="mt-3">
                <SkeletonBlock className="h-10 w-40 rounded" />
              </View>
            </View>
            <View className={`${CARD} p-5`}>
              <SkeletonBlock className="h-5 w-full rounded" />
            </View>
          </View>
        ) : currencies.length === 0 ? (
          <View className="rounded-2xl border border-border bg-card shadow-sm p-5">
            <Text className="text-sm text-text-muted">{t('shared.dashboard.settled')}</Text>
          </View>
        ) : (
          <View className="flex-col gap-4">
            {currencies.length > 1 && (
              <Segmented
                ariaLabel={t('shared.settle.currency_label')}
                size="sm"
                value={activeCurrency}
                onValueChange={(v) => {
                  setCurrency(v as BalanceCurrency)
                  // An explicit switch DOES overwrite: the other currency's
                  // number would be wrong here, and an empty field is not what
                  // web does. Show this currency's debt.
                  setAmount(settleAmountFor(owed, v as BalanceCurrency))
                }}
                options={currencies.map((c) => ({ value: c, label: c }))}
              />
            )}

            {/* Amount hero — the big number IS the input, as on web. Same type
                and width rule as the movement form's hero. */}
            <View className="relative items-center">
              {/* No «Le debés …» line: the Total chip already shows the debt
                  (same as web on a phone), and the amount gets the room. The
                  calculator sits pinned right, as in the movement form, so it
                  doesn't push the number off center. */}
              <View className="absolute right-0 top-0 bottom-0 justify-center">
                <MoneyCalculator seed={amount} onResult={setAmount} />
              </View>
              <View className="min-h-[56px] flex-row items-center justify-center">
                <Text className="text-[34px] font-bold text-text-soft">
                  {CURRENCY_SYMBOL[activeCurrency]}
                </Text>
                <MoneyAmountInput
                  bare
                  value={amount}
                  onChangeText={setAmount}
                  placeholder="0"
                  accessibilityLabel={t('shared.settle.amount_label')}
                  style={{ width: Math.max(1, formatForDisplay(amount).length) * 20 + 2, paddingVertical: 0 }}
                  className="ml-1 text-[34px] font-bold text-text"
                />
              </View>
            </View>

            {/* Quick amounts — one line per chip, as on web. */}
            <View className="flex-row gap-2">
              {[
                { key: 'total', label: t('shared.settle.quick_total'), value: owedNow },
                { key: 'half', label: t('shared.settle.quick_half'), value: half },
              ].map((c) => {
                const on = amt === c.value
                return (
                  <Pressable
                    key={c.key}
                    onPress={() => setAmount(String(c.value))}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    className={`flex-1 items-center rounded-xl border px-3 py-2 ${
                      on ? 'border-emerald bg-emerald-soft' : 'border-border bg-card'
                    }`}
                  >
                    <Text
                      numberOfLines={1}
                      className={`text-[13px] font-extrabold ${on ? 'text-emerald-deep' : 'text-text-muted'}`}
                    >
                      {c.label} · {fmtMoney(c.value, activeCurrency)}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {/* Pagar desde + Fecha — one grouped card, label and control on the
                same row (the movement form's GroupCard rows). */}
            <View className="overflow-hidden rounded-2xl border border-border bg-card">
              <Pressable
                onPress={() => setPickerOpen(true)}
                accessibilityRole="button"
                className="flex-row items-center gap-3 px-4 py-3"
              >
                {/* Labels take their natural width here, not web's fixed column:
                    the grouped card sits inside the screen padding, so a 360px
                    phone leaves ~280px per row — with a fixed column the date
                    and the Hoy/Ayer chips no longer fit on one line. */}
                <Text className="text-sm text-text-muted">{t('shared.settle.pay_from')}</Text>
                {selected && <AccountAvatar {...selected.avatar} size="sm" />}
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className={`text-sm font-semibold ${selected ? 'text-text' : 'text-text-soft'}`}>
                    {selected ? selected.name : t('shared.settle.account_label')}
                  </Text>
                  {selected && (
                    <Text numberOfLines={1} className="text-xs font-semibold text-text-muted">
                      {fmtMoney(selected.balance, activeCurrency)}
                    </Text>
                  )}
                </View>
                <ChevronRight size={16} color={colors.textMuted} />
              </Pressable>
              <View className="h-px bg-border-soft" />
              <View className="flex-row items-center gap-3 px-4 py-3">
                <Text className="text-sm text-text-muted">{t('shared.settle.date_label')}</Text>
                {/* Calendar and Hoy/Ayer together, pushed to the right edge. */}
                <View className="ml-auto flex-row items-center gap-1.5">
                  <View className="mr-1.5">
                    <DateField bare value={date} onChange={setDate} placeholder={t('common.pick_date')} />
                  </View>
                  {[
                    { key: 'today', label: t('transactions.form.date_today'), value: formatDateISO(getTodayAR()) },
                    { key: 'yesterday', label: t('transactions.form.date_yesterday'), value: yesterdayISO() },
                  ].map((o) => {
                    const active = date === o.value
                    return (
                      <Pressable
                        key={o.key}
                        onPress={() => setDate(o.value)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        className={`rounded-lg px-2.5 py-1.5 ${active ? 'bg-navy' : 'border border-border'}`}
                      >
                        <Text className={`text-xs font-bold ${active ? 'text-white' : 'text-text-muted'}`}>
                          {o.label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            </View>

            {/* Qué pasa al pagar — two cards (account + debt), before → after,
                with an arrow between: the same block as web. */}
            {amt > 0 && selected && (
              <View className="flex-col gap-2">
                <Text className="text-sm text-text-muted">{t('shared.settle.what_happens')}</Text>
                <View className="flex-row items-center gap-2">
                  {[
                    {
                      key: 'account',
                      label: selected.name,
                      before: fmtMoney(selected.balance, activeCurrency),
                      after: fmtMoney(accAfter, activeCurrency),
                      tone: accAfter < 0 ? 'text-warning-deep' : 'text-text',
                    },
                    {
                      key: 'debt',
                      label: t('shared.settle.debt_with', { name: partnerName }),
                      before: fmtMoney(owedNow, activeCurrency),
                      after: fmtMoney(remaining, activeCurrency),
                      tone: remaining < 0.01 ? 'text-positive' : 'text-text',
                    },
                  ].map((c, i) => (
                    <Fragment key={c.key}>
                      {i > 0 && <ArrowRight size={20} color={colors.textSoft} />}
                      <View className="flex-1 items-center rounded-[14px] border-[1.5px] border-border bg-card px-2 py-3">
                        <Text numberOfLines={1} className="text-[11px] font-bold text-text-muted">
                          {c.label}
                        </Text>
                        <Text className="mt-1 text-[15px] font-extrabold text-text-soft line-through">
                          {c.before}
                        </Text>
                        {/* Shrinks to fit rather than clip: a dollar amount
                            on a 360px phone is wider than half the row. */}
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.7}
                          className={`mt-0.5 text-[18px] font-extrabold tracking-tight ${c.tone}`}
                        >
                          {c.after}
                        </Text>
                      </View>
                    </Fragment>
                  ))}
                </View>
              </View>
            )}

            {goesNegative && <Alert variant="warning">{fmtMoney(accAfter, activeCurrency)}</Alert>}

            {/* Only when it says something the debt card doesn't: a remainder, or
                the flip when paying more. Settled, the green $0 already says it. */}
            {amt > 0 && (excess > 0.01 || remaining >= 0.01) && (
              <View className="flex-row items-center gap-2 rounded-xl bg-slate-soft px-3 py-2">
                <Check size={16} color={colors.slate} />
                <Text className="flex-1 text-[13px] font-semibold text-slate">
                  {excess > 0.01
                    ? t('shared.settle.after_overpaid', {
                        amount: fmtMoney(excess, activeCurrency),
                        name: partnerName,
                      })
                    : t('shared.settle.after_remaining', {
                        amount: fmtMoney(remaining, activeCurrency),
                        name: partnerName,
                      })}
                </Text>
              </View>
            )}

            <Text className="text-xs leading-relaxed text-text-muted">
              {t('shared.settle.receiver_info', { name: partnerName })}
            </Text>

            {error ? <Alert variant="error">{error}</Alert> : null}

            <Button
              variant="primary"
              onPress={submit}
              loading={submitting}
              disabled={!effectiveAccountId || amt <= 0}
            >
              {t('shared.settle.pay_to', {
                amount: fmtMoney(amt, activeCurrency),
                name: partnerName,
              })}
            </Button>
          </View>
        )}

      {/* Renders into its own native window (RN Modal), so sitting inside the
          scroll content has no layout effect — it just keeps the picker next to
          the field that opens it. */}
      <SelectSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={t('shared.settle.account_label')}
        items={accounts}
        keyExtractor={(a) => a.id}
        renderRow={(a) => (
          <Pressable
            onPress={() => {
              setAccountId(a.id)
              setPickerOpen(false)
            }}
            className="flex-row items-center justify-between gap-3 px-4 py-3"
          >
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <AccountAvatar {...a.avatar} size="sm" />
              <Text numberOfLines={1} className="shrink text-base text-text">{a.name}</Text>
            </View>
            <Text className="text-sm text-text-soft">{fmtMoney(a.balance, activeCurrency)}</Text>
          </Pressable>
        )}
      />
    </FormScreen>
  )
}
