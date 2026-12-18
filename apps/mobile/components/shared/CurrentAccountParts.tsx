import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ChevronDown, ChevronRight, Clock, Undo2 } from 'lucide-react-native'
import type { BalanceCurrency, MonthlyAccount, MonthlyItem, MonthlyPayment } from '@grana/money-logic'
import {
  dayMonthShortOf,
  directionOf,
  firstNameOf,
  initialOf,
  monthEndShortOf,
  monthNameOf,
  rememberAccountReturn,
  type AccountList,
  type BalanceDirection,
} from '@grana/shared'
import { deleteSettlement } from '../../lib/shared/mutators'
import { useLocale, useT } from '../../lib/locale-context'
import type { CurrentAccountData } from '../../lib/shared/queries'
import { fmtMoney } from './money'

// Pieces of «Las cuentas entre ustedes» shared by the screen and «Meses
// anteriores». Twin of the web's `account-parts.tsx`: the user is `slate`, the
// other member `plum`; what favours the user is emerald with +, what goes
// against them is terracotta with −, payments between them are neutral.

// Hex twins of the tokens for the lucide icons, which take a colour prop and
// not a class. Same values as `@grana/ui-tokens`.
const TEXT_MUTED = '#6B7683'
const TEXT_SOFT = '#8A94A3'
const SLATE = '#3A6B8A'
const WARNING_DEEP = '#B45309'

export type People = {
  youId: string
  youName: string
  partnerName: string
  youInitial: string
  partnerInitial: string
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

export const currentAccountQueryKey = ['shared', 'current-account'] as const

/** A member's face: a rounded square with the initial. */
export function Face({ you, letter, size }: { you: boolean; letter: string; size: number }) {
  return (
    <View
      className={`items-center justify-center ${you ? 'bg-slate' : 'bg-plum'}`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3) }}
    >
      <Text className="font-extrabold text-white" style={{ fontSize: Math.round(size * 0.4) }}>
        {letter}
      </Text>
    </View>
  )
}

/** "+ $43.000" / "− $12.000". */
export const signedMoney = (n: number, currency: BalanceCurrency): string =>
  `${n < 0 ? '−' : '+'} ${fmtMoney(Math.abs(n), currency)}`

const toneOf = (n: number) =>
  Math.abs(n) < 0.01 ? 'text-text' : n > 0 ? 'text-emerald-deep' : 'text-terracotta-deep'

/** Where the movement detail's «Volver» leads back to (see its `onBack`). */
export type AccountFrom = 'shared' | 'shared-months'

/** A row that unfolds the movements behind its amount. */
type Expand = { open: boolean; onToggle: () => void }

function Row({
  icon,
  title,
  sub,
  subExtra,
  amount,
  className,
  titleClass,
  amountClass,
  expand,
  children,
}: {
  icon: React.ReactNode
  title: string
  sub?: string
  subExtra?: React.ReactNode
  amount: string
  className?: string
  titleClass?: string
  amountClass?: string
  expand?: Expand
  children?: React.ReactNode
}) {
  const head = (
    <>
      <View className="w-[26px] flex-row items-center">{icon}</View>
      <View className="min-w-0 flex-1 flex-col">
        <Text numberOfLines={1} className={`text-[14px] font-bold ${titleClass ?? 'text-text'}`}>
          {title}
        </Text>
        {(sub || subExtra) && (
          <View className="flex-row items-center gap-2">
            {sub &&
              (expand ? (
                // Reads as the thing to tap: the count that the list unfolds.
                <View className="min-w-0 flex-row items-center gap-0.5">
                  <Text numberOfLines={1} className="text-[12px] font-bold text-slate">
                    {sub}
                  </Text>
                  <View style={expand.open ? { transform: [{ rotate: '180deg' }] } : undefined}>
                    <ChevronDown size={13} color={SLATE} />
                  </View>
                </View>
              ) : (
                <Text numberOfLines={1} className="text-[12px] font-medium text-text-muted">
                  {sub}
                </Text>
              ))}
            {subExtra}
          </View>
        )}
      </View>
      <Text className={`text-[14.5px] font-extrabold ${amountClass ?? 'text-text'}`}>{amount}</Text>
    </>
  )
  return (
    <View className={`flex-col gap-1.5 rounded-xl px-3 py-2 ${className ?? ''}`}>
      {expand ? (
        <Pressable
          onPress={expand.onToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: expand.open }}
          // The row is ~52px tall with its padding; the slop reaches the row's edges.
          hitSlop={8}
          className="flex-row items-center gap-2.5"
        >
          {head}
        </Pressable>
      ) : (
        <View className="flex-row items-center gap-2.5">{head}</View>
      )}
      {children}
    </View>
  )
}

