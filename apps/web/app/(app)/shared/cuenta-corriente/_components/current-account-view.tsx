'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { CalendarDays, ChevronRight, Clock } from 'lucide-react'
import type { BalanceCurrency, MonthlyAccount } from '@grana/money-logic'
import {
  directionOf,
  firstNameOf,
  initialOf,
  monthNameOf,
  monthTitleOf,
  type BalanceDirection,
  type CurrentAccountData,
} from '@grana/shared'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { cn } from '@/lib/utils'
import { fmtMoney } from '../../_components/money'
import { SettleDrawer } from '../../settle/_components/settle-drawer'
import type { SettleAccount } from '../../settle/_components/settle-form'
import { CloseSummary, CurrencyToggle, Face, MonthRows, type People } from './account-parts'

export type SettleProps = {
  accounts: SettleAccount[]
  appStartDate: string | null
}

/** The people of the household, from the user's point of view. */
export const peopleOf = (data: CurrentAccountData, youLabel: string): People => {
  const partnerId = Object.keys(data.nameById).find((id) => id !== data.memberAId) ?? ''
  const partnerName = firstNameOf(data.nameById[partnerId] ?? data.partnerName)
  const youName = firstNameOf(data.nameById[data.memberAId])
  return {
    youId: data.memberAId,
    youName: youLabel,
    partnerName,
    youInitial: initialOf(youName || youLabel),
    partnerInitial: initialOf(partnerName),
  }
}

// ── The balance of today ─────────────────────────────────────────────────────

const ArrowTip = ({ className }: { className: string }) => (
  <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden className={cn('shrink-0', className)}>
    <path d="M0 0 L10 6 L0 12 Z" fill="currentColor" />
  </svg>
)

const Person = ({ you, people, size }: { you: boolean; people: People; size: number }) => (
  <span className="flex shrink-0 flex-col items-center gap-1" style={{ width: size + 16 }}>
    <Face you={you} letter={you ? people.youInitial : people.partnerInitial} size={size} />
    <span className="text-[12px] font-semibold text-text-muted md:text-[14px] md:font-bold md:text-text">
      {you ? people.youName : people.partnerName}
    </span>
  </span>
)

const lineTone = (d: BalanceDirection) => (d === 'owed' ? 'bg-emerald' : d === 'owe' ? 'bg-terracotta' : 'bg-border')
const tipTone = (d: BalanceDirection) => (d === 'owed' ? 'text-emerald' : 'text-terracotta')

/** Phone: two faces joined by an arrow from who owes to who is owed. */
const FlowCompact = ({ dir, people }: { dir: BalanceDirection; people: People }) => {
  const leftIsYou = dir !== 'owed'
  return (
    <div className="flex w-full items-center gap-2">
      <Person you={leftIsYou} people={people} size={44} />
      <span className="flex flex-1 items-center pb-5">
        {dir === 'settled' ? (
          <>
            <span className="h-[3px] flex-1 bg-border" />
            <span className="mx-1.5 grid size-7 place-items-center rounded-full bg-border-soft text-[17px] font-extrabold text-text-muted">
              =
            </span>
            <span className="h-[3px] flex-1 bg-border" />
          </>
        ) : (
          <>
            <span className={cn('h-[3px] flex-1 rounded-sm', lineTone(dir))} />
            <ArrowTip className={tipTone(dir)} />
          </>
        )}
      </span>
      <Person you={!leftIsYou} people={people} size={44} />
    </div>
  )
}

/** Desktop: the faces at the ends and the amount travelling on the arrow. */
const FlowWide = ({
  dir,
  people,
  amount,
  label,
}: {
  dir: BalanceDirection
  people: People
  amount: string
  label: string
}) => {
  const leftIsYou = dir !== 'owed'
  const dot = <span className={cn('size-2.5 shrink-0 rounded-full', lineTone(dir))} />
  const seg = <span className={cn('h-[3px] flex-1 rounded-sm', lineTone(dir))} />
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <Person you={leftIsYou} people={people} size={52} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pb-[22px]">
        <span className="text-center text-[14px] font-bold text-text-muted">{label}</span>
        <div className="flex items-center">
          {dot}
          {seg}
          <span
            className={cn(
              'px-[18px] text-[34px] font-extrabold leading-[1.15] tracking-[-0.02em] tabular-nums whitespace-nowrap',
              dir === 'settled' ? 'text-text-muted' : 'text-text',
            )}
          >
            {amount}
          </span>
          {seg}
          {dir === 'settled' ? dot : <ArrowTip className={cn('size-3.5', tipTone(dir))} />}
        </div>
      </div>
      <Person you={!leftIsYou} people={people} size={52} />
    </div>
  )
}

