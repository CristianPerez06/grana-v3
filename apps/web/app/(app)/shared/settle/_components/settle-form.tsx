'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight, Check, ChevronDown, Clock, Send } from 'lucide-react'
import { useIsMobile } from '@/lib/use-is-mobile'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Segmented } from '@/components/ui/segmented'
import { DatePicker } from '@/components/ui/date-picker'
import { AccountAvatar } from '@/components/ui/account-avatar'
import { MoneyAmountInput } from '@/components/ui/money-amount-input'
import { MoneyCalculatorPopover } from '@/components/ui/money-calculator-popover'
import { parseMoneyInput } from '@grana/validation'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import { checkNegativeBalance, type BalanceCurrency } from '@grana/money-logic'
import type { ResolvedAccountAvatar } from '@grana/ui-contracts'
import { formatDateISO, getTodayAR, todayISO } from '@/lib/date'
import { NegativeBalanceNotice } from '@/lib/transactions/components/negative-balance-notice'
import { registerSettlement } from '@/app/_actions/shared'
import { Card } from '@/components/ui/card'

export type SettleAccount = {
  id: string
  name: string
  institutionName?: string | null
  balances: Record<BalanceCurrency, number>
  /** Resolved visual identity (color + icon), same as every other account picker. */
  avatar: ResolvedAccountAvatar
}

type Props = {
  owed: Partial<Record<BalanceCurrency, number>>
  accounts: SettleAccount[]
  partnerName: string
  /**
   * Lower bound for the settlement date (the user's signup date). You can't date
   * a settlement before you started using the app. Null ⇒ no floor.
   */
  appStartDate?: string | null
  /** Called after a successful settle (e.g. to close the drawer). */
  onDone?: () => void
}

// Same glyphs as the movement form's amount hero.
const CURRENCY_SYMBOL: Record<BalanceCurrency, string> = { ARS: '$', USD: 'U$D' }

const firstName = (n: string) => (n || '').trim().split(/\s+/)[0] ?? ''
const accountPrimaryName = (a: SettleAccount): string => a.institutionName?.trim() || a.name
const accountSecondaryName = (a: SettleAccount): string | null => {
  const inst = a.institutionName?.trim()
  return inst && inst !== a.name ? a.name : null
}