/**
 * The movements behind a row, as the account counted them: same items, so the
 * lines add up to the row. Each opens its movement; «Volver» comes back here.
 * `signed`: reimbursements can go either way, so each line carries its sign.
 * Twin of the web's `Breakdown`.
 */
function Breakdown({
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
}) {
  const t = useT()
  const locale = useLocale()
  const router = useRouter()
  return (
    <View
      accessibilityLabel={t('shared.cuenta_corriente.breakdown_label')}
      className="mb-1 overflow-hidden rounded-[10px] bg-card"
    >
      {items.map((it, i) => (
        <Pressable
          key={it.id}
          onPress={() => {
            onLeave()
            router.push(`/activity/${it.id}?from=${from}`)
          }}
          accessibilityRole="link"
          className={`min-h-11 flex-row items-center gap-2.5 pl-3 pr-2.5 active:bg-page ${i > 0 ? 'border-t border-border-soft' : ''}`}
        >
          <Text className="w-10 text-[12px] font-semibold text-text-muted">{dayMonthShortOf(it.date, locale)}</Text>
          <View className="min-w-0 flex-1 flex-col">
            <Text numberOfLines={1} className="text-[13px] font-semibold text-text">
              {it.label}
            </Text>
            {it.installment && (
              <Text className="text-[11.5px] font-medium text-text-muted">
                {t('shared.cuenta_corriente.installment', it.installment)}
              </Text>
            )}
          </View>
          <Text className={`text-[13px] font-bold ${signed ? toneOf(it.amountForA) : 'text-text'}`}>
            {signed ? signedMoney(it.amountForA, currency) : fmtMoney(Math.abs(it.amountForA), currency)}
          </Text>
          <ChevronRight size={14} color={TEXT_SOFT} />
        </Pressable>
      ))}
    </View>
  )
}

/** The inline confirm for «Revertir» / «Cancelar pago». */
function PaymentAction({ payment }: { payment: MonthlyPayment }) {
  const t = useT()
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const pending = payment.state === 'pending'

  const run = async () => {
    setBusy(true)
    try {
      // `deleteSettlement` invalidates every `['shared', …]` read, so this
      // screen and the Hogar's debt card recompute together.
      const res = await deleteSettlement(queryClient, payment.id)
      if (!res.ok) setFailed(true)
      else setConfirming(false)
    } finally {
      setBusy(false)
    }
  }

  if (!confirming)
    return (
      // `hitSlop` gives the small text link its 44px target (web: none needed,
      // the pointer is precise) — the platform divergence the repo allows.
      <Pressable hitSlop={12} onPress={() => setConfirming(true)} className="flex-row items-center gap-1">
        {!pending && <Undo2 size={12} color="#3A6B8A" />}
        <Text className={`text-[12px] font-bold ${pending ? 'text-terracotta-deep' : 'text-slate'}`}>
          {pending ? t('shared.cuenta_corriente.cancel') : t('shared.cuenta_corriente.revert')}
        </Text>
      </Pressable>
    )
  return (
    <View className="flex-row flex-wrap items-center gap-2">
      <Text className="text-[12px] font-bold text-text-muted">
        {pending ? t('shared.cuenta_corriente.cancel_confirm') : t('shared.cuenta_corriente.revert_confirm')}
      </Text>
      <Pressable hitSlop={12} onPress={run} disabled={busy}>
        <Text className={`text-[12px] font-bold text-terracotta-deep ${busy ? 'opacity-50' : ''}`}>
          {pending ? t('shared.cuenta_corriente.cancel_yes') : t('shared.cuenta_corriente.revert_yes')}
        </Text>
      </Pressable>
      <Pressable hitSlop={12} onPress={() => setConfirming(false)}>
        <Text className="text-[12px] font-bold text-text-muted">{t('shared.cuenta_corriente.revert_no')}</Text>
      </Pressable>
      {failed && (
        <Text className="text-[12px] font-bold text-terracotta-deep">{t('shared.cuenta_corriente.action_failed')}</Text>
      )}
    </View>
  )
}

function PairFaces({ fromYou, people }: { fromYou: boolean; people: People }) {
  return (
    // Stacked, payer on top, so the icon column stays as narrow as one face.
    <View className="items-center">
      <Face you={fromYou} letter={fromYou ? people.youInitial : people.partnerInitial} size={20} />
      <View className="-mt-1 rounded-[7px] border-2 border-card">
        <Face you={!fromYou} letter={fromYou ? people.partnerInitial : people.youInitial} size={20} />
      </View>
    </View>
  )
}

