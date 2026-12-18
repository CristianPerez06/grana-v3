'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { CalendarDays, ChevronDown, ChevronRight, Clock, Undo2 } from 'lucide-react'
import type { BalanceCurrency, MonthlyAccount, MonthlyItem, MonthlyPayment } from '@grana/money-logic'
import {
  dayMonthShortOf,
  directionOf,
  monthEndShortOf,
  monthNameOf,
  rememberAccountReturn,
  type AccountList,
  type BalanceDirection,
} from '@grana/shared'
import { deleteSettlement } from '@/app/_actions/shared'
import { cn } from '@/lib/utils'
import { fmtMoney } from '../../_components/money'

// Pieces of «Las cuentas entre ustedes» shared by the screen and «Meses
// anteriores». Colours are Grana's: the user is `slate`, the other member
// `plum`; what favours the user is emerald with +, what goes against them is
// terracotta with −, payments between them are neutral.

export type People = {
  youId: string
  youName: string
  partnerName: string
  youInitial: string
  partnerInitial: string
}

/** A member's face: a rounded square with the initial. */
export const Face = ({ you, letter, size }: { you: boolean; letter: string; size: number }) => (
  <span
    aria-hidden
    className={cn('grid shrink-0 place-items-center font-extrabold text-white', you ? 'bg-slate' : 'bg-plum')}
    style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), fontSize: Math.round(size * 0.4) }}
  >
    {letter}
  </span>
)

/** "+ $43.000" / "− $12.000". */
export const signedMoney = (n: number, currency: BalanceCurrency): string =>
  `${n < 0 ? '−' : '+'} ${fmtMoney(Math.abs(n), currency)}`

const toneOf = (n: number) =>
  Math.abs(n) < 0.01 ? 'text-text' : n > 0 ? 'text-emerald-deep' : 'text-terracotta-deep'

// ── Rows ─────────────────────────────────────────────────────────────────────

/** Where the movement detail's «Volver» leads back to (see `backFor`). */
export type AccountFrom = 'shared' | 'shared-months'

/** A row that unfolds the movements behind its amount. */
type Expand = { open: boolean; onToggle: () => void }

const Row = ({
  icon,
  title,
  sub,
  amount,
  className,
  titleClass,
  amountClass,
  subExtra,
  expand,
  children,
}: {
  icon: React.ReactNode
  title: string
  sub?: string
  /** Rendered after `sub`, on its line (an inline action). */
  subExtra?: React.ReactNode
  amount: string
  className?: string
  titleClass?: string
  amountClass?: string
  expand?: Expand
  children?: React.ReactNode
}) => {
  const head = (
    <>
      <span className="flex w-[26px] shrink-0 items-center">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-baseline md:gap-2">
        <span className={cn('truncate text-[14px] font-bold', titleClass ?? 'text-text')}>{title}</span>
        {(sub || subExtra) && (
          <span className="flex min-w-0 items-baseline gap-2">
            {sub &&
              (expand ? (
                // Reads as the thing to tap: the count that the list unfolds.
                <span className="inline-flex min-w-0 items-center gap-0.5 text-[12px] font-bold text-slate">
                  <span className="truncate">{sub}</span>
                  <ChevronDown
                    size={13}
                    aria-hidden
                    className={cn('shrink-0 transition-transform', expand.open && 'rotate-180')}
                  />
                </span>
              ) : (
                <span className="truncate text-[12px] font-medium text-text-muted">{sub}</span>
              ))}
            {subExtra}
          </span>
        )}
      </span>
      <span className={cn('shrink-0 text-[14.5px] font-extrabold tabular-nums', amountClass)}>{amount}</span>
    </>
  )
  return (
    <li className={cn('flex flex-col gap-1.5 rounded-xl px-3 py-2', className)}>
      {expand ? (
        <button
          type="button"
          aria-expanded={expand.open}
          onClick={expand.onToggle}
          className="flex w-full items-center gap-2.5 text-left"
        >
          {head}
        </button>
      ) : (
        <div className="flex items-center gap-2.5">{head}</div>
      )}
      {children}
    </li>
  )
}

/**
 * The movements behind a row, as the account counted them: same items, so the
 * lines add up to the row. Each opens its movement; «Volver» comes back here.
 * `signed`: reimbursements can go either way, so each line carries its sign.
 */