export function SettleForm({ owed, accounts, partnerName, appStartDate = null, onDone }: Props) {
  const t = useTranslations('shared')
  const router = useRouter()
  const partner = firstName(partnerName)

  const currencies = Object.keys(owed) as BalanceCurrency[]
  const [currency, setCurrency] = useState<BalanceCurrency>(currencies[0])
  const [amount, setAmount] = useState(String(owed[currencies[0]] ?? ''))
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '')
  const [date, setDate] = useState(todayISO())
  const [pickerOpen, setPickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const tTx = useTranslations('transactions')
  const isMobile = useIsMobile()
  // In the drawer the form owns the shell's body + fixed footer (same shell as
  // the movement drawer), so the pay button and any server error stay in view
  // without scrolling.
  const inDrawer = !!onDone
  // Post-submit "Enviado · esperando confirmación" state (the payer's view).
  // `excess` is set (formatted) only when the payment overpaid the debt.
  const [sent, setSent] = useState<{ amount: string; balance: string; excess: string | null } | null>(
    null,
  )

  const onCurrencyChange = (c: BalanceCurrency) => {
    setCurrency(c)
    setAmount(String(owed[c] ?? ''))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = parseMoneyInput(amount)
    if (parsed === null || parsed <= 0 || !accountId) return
    setSubmitting(true)
    setError(null)
    try {
      const result = await registerSettlement({
        currency_code: currency,
        amount: parsed,
        account_id: accountId,
        date,
      })
      if (!result.ok) {
        const fieldError = 'fieldErrors' in result ? Object.values(result.fieldErrors ?? {})[0] : undefined
        setError(result.formError ?? fieldError ?? 'Error')
        return
      }
      // Show the "Enviado · esperando confirmación" state instead of closing —
      // the settlement is pending until the receiver confirms the account.
      const fmtNow = (n: number) => (currency === 'ARS' ? formatARS(n) : formatUSD(n))
      const owedAtSubmit = owed[currency] ?? 0
      const excessAtSubmit = Math.max(parsed - owedAtSubmit, 0)
      setSent({
        amount: fmtNow(parsed),
        balance: fmtNow(Math.max(owedAtSubmit - parsed, 0)),
        excess: excessAtSubmit > 0.01 ? fmtNow(excessAtSubmit) : null,
      })
      router.refresh()
    } finally {
      setSubmitting(false)
    }
  }

  const selectedAccount = accounts.find((a) => a.id === accountId) ?? accounts[0]
  const parsedAmount = parseMoneyInput(amount)
  const amt = parsedAmount ?? 0
  const owedNow = owed[currency] ?? 0
  const remaining = Math.max(owedNow - amt, 0)
  // Overpayment: paying more than the debt settles it and leaves the partner
  // owing the excess back. Surfaced in the preview + the "sent" state so the
  // flip is explicit, never a silent $0.
  const excess = Math.max(amt - owedNow, 0)
  const accBal = selectedAccount?.balances[currency] ?? 0
  const accAfter = accBal - amt
  const negative =
    selectedAccount && amt > 0 ? checkNegativeBalance(accBal, amt) : null

  const fmt = (n: number) => (currency === 'ARS' ? formatARS(n) : formatUSD(n))
  const fmtSigned = (n: number) => (n < 0 ? `−${fmt(Math.abs(n))}` : fmt(n))
  const half = Math.round((owedNow / 2) * 100) / 100

  const yesterday = (() => {
    const d = getTodayAR()
    d.setDate(d.getDate() - 1)
    return formatDateISO(d)
  })()
  // Hoy / Ayer, same quick chips as the movement form. Ayer is left out when it
  // falls before the user's signup — the picker's own floor.
  const dateChips = [
    { label: tTx('form.date_today'), value: todayISO() },
    { label: tTx('form.date_yesterday'), value: yesterday },
  ].filter((o) => !appStartDate || o.value >= appStartDate)

  const chipCls = (on: boolean) =>
    `rounded-xl border px-3 py-1.5 text-center text-[13px] font-extrabold transition-colors ${
      on ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-border bg-card text-text-muted hover:bg-card-hover'
    }`
  // Label and control share a row; on desktop a fixed label width keeps the
  // controls aligned.
  // On a phone the label takes its natural width: a fixed column leaves too
  // little room for the account's balance and for the date + Hoy/Ayer.
  const rowLabelCls = isMobile ? 'shrink-0' : 'w-24 shrink-0'

  // Drawer: scrollable body + fixed footer, spacing copied from the movement
  // drawer (py-5 / gap-4, tighter on a phone). Page: one plain column.
  const shell = (body: ReactNode, footer: ReactNode) =>
    inDrawer ? (
      <>
        <div className={`min-h-0 flex-1 overflow-y-auto px-5 sm:px-7 ${isMobile ? 'py-3' : 'py-5'}`}>
          <div className={`flex flex-col ${isMobile ? 'gap-2.5' : 'gap-4'}`}>{body}</div>
        </div>
        <footer className="shrink-0 border-t border-border bg-card px-5 py-4 sm:px-7">{footer}</footer>
      </>
    ) : (
      <div className="flex flex-col gap-4">
        {body}
        {footer}
      </div>
    )

  if (sent) {
    return (
      <div className={inDrawer ? 'flex min-h-0 flex-1 flex-col' : undefined}>
        {shell(
          <>
            <Card className="flex items-start gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-warning-soft text-warning-deep">
                <Clock size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-extrabold text-text">{t('settle.sent_title', { amount: sent.amount })}</p>
                <p className="mt-0.5 text-[12.5px] font-medium text-text-muted">
                  {t('settle.sent_waiting', { name: partner })}
                </p>
              </div>
            </Card>
            <p className="text-xs leading-relaxed text-text-muted">
              {sent.excess
                ? t('settle.sent_note_overpaid', { name: partner, amount: sent.excess })
                : t('settle.sent_note', { name: partner, balance: sent.balance })}
            </p>
          </>,
          <Button type="button" onPress={onDone ?? (() => router.push('/shared'))}>
            {t('settle.sent_done')}
          </Button>,
        )}
      </div>
    )
  }

  const body = (
    <>
      {currencies.length > 1 && (
        <Segmented
          value={currency}
          onValueChange={(c) => onCurrencyChange(c as BalanceCurrency)}
          ariaLabel={t('settle.currency_label')}
          options={currencies.map((c) => ({ value: c, label: c }))}
          size="sm"
        />
      )}

      {/* monto protagonista — el número grande ES el input (editable) */}
      <div className="text-center">
        {/* On a phone the Total chip already shows the debt; dropping the line
            gives the amount room. */}
        {!isMobile && (
          <p className="text-[12.5px] font-semibold text-text-muted">
            {t('settle.you_owe_total', { amount: fmt(owedNow), name: partner })}
          </p>
        )}
        <div className="mt-1 flex items-center justify-center gap-1">
          <span className="text-[22px] font-black text-text-soft sm:text-[28px]">{CURRENCY_SYMBOL[currency]}</span>
          <MoneyAmountInput
            value={amount}
            onChange={setAmount}
            aria-label={t('settle.amount_label')}
            className="w-full max-w-[240px] bg-transparent text-center text-[32px] font-black leading-none tracking-tight tabular-nums text-text outline-none sm:text-[42px]"
          />
          <MoneyCalculatorPopover seed={amount} onResult={setAmount} className="shrink-0" />
        </div>
      </div>

      {/* Quick amounts — one line per chip */}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setAmount(String(owedNow))} className={chipCls(amt === owedNow)}>
          {t('settle.quick_total')} <span className="font-bold opacity-70">· {fmt(owedNow)}</span>
        </button>
        <button type="button" onClick={() => setAmount(String(half))} className={chipCls(amt === half)}>
          {t('settle.quick_half')} <span className="font-bold opacity-70">· {fmt(half)}</span>
        </button>
      </div>

      {/* Pay from — account picker with its balance, on its label's row */}
      <div className="flex items-center gap-3">
        <Label className={rowLabelCls}>{t('settle.pay_from')}</Label>
        <div className="relative min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className={`flex w-full items-center gap-2.5 rounded-xl border bg-card px-3 py-2 text-left transition-colors ${
              pickerOpen ? 'border-emerald-500' : 'border-border'
            }`}
          >
            {selectedAccount && <AccountAvatar {...selectedAccount.avatar} size="sm" />}
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-text">
                {selectedAccount ? accountPrimaryName(selectedAccount) : '—'}
              </span>
              <span className="block truncate text-[11.5px] font-semibold text-text-muted">
                {fmt(accBal)}
              </span>
            </span>
            <ChevronDown size={16} className={`ml-auto shrink-0 text-text-muted transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>
          {pickerOpen && (
            <div className="absolute inset-x-0 top-[calc(100%+6px)] z-10 rounded-xl border border-border bg-card p-1.5 shadow-[0_18px_44px_-16px_rgba(11,26,43,0.45)]">
              {accounts.map((a) => {
                const secondary = accountSecondaryName(a)
                const sel = a.id === accountId
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setAccountId(a.id)
                      setPickerOpen(false)
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${sel ? 'bg-emerald-50' : 'hover:bg-state-hover'}`}
                  >
                    <AccountAvatar {...a.avatar} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-text">{accountPrimaryName(a)}</span>
                      {secondary && <span className="block truncate text-[11.5px] font-semibold text-text-muted">{secondary}</span>}
                    </span>
                    <span className="ml-auto shrink-0 text-[13px] font-extrabold tabular-nums text-text">{fmt(a.balances[currency])}</span>
                    {sel && <Check size={16} className="shrink-0 text-emerald-600" />}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Date — on its label's row, with Today / Yesterday as in the movement form */}
      <div className="flex items-center gap-3">
        <Label className={rowLabelCls}>{t('settle.date_label')}</Label>
        {/* Calendar and Hoy/Ayer together, pushed to the right edge. */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <DatePicker
            value={date}
            onChange={setDate}
            min={appStartDate ?? undefined}
            modal={inDrawer}
            compact={isMobile}
            className="w-auto"
          />
          {dateChips.map((o) => {
            const active = date === o.value
            return (
              <button
                key={o.value}
                type="button"
                onClick={() => setDate(o.value)}
                className={`rounded-[8px] px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  active ? 'bg-navy text-white' : 'border border-border text-text-muted'
                }`}
              >
                {o.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* qué pasa al pagar — dos cards (cuenta + deuda), antes→después */}
      {amt > 0 && selectedAccount && (
        <div className="flex flex-col gap-2">
          <Label>{t('settle.what_happens')}</Label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
            <div className="rounded-[14px] border-[1.5px] border-border px-2 py-3 text-center sm:p-3.5">
              <p className="truncate text-[11px] font-bold text-text-muted">{accountPrimaryName(selectedAccount)}</p>
              <p className="mt-1 text-[15px] font-extrabold tabular-nums text-text-soft line-through">{fmt(accBal)}</p>
              <p className={`mt-0.5 whitespace-nowrap text-[18px] font-extrabold tracking-tight tabular-nums sm:text-[20px] ${accAfter < 0 ? 'text-[#C2705C]' : 'text-text'}`}>
                {fmtSigned(accAfter)}
              </p>
            </div>
            <ArrowRight size={20} className="shrink-0 text-text-soft" />
            <div className="rounded-[14px] border-[1.5px] border-border px-2 py-3 text-center sm:p-3.5">
              <p className="truncate text-[11px] font-bold text-text-muted">{t('settle.debt_with', { name: partner })}</p>
              <p className="mt-1 text-[15px] font-extrabold tabular-nums text-text-soft line-through">{fmt(owedNow)}</p>
              <p className={`mt-0.5 whitespace-nowrap text-[18px] font-extrabold tracking-tight tabular-nums sm:text-[20px] ${remaining < 0.01 ? 'text-income' : 'text-text'}`}>
                {fmt(remaining)}
              </p>
            </div>
          </div>
        </div>
      )}

      {negative?.negative && <NegativeBalanceNotice projected={negative.projected} currency={currency} />}

      {/* Only when it says something the debt card doesn't: a remainder, or the
          flip when paying more. Settled, the green $0 already says it. */}
      {amt > 0 && (excess > 0.01 || remaining >= 0.01) && (
        <div className="flex items-center gap-2 rounded-xl bg-slate-soft px-3 py-2 text-[13px] font-semibold text-slate">
          <Check size={16} className="shrink-0" />
          <span>
            {excess > 0.01
              ? t('settle.after_overpaid', { name: partner, amount: fmt(excess) })
              : t('settle.after_remaining', { name: partner, amount: fmt(remaining) })}
          </span>
        </div>
      )}

      <p className="text-xs leading-relaxed text-text-muted">{t('settle.receiver_info', { name: partner })}</p>
    </>
  )

  const footer = (
    <>
      {error && (
        <Alert variant="error" className="mb-3">
          {error}
        </Alert>
      )}
      {/* Pay only, like the movement drawer's footer: the header's X closes,
          and a Cancel beside it leaves no room for «Pagar US$ … a …» on a phone. */}
      <Button type="submit" loading={submitting} disabled={!accountId || amt <= 0}>
        <Send size={16} /> {t('settle.pay_to', { amount: fmt(amt), name: partner })}
      </Button>
    </>
  )

  return (
    <form onSubmit={handleSubmit} className={inDrawer ? 'flex min-h-0 flex-1 flex-col' : undefined} noValidate>
      {shell(body, footer)}
    </form>
  )
}