function PaymentRow({ p, people, currency }: { p: MonthlyPayment; people: People; currency: BalanceCurrency }) {
  const t = useT()
  const locale = useLocale()
  const fromYou = p.payerId === people.youId
  const name = people.partnerName
  const title = fromYou
    ? t('shared.cuenta_corriente.you_paid_them', { name })
    : t('shared.cuenta_corriente.paid_you', { name })
  const day = dayMonthShortOf(p.date, locale)

  if (p.state === 'contra') {
    return (
      <Row
        icon={<Undo2 size={18} color={TEXT_MUTED} />}
        title={t('shared.cuenta_corriente.contra_row', {
          date: p.reversesDate ? dayMonthShortOf(p.reversesDate, locale) : '',
        })}
        sub={day}
        amount={signedMoney(p.amountForA, currency)}
        className="bg-border-soft"
      />
    )
  }

  if (p.reversal) {
    return (
      <View className="flex-col gap-1.5 rounded-xl bg-border-soft px-3 py-2">
        <View className="flex-row items-center gap-2.5 opacity-70">
          <View className="w-[26px] flex-row items-center">
            <PairFaces fromYou={fromYou} people={people} />
          </View>
          <View className="min-w-0 flex-1 flex-col">
            <Text numberOfLines={1} className="text-[14px] font-bold text-text line-through">
              {title}
            </Text>
            <Text className="text-[12px] font-medium text-text-muted">{day}</Text>
          </View>
          <Text className="text-[14.5px] font-extrabold text-text line-through">
            {signedMoney(p.amountForA, currency)}
          </Text>
        </View>
        <View className="flex-row items-center gap-2.5">
          <View className="w-[26px] items-center">
            <Undo2 size={16} color={TEXT_MUTED} />
          </View>
          <Text numberOfLines={1} className="min-w-0 flex-1 text-[12.5px] font-semibold text-text-muted">
            {t('shared.cuenta_corriente.reversed_same', { date: dayMonthShortOf(p.reversal.date, locale) })}
          </Text>
          <Text className="text-[13px] font-bold text-text-muted">{signedMoney(p.reversal.amountForA, currency)}</Text>
        </View>
      </View>
    )
  }

  const pending = p.state === 'pending'
  const canAct = p.state === 'completed' || pending
  return (
    <Row
      icon={<PairFaces fromYou={fromYou} people={people} />}
      title={title}
      sub={
        p.reversedOn
          ? `${day} · ${t('shared.cuenta_corriente.reversed_later', { date: dayMonthShortOf(p.reversedOn, locale) })}`
          : day
      }
      subExtra={canAct ? <PaymentAction payment={p} /> : undefined}
      amount={signedMoney(p.amountForA, currency)}
      className={pending ? 'border-2 border-dashed border-warning bg-card' : 'bg-border-soft'}
      amountClass={pending ? 'text-text-muted' : 'text-text'}
    >
      {pending && (
        <View className="flex-row pl-[36px]">
          <View className="flex-row items-center gap-1.5 rounded-full bg-warning-bg px-2 py-0.5">
            <Clock size={12} color={WARNING_DEEP} />
            <Text className="text-[11.5px] font-bold text-warning-deep">
              {fromYou
                ? t('shared.cuenta_corriente.pending_chip_yours', { name })
                : t('shared.cuenta_corriente.pending_chip_theirs')}
            </Text>
          </View>
        </View>
      )}
    </Row>
  )
}

function EqualsRow({ sentence, amount, direction }: { sentence: string; amount: string; direction: BalanceDirection }) {
  const bg = direction === 'owed' ? 'bg-emerald' : direction === 'owe' ? 'bg-terracotta' : 'bg-text-soft'
  return (
    <View className="mt-1 flex-row items-center gap-2.5 border-t-2 border-dashed border-border px-3 pb-1 pt-3.5">
      <View className="w-[26px] flex-row items-center">
        <View className={`h-[26px] w-[26px] items-center justify-center rounded-lg ${bg}`}>
          <Text className="text-[15px] font-extrabold text-white">=</Text>
        </View>
      </View>
      <Text className="min-w-0 flex-1 text-[14.5px] font-extrabold text-text">{sentence}</Text>
      <Text className="text-[16px] font-extrabold text-text">{amount}</Text>
    </View>
  )
}