const Breakdown = ({
  items,
  currency,
  signed,
  from,
  onLeave,
}: {
  items: MonthlyItem[]
  currency: BalanceCurrency
  signed: boolean
  from: AccountFrom
  /** Remembers the open list, so «Volver» finds it as it was left. */
  onLeave: () => void
}) => {
  const t = useTranslations('shared.cuenta_corriente')
  const locale = useLocale()
  return (
    <ul aria-label={t('breakdown_label')} className="mb-1 overflow-hidden rounded-[10px] bg-card">
      {items.map((it, i) => (
        <li key={it.id} className={cn(i > 0 && 'border-t border-border-soft')}>
          <Link
            href={`/activity/${it.id}?from=${from}`}
            onClick={onLeave}
            className="flex min-h-11 items-center gap-2.5 pr-2.5 pl-3 transition-colors hover:bg-page"
          >
            <span className="w-10 shrink-0 text-[12px] font-semibold tabular-nums text-text-muted md:w-[52px]">
              {dayMonthShortOf(it.date, locale)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-baseline md:gap-2">
              <span className="truncate text-[13px] font-semibold text-text">{it.label}</span>
              {it.installment && (
                <span className="text-[11.5px] font-medium text-text-muted md:text-[12px]">
                  {t('installment', it.installment)}
                </span>
              )}
            </span>
            <span
              className={cn(
                'shrink-0 text-[13px] font-bold tabular-nums',
                signed ? toneOf(it.amountForA) : 'text-text',
              )}
            >
              {signed ? signedMoney(it.amountForA, currency) : fmtMoney(Math.abs(it.amountForA), currency)}
            </span>
            <ChevronRight size={14} aria-hidden className="shrink-0 text-text-soft" />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The inline confirm for «Revertir» / «Cancelar pago». */
const PaymentAction = ({ payment }: { payment: MonthlyPayment }) => {
  const t = useTranslations('shared.cuenta_corriente')
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, start] = useTransition()
  const pending = payment.state === 'pending'
  const run = () =>
    start(async () => {
      const res = await deleteSettlement(payment.id)
      if (!res.ok) {
        setFailed(true)
        return
      }
      setConfirming(false)
      router.refresh()
    })

  if (!confirming)
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={cn(
          'inline-flex items-center gap-1 text-[12px] font-bold hover:underline',
          pending ? 'text-terracotta-deep' : 'text-slate',
        )}
      >
        {!pending && <Undo2 size={12} aria-hidden />}
        {pending ? t('cancel') : t('revert')}
      </button>
    )
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-[12px] font-bold">
      <span className="text-text-muted">{pending ? t('cancel_confirm') : t('revert_confirm')}</span>
      <button type="button" onClick={run} disabled={busy} className="text-terracotta-deep hover:underline disabled:opacity-50">
        {pending ? t('cancel_yes') : t('revert_yes')}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-text-muted hover:underline">
        {t('revert_no')}
      </button>
      {failed && <span className="text-terracotta-deep">{t('action_failed')}</span>}
    </span>
  )
}

const PairFaces = ({ fromYou, people }: { fromYou: boolean; people: People }) => (
  // Stacked, payer on top, so the icon column stays as narrow as one face.
  <span className="flex flex-col items-center" aria-hidden>
    <Face you={fromYou} letter={fromYou ? people.youInitial : people.partnerInitial} size={20} />
    <span className="-mt-1 rounded-[7px] ring-2 ring-card">
      <Face you={!fromYou} letter={fromYou ? people.partnerInitial : people.youInitial} size={20} />
    </span>
  </span>
)

const PaymentRow = ({ p, people, currency }: { p: MonthlyPayment; people: People; currency: BalanceCurrency }) => {
  const t = useTranslations('shared.cuenta_corriente')
  const locale = useLocale()
  const fromYou = p.payerId === people.youId
  const title = fromYou ? t('you_paid_them', { name: people.partnerName }) : t('paid_you', { name: people.partnerName })
  const day = dayMonthShortOf(p.date, locale)

  if (p.state === 'contra') {
    return (
      <Row
        icon={<Undo2 size={18} className="text-text-muted" aria-hidden />}
        title={t('contra_row', { date: p.reversesDate ? dayMonthShortOf(p.reversesDate, locale) : '' })}
        sub={day}
        amount={signedMoney(p.amountForA, currency)}
        className="bg-border-soft"
        amountClass="text-text"
      />
    )
  }

  if (p.reversal) {
    return (
      <li className="flex flex-col gap-1.5 rounded-xl bg-border-soft px-3 py-2">
        <div className="flex items-center gap-2.5 opacity-70">
          <span className="flex w-[26px] shrink-0 items-center">
            <PairFaces fromYou={fromYou} people={people} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col md:flex-row md:items-baseline md:gap-2">
            <span className="truncate text-[14px] font-bold text-text line-through">{title}</span>
            <span className="truncate text-[12px] font-medium text-text-muted">{day}</span>
          </div>
          <span className="shrink-0 text-[14.5px] font-extrabold tabular-nums text-text line-through">
            {signedMoney(p.amountForA, currency)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="flex w-[26px] shrink-0 items-center justify-center">
            <Undo2 size={16} className="text-text-muted" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-text-muted">
            {t('reversed_same', { date: dayMonthShortOf(p.reversal.date, locale) })}
          </span>
          <span className="shrink-0 text-[13px] font-bold tabular-nums text-text-muted">
            {signedMoney(p.reversal.amountForA, currency)}
          </span>
        </div>
      </li>
    )
  }

  const pending = p.state === 'pending'
  const canAct = p.state === 'completed' || pending
  return (
    <Row
      icon={<PairFaces fromYou={fromYou} people={people} />}
      title={title}
      sub={p.reversedOn ? `${day} · ${t('reversed_later', { date: dayMonthShortOf(p.reversedOn, locale) })}` : day}
      amount={signedMoney(p.amountForA, currency)}
      className={pending ? 'border-2 border-dashed border-warning bg-card' : 'bg-border-soft'}
      amountClass={pending ? 'text-text-muted' : 'text-text'}
      subExtra={canAct ? <PaymentAction payment={p} /> : undefined}
    >
      {pending && (
        <div className="flex items-center gap-2 pl-[36px]">
          {pending ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-bg px-2 py-0.5 text-[11.5px] font-bold text-warning-deep">
              <Clock size={12} aria-hidden />
              {fromYou ? t('pending_chip_yours', { name: people.partnerName }) : t('pending_chip_theirs')}
            </span>
          ) : null}
        </div>
      )}
    </Row>
  )
}

/** The "=" row: what the account adds up to. */
const EqualsRow = ({ sentence, amount, direction }: { sentence: string; amount: string; direction: BalanceDirection }) => (
  <li className="mt-1 flex items-center gap-2.5 border-t-2 border-dashed border-border px-3 pt-3.5 pb-1">
    <span className="flex w-[26px] shrink-0 items-center">
      <span
        aria-hidden
        className={cn(
          'grid size-[26px] place-items-center rounded-lg text-[15px] font-extrabold text-white',
          direction === 'owed' ? 'bg-emerald' : direction === 'owe' ? 'bg-terracotta' : 'bg-text-soft',
        )}
      >
        =
      </span>
    </span>
    <span className="min-w-0 flex-1 text-[14.5px] font-extrabold text-text">{sentence}</span>
    <span className="shrink-0 text-[16px] font-extrabold tabular-nums text-text">{amount}</span>
  </li>
)

/**
 * One month's account: «Al 1», who paid, reimbursements, each payment, and the
 * "=" row. `isCurrent` says whether the "=" is today or the month's close.
 */
export const MonthRows = ({
  month,
  currency,
  people,
  isCurrent,
  initialOpen = null,
}: {
  month: MonthlyAccount
  currency: BalanceCurrency
  people: People
  isCurrent: boolean
  /** The list that was open when a line was opened, back from its detail. */
  initialOpen?: AccountList | null
}) => {
  const t = useTranslations('shared.cuenta_corriente')
  const locale = useLocale()
  // One list open at a time. Lives here: a folded month unmounts its rows, and
  // the screen remounts them on a currency change, so both fold the list.
  const [open, setOpen] = useState<AccountList | null>(initialOpen)
  const expand = (key: AccountList): Expand => ({
    open: open === key,
    onToggle: () => setOpen(open === key ? null : key),
  })
  const from: AccountFrom = isCurrent ? 'shared' : 'shared-months'
  const leave = (list: AccountList) => () =>
    rememberAccountReturn({ screen: isCurrent ? 'current' : 'months', currency, month: month.month, list })
  const openDir = directionOf(month.openingForA)
  const closeDir = directionOf(month.closingForA)
  const name = people.partnerName
  const closeAmount = fmtMoney(Math.abs(month.closingForA), currency)

  const sentence = isCurrent
    ? closeDir === 'owed'
      ? t('hoy_owed', { name })
      : closeDir === 'owe'
        ? t('hoy_owe', { name })
        : t('hoy_settled')
    : (() => {
        const date = monthEndShortOf(month.month, locale)
        return closeDir === 'owed'
          ? t('close_owed', { date, name })
          : closeDir === 'owe'
            ? t('close_owe', { date, name })
            : t('close_settled', { date })
      })()

  return (
    <ul className="flex flex-col gap-1.5">
      {openDir !== 'settled' && (
        <Row
          icon={<CalendarDays size={20} className="text-text-muted" aria-hidden />}
          // The direction leads, in its colour, like every other row: read as a
          // plain «Al 1» date it was taken for a positive amount in QA.
          title={openDir === 'owed' ? t('opening_owed', { name }) : t('opening_owe', { name })}
          sub={t('opening', { month: monthNameOf(month.month, locale) })}
          amount={signedMoney(month.openingForA, currency)}
          className={openDir === 'owed' ? 'bg-emerald-bg' : 'bg-terracotta-soft'}
          titleClass={toneOf(month.openingForA)}
          amountClass={toneOf(month.openingForA)}
        />
      )}
      {month.youPaid.count > 0 && (
        <Row
          icon={<Face you letter={people.youInitial} size={26} />}
          title={t('you_paid')}
          sub={t('you_paid_sub', { name, count: month.youPaid.count })}
          amount={signedMoney(month.youPaid.amountForA, currency)}
          className="bg-emerald-bg"
          titleClass="text-emerald-deep"
          amountClass="text-emerald-deep"
          expand={expand('you')}
        >
          {open === 'you' && <Breakdown items={month.youPaid.items} currency={currency} signed={false} from={from} onLeave={leave('you')} />}
        </Row>
      )}
      {month.theyPaid.count > 0 && (
        <Row
          icon={<Face you={false} letter={people.partnerInitial} size={26} />}
          title={t('they_paid', { name })}
          sub={t('they_paid_sub', { count: month.theyPaid.count })}
          amount={signedMoney(month.theyPaid.amountForA, currency)}
          className="bg-terracotta-soft"
          titleClass="text-terracotta-deep"
          amountClass="text-terracotta-deep"
          expand={expand('they')}
        >
          {open === 'they' && <Breakdown items={month.theyPaid.items} currency={currency} signed={false} from={from} onLeave={leave('they')} />}
        </Row>
      )}
      {month.reimbursements.count > 0 && (
        <Row
          icon={<Undo2 size={18} className="text-text-muted" aria-hidden />}
          title={t('reimbursements')}
          sub={t('reimbursements_sub', { count: month.reimbursements.count })}
          amount={signedMoney(month.reimbursements.amountForA, currency)}
          className="bg-page"
          amountClass={toneOf(month.reimbursements.amountForA)}
          expand={expand('reimb')}
        >
          {open === 'reimb' && (
            <Breakdown items={month.reimbursements.items} currency={currency} signed from={from} onLeave={leave('reimb')} />
          )}
        </Row>
      )}
      {month.payments.map((p) => (
        <PaymentRow key={p.id} p={p} people={people} currency={currency} />
      ))}
      <EqualsRow sentence={sentence} amount={closeAmount} direction={closeDir} />
    </ul>
  )
}

/** "Ana te debía $43.000" — a closed month summed up in a chip or a fold. */
export const CloseSummary = ({
  month,
  currency,
  people,
}: {
  month: MonthlyAccount
  currency: BalanceCurrency
  people: People
}) => {
  const t = useTranslations('shared.cuenta_corriente')
  const dir = directionOf(month.closingForA)
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-[12.5px] font-medium text-text-muted">
        {dir === 'owed'
          ? t('chip_owed', { name: people.partnerName })
          : dir === 'owe'
            ? t('chip_owe')
            : t('chip_settled')}
      </span>
      <span
        className={cn(
          'text-[13px] font-extrabold tabular-nums',
          dir === 'owed' ? 'text-emerald-deep' : dir === 'owe' ? 'text-terracotta-deep' : 'text-text',
        )}
      >
        {fmtMoney(Math.abs(month.closingForA), currency)}
      </span>
    </span>
  )
}

/** Pesos / Dólares. Dark on the phone's navy header, light from `md` up. */
export const CurrencyToggle = ({
  value,
  onChange,
}: {
  value: BalanceCurrency
  onChange: (c: BalanceCurrency) => void
}) => {
  const t = useTranslations('shared.cuenta_corriente')
  const options: Array<[BalanceCurrency, string]> = [
    ['ARS', t('currency_ars')],
    ['USD', t('currency_usd')],
  ]
  return (
    <div
      role="group"
      aria-label={t('currency_label')}
      className="inline-flex gap-0.5 rounded-full bg-white/10 p-[3px] md:bg-border"
    >
      {options.map(([c, label]) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={cn(
            'min-h-8 rounded-full px-3 text-[12.5px] font-bold transition-colors',
            value === c
              ? 'bg-white text-navy md:shadow-sm'
              : 'text-white/60 hover:text-white md:text-text-muted md:hover:text-text',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