const Note = ({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) => (
  <p className="flex items-center gap-2 rounded-[10px] bg-warning-bg px-2.5 py-2 text-[12.5px] font-semibold text-warning-deep">
    {icon}
    <span>{children}</span>
  </p>
)

const BalanceHero = ({
  data,
  currency,
  people,
  settle,
}: {
  data: CurrentAccountData
  currency: BalanceCurrency
  people: People
  settle: SettleProps
}) => {
  const t = useTranslations('shared.cuenta_corriente')
  const locale = useLocale()
  const current = data.months[currency][0]
  const forA = current?.closingForA ?? 0
  const dir = directionOf(forA)
  const name = people.partnerName
  const amount = fmtMoney(Math.abs(forA), currency)
  const sentence = dir === 'owed' ? t('hoy_owed', { name }) : dir === 'owe' ? t('hoy_owe', { name }) : t('hoy_settled')

  // A payment still waiting for its confirmation, said under the balance.
  const pending = data.months[currency].flatMap((m) => m.payments).find((p) => p.state === 'pending')
  const pendingNote = pending
    ? pending.payerId === people.youId
      ? t('pending_note_yours', { amount: fmtMoney(Math.abs(pending.amountForA), currency), name })
      : t('pending_note_theirs', { amount: fmtMoney(Math.abs(pending.amountForA), currency), name })
    : null

  const next = data.nextChange[currency]
  const nextNote = next
    ? (() => {
        const nd = directionOf(next.cumulativeForA)
        const outcome =
          nd === 'owed'
            ? t('next_owed', { name, amount: fmtMoney(Math.abs(next.cumulativeForA), currency) })
            : nd === 'owe'
              ? t('next_owe', { name, amount: fmtMoney(Math.abs(next.cumulativeForA), currency) })
              : t('next_settled')
        const month = monthNameOf(next.month, locale)
        return next.labels.length === 1
          ? t('next_one', { month, label: next.labels[0], outcome })
          : t('next_many', { month, count: next.labels.length, outcome })
      })()
    : null

  const owed = dir === 'owe' ? { [currency]: Math.abs(forA) } : {}
  const payButton = (className: string) => (
    <SettleDrawer
      owed={owed}
      accounts={settle.accounts}
      partnerName={name}
      appStartDate={settle.appStartDate}
      triggerClassName={className}
      triggerLabel={t('pay_to', { name })}
    />
  )

  const notes = (
    <>
      {pendingNote && <Note icon={<Clock size={14} className="shrink-0" aria-hidden />}>{pendingNote}</Note>}
      {nextNote && <Note icon={<CalendarDays size={14} className="shrink-0" aria-hidden />}>{nextNote}</Note>}
    </>
  )

  return (
    <>
      {/* Phone */}
      <Card className="flex flex-col gap-3 rounded-[18px] px-5 py-4 md:hidden">
        <div className="flex flex-col items-center gap-0.5 text-center">
          {dir === 'settled' ? (
            <span className="text-[20px] font-extrabold text-text">{sentence}</span>
          ) : (
            <>
              <span className="text-[15px] font-bold text-text">{sentence}</span>
              <span className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] tabular-nums text-text">
                {amount}
              </span>
            </>
          )}
        </div>
        <FlowCompact dir={dir} people={people} />
        {pendingNote && <Note icon={<Clock size={14} className="shrink-0" aria-hidden />}>{pendingNote}</Note>}
        {dir === 'owe' && payButton('w-full justify-center')}
      </Card>
      {nextNote && (
        <div className="md:hidden">
          <Note icon={<CalendarDays size={14} className="shrink-0" aria-hidden />}>{nextNote}</Note>
        </div>
      )}

      {/* Desktop */}
      <Card className="hidden flex-col gap-3 rounded-[20px] px-7 py-[18px] md:flex">
        <div className="flex items-center">
          <FlowWide
            dir={dir}
            people={people}
            amount={dir === 'settled' ? fmtMoney(0, currency) : amount}
            label={dir === 'owed' ? t('flow_owed') : dir === 'owe' ? t('flow_owe') : t('hoy_settled')}
          />
          {dir === 'owe' && (
            <div className="ml-4 flex items-center self-stretch border-l border-border-soft pl-7">
              {payButton('w-auto px-6')}
            </div>
          )}
        </div>
        {notes}
      </Card>
    </>
  )
}