/** One month's account: «Al 1», who paid, reimbursements, each payment, "=". */
export function MonthRows({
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
}) {
  const t = useT()
  const locale = useLocale()
  const k = (key: string, params?: Record<string, string | number>) => t(`shared.cuenta_corriente.${key}`, params)
  // One list open at a time. Lives here: a folded month unmounts its rows, and
  // the screens key them by currency, so both fold the list.
  const [open, setOpen] = useState<AccountList | null>(initialOpen)
  const expand = (key: AccountList): Expand => ({
    open: open === key,
    onToggle: () => setOpen(open === key ? null : key),
  })
  const from: AccountFrom = isCurrent ? 'shared' : 'shared-months'
  const leave = (list: AccountList) => () =>
    rememberAccountReturn({ screen: isCurrent ? 'current' : 'months', currency, month: month.month, list })
  const name = people.partnerName
  const openDir = directionOf(month.openingForA)
  const closeDir = directionOf(month.closingForA)
  const date = monthEndShortOf(month.month, locale)
  const sentence = isCurrent
    ? closeDir === 'owed'
      ? k('hoy_owed', { name })
      : closeDir === 'owe'
        ? k('hoy_owe', { name })
        : k('hoy_settled')
    : closeDir === 'owed'
      ? k('close_owed', { date, name })
      : closeDir === 'owe'
        ? k('close_owe', { date, name })
        : k('close_settled', { date })

  return (
    <View className="flex-col gap-1.5">
      {openDir !== 'settled' && (
        <Row
          icon={<CalendarDays size={20} color={TEXT_MUTED} />}
          // The direction leads, in its colour, like every other row: read as a
          // plain «Al 1» date it was taken for a positive amount in QA.
          title={openDir === 'owed' ? k('opening_owed', { name }) : k('opening_owe', { name })}
          sub={k('opening', { month: monthNameOf(month.month, locale) })}
          amount={signedMoney(month.openingForA, currency)}
          className={openDir === 'owed' ? 'bg-emerald-bg' : 'bg-terracotta-soft'}
          titleClass={toneOf(month.openingForA)}
          amountClass={toneOf(month.openingForA)}
        />
      )}
      {month.youPaid.count > 0 && (
        <Row
          icon={<Face you letter={people.youInitial} size={26} />}
          title={k('you_paid')}
          sub={k('you_paid_sub', { name, count: month.youPaid.count })}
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
          title={k('they_paid', { name })}
          sub={k('they_paid_sub', { count: month.theyPaid.count })}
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
          icon={<Undo2 size={18} color={TEXT_MUTED} />}
          title={k('reimbursements')}
          sub={k('reimbursements_sub', { count: month.reimbursements.count })}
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
      <EqualsRow sentence={sentence} amount={fmtMoney(Math.abs(month.closingForA), currency)} direction={closeDir} />
    </View>
  )
}

/** "Ana te debía $43.000" — a closed month summed up in a fold. */
export function CloseSummary({
  month,
  currency,
  people,
}: {
  month: MonthlyAccount
  currency: BalanceCurrency
  people: People
}) {
  const t = useT()
  const dir = directionOf(month.closingForA)
  return (
    <View className="flex-row items-baseline gap-1.5">
      <Text className="text-[12.5px] font-medium text-text-muted">
        {dir === 'owed'
          ? t('shared.cuenta_corriente.chip_owed', { name: people.partnerName })
          : dir === 'owe'
            ? t('shared.cuenta_corriente.chip_owe')
            : t('shared.cuenta_corriente.chip_settled')}
      </Text>
      <Text
        className={`text-[13px] font-extrabold ${
          dir === 'owed' ? 'text-emerald-deep' : dir === 'owe' ? 'text-terracotta-deep' : 'text-text'
        }`}
      >
        {fmtMoney(Math.abs(month.closingForA), currency)}
      </Text>
    </View>
  )
}

/** Pesos / Dólares, drawn on the navy header. */
export function CurrencyToggle({
  value,
  onChange,
}: {
  value: BalanceCurrency
  onChange: (c: BalanceCurrency) => void
}) {
  const t = useT()
  const options: [BalanceCurrency, string][] = [
    ['ARS', t('shared.cuenta_corriente.currency_ars')],
    ['USD', t('shared.cuenta_corriente.currency_usd')],
  ]
  return (
    <View accessibilityLabel={t('shared.cuenta_corriente.currency_label')} className="flex-row gap-0.5 rounded-full bg-white/10 p-[3px]">
      {options.map(([c, label]) => (
        <Pressable
          key={c}
          accessibilityRole="button"
          accessibilityState={{ selected: value === c }}
          onPress={() => onChange(c)}
          className={`min-h-8 justify-center rounded-full px-3 ${value === c ? 'bg-white' : ''}`}
        >
          <Text className={`text-[12.5px] font-bold ${value === c ? 'text-navy' : 'text-white/60'}`}>{label}</Text>
        </Pressable>
      ))}
    </View>
  )
}