// ── «¿De dónde sale?» ────────────────────────────────────────────────────────

/** Closed months the desktop strip shows before «Ver todos». */
const STRIP_MONTHS = 3

const WhereFrom = ({
  data,
  currency,
  people,
}: {
  data: CurrentAccountData
  currency: BalanceCurrency
  people: People
}) => {
  const t = useTranslations('shared.cuenta_corriente')
  const locale = useLocale()
  const months = data.months[currency]
  const [selected, setSelected] = useState(0)
  const index = Math.min(selected, months.length - 1)
  const month: MonthlyAccount | undefined = months[index]
  if (!month) return null
  const isCurrent = index === 0

  return (
    <Card className="flex flex-col gap-2 rounded-[18px] p-4 md:rounded-[20px] md:p-[18px]">
      <div className="flex items-baseline justify-between gap-3 px-0.5 pb-1">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[17px] font-extrabold text-text">
            {isCurrent ? t('where_title') : monthTitleOf(month.month, locale)}
          </h2>
          {isCurrent && (
            <span className="hidden text-[12.5px] font-semibold text-text-muted md:inline">
              {t('where_sub', { month: monthNameOf(month.month, locale) })}
            </span>
          )}
        </div>
        {months.length > 1 && (
          <Link
            href={`/shared/cuenta-corriente/meses?currency=${currency}`}
            className="inline-flex items-center gap-0.5 text-[13px] font-bold text-slate hover:underline md:hidden"
          >
            {t('previous_months')}
            <ChevronRight size={14} aria-hidden />
          </Link>
        )}
      </div>
      <MonthRows month={month} currency={currency} people={people} isCurrent={isCurrent} />

      {months.length > 1 && (
        <div className="mt-1.5 hidden flex-wrap items-center gap-2 border-t border-border-soft pt-3 md:flex">
          <span className="mr-1 text-[12.5px] font-semibold text-text-muted">{t('previous_months')}</span>
          {months.slice(0, STRIP_MONTHS + 1).map((m, i) => (
            <button
              key={m.month}
              type="button"
              aria-pressed={i === index}
              onClick={() => setSelected(i)}
              className={cn(
                'inline-flex items-baseline gap-2 rounded-full border px-3 py-1.5 transition-colors',
                i === index ? 'border-navy bg-page' : 'border-border bg-card hover:bg-page',
              )}
            >
              <span className="text-[13px] font-bold text-text">{monthTitleOf(m.month, locale)}</span>
              {i > 0 && <CloseSummary month={m} currency={currency} people={people} />}
            </button>
          ))}
          {months.length > STRIP_MONTHS + 1 && (
            <Link
              href={`/shared/cuenta-corriente/meses?currency=${currency}`}
              className="inline-flex items-center gap-0.5 text-[13px] font-bold text-slate hover:underline"
            >
              {t('see_all')}
              <ChevronRight size={14} aria-hidden />
            </Link>
          )}
        </div>
      )}
    </Card>
  )
}

// ── The screen ───────────────────────────────────────────────────────────────

export function CurrentAccountView({ data, settle }: { data: CurrentAccountData; settle: SettleProps }) {
  const t = useTranslations('shared')
  const [currency, setCurrency] = useState<BalanceCurrency>(data.initialCurrency)
  const people = peopleOf(data, t('cuenta_corriente.you'))

  return (
    <div className="flex flex-col gap-2.5 md:gap-3">
      <PageHeader
        title={t('cuenta_corriente.title')}
        backLink={{ href: '/shared', label: t('title') }}
        actions={<CurrencyToggle value={currency} onChange={setCurrency} />}
      />
      <BalanceHero data={data} currency={currency} people={people} settle={settle} />
      <WhereFrom key={currency} data={data} currency={currency} people={people} />
    </div>
  )
}
