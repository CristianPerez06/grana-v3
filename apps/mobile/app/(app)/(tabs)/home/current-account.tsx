import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, ChevronRight, Clock } from 'lucide-react-native'
import type { BalanceCurrency } from '@grana/money-logic'
import { clearAccountReturn, directionOf, peekAccountReturn, monthNameOf, type AccountList, type BalanceDirection } from '@grana/shared'
import type { CurrentAccountData } from '../../../../lib/shared/queries'
import { getCurrentAccount } from '../../../../lib/shared/queries'
import { PageHeader } from '../../../../components/ui/PageHeader'
import { Card } from '../../../../components/ui/Card'
import { Button } from '../../../../components/ui/Button'
import { SkeletonBlock } from '../../../../components/ui/SkeletonBlock'
import { ListCardSkeleton } from '../../../../components/shared/HogarSkeleton'
import {
  CurrencyToggle,
  Face,
  MonthRows,
  currentAccountQueryKey,
  peopleOf,
  type People,
} from '../../../../components/shared/CurrentAccountParts'
import { useLocale, useT } from '../../../../lib/locale-context'
import { fmtMoney } from '../../../../components/shared/money'

// Hex twins of the tokens for the lucide icons (they take a colour prop).
const WARNING_DEEP = '#B45309'
const SLATE = '#3A6B8A'


/**
 * «Las cuentas entre ustedes»: the balance of today with the two faces and the
 * arrow, then «¿De dónde sale?» — the month's account that adds up to it — and
 * the way into «Meses anteriores». Twin of the web at a phone viewport.
 * See spec `shared` "El usuario ve el saldo del hogar explicado en una cuenta corta".
 */
export default function CuentaCorrienteScreen() {
  const t = useT()
  const query = useQuery({ queryKey: currentAccountQueryKey, queryFn: getCurrentAccount })
  // Back from a movement opened in an unfolded list: same currency, same list.
  const [restore, setRestore] = useState(() => peekAccountReturn('current'))
  useEffect(() => clearAccountReturn(), [])
  const [picked, setPicked] = useState<BalanceCurrency | null>(restore?.currency ?? null)
  const currency = picked ?? query.data?.initialCurrency ?? 'ARS'
  const pickCurrency = (c: BalanceCurrency) => {
    setPicked(c)
    setRestore(null)
  }

  return (
    <View className="flex-1 bg-page">
      <PageHeader
        title={t('shared.cuenta_corriente.title')}
        backLink={{ href: '/home', label: t('common.back') }}
      />
      <ScrollView contentContainerClassName="gap-2.5 px-4 pt-3 pb-10">
        {query.isPending ? (
          <View className="flex-col gap-3">
            <Card className="items-center gap-3 p-5">
              <SkeletonBlock className="h-4 w-40 rounded" />
              <SkeletonBlock className="h-8 w-44 rounded" />
            </Card>
            <ListCardSkeleton rows={5} />
          </View>
        ) : query.data ? (
          <Account
            data={query.data}
            currency={currency}
            onCurrencyChange={pickCurrency}
            initialOpen={restore?.month === query.data.months[currency][0]?.month ? restore.list : null}
          />
        ) : (
          <Card className="p-5">
            <Text className="text-sm text-text-muted">{t('shared.dashboard.settled')}</Text>
          </Card>
        )}
      </ScrollView>
    </View>
  )
}

function Person({ you, people }: { you: boolean; people: People }) {
  return (
    <View className="items-center gap-1" style={{ width: 60 }}>
      <Face you={you} letter={you ? people.youInitial : people.partnerInitial} size={44} />
      <Text className="text-[12px] font-semibold text-text-muted">{you ? people.youName : people.partnerName}</Text>
    </View>
  )
}

/** Two faces joined by an arrow from who owes to who is owed. */
function Flow({ dir, people }: { dir: BalanceDirection; people: People }) {
  const leftIsYou = dir !== 'owed'
  const line = dir === 'owed' ? 'bg-emerald' : 'bg-terracotta'
  const tip = dir === 'owed' ? 'border-l-emerald' : 'border-l-terracotta'
  return (
    <View className="w-full flex-row items-center gap-2">
      <Person you={leftIsYou} people={people} />
      <View className="flex-1 flex-row items-center pb-5">
        {dir === 'settled' ? (
          <>
            <View className="h-[3px] flex-1 bg-border" />
            <View className="mx-1.5 h-7 w-7 items-center justify-center rounded-full bg-border-soft">
              <Text className="text-[17px] font-extrabold text-text-muted">=</Text>
            </View>
            <View className="h-[3px] flex-1 bg-border" />
          </>
        ) : (
          <>
            <View className={`h-[3px] flex-1 rounded-sm ${line}`} />
            {/* The arrow's tip: a CSS-border triangle (no SVG needed). */}
            <View
              className={`h-0 w-0 border-y-[6px] border-l-[10px] border-y-transparent ${tip}`}
            />
          </>
        )}
      </View>
      <Person you={!leftIsYou} people={people} />
    </View>
  )
}

function Note({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View className="flex-row items-center gap-2 rounded-[10px] bg-warning-bg px-2.5 py-2">
      {icon}
      <Text className="flex-1 text-[12.5px] font-semibold text-warning-deep">{text}</Text>
    </View>
  )
}

function Account({
  data,
  currency,
  onCurrencyChange,
  initialOpen,
}: {
  data: CurrentAccountData
  currency: BalanceCurrency
  onCurrencyChange: (c: BalanceCurrency) => void
  initialOpen: AccountList | null
}) {
  const t = useT()
  const locale = useLocale()
  const router = useRouter()
  const k = (key: string, params?: Record<string, string | number>) => t(`shared.cuenta_corriente.${key}`, params)
  const people = peopleOf(data, k('you'))
  const name = people.partnerName
  const months = data.months[currency]
  const current = months[0]
  const forA = current?.closingForA ?? 0
  const dir = directionOf(forA)
  const amount = fmtMoney(Math.abs(forA), currency)
  const sentence = dir === 'owed' ? k('hoy_owed', { name }) : dir === 'owe' ? k('hoy_owe', { name }) : k('hoy_settled')

  const pending = months.flatMap((m) => m.payments).find((p) => p.state === 'pending')
  const pendingNote = pending
    ? pending.payerId === people.youId
      ? k('pending_note_yours', { amount: fmtMoney(Math.abs(pending.amountForA), currency), name })
      : k('pending_note_theirs', { amount: fmtMoney(Math.abs(pending.amountForA), currency), name })
    : null

  const next = data.nextChange[currency]
  let nextNote: string | null = null
  if (next) {
    const nd = directionOf(next.cumulativeForA)
    const nextAmount = fmtMoney(Math.abs(next.cumulativeForA), currency)
    const outcome =
      nd === 'owed'
        ? k('next_owed', { name, amount: nextAmount })
        : nd === 'owe'
          ? k('next_owe', { name, amount: nextAmount })
          : k('next_settled')
    const month = monthNameOf(next.month, locale)
    nextNote =
      next.labels.length === 1
        ? k('next_one', { month, label: next.labels[0], outcome })
        : k('next_many', { month, count: next.labels.length, outcome })
  }

  return (
    <>
      <Card className="flex-col gap-3 px-5 py-4">
        {/* ARS | USD at the top of the card, only when the household has dollars. */}
        {data.hasUsd && (
          <View className="self-center">
            <CurrencyToggle value={currency} onChange={onCurrencyChange} />
          </View>
        )}
        <View className="items-center gap-0.5">
          {dir === 'settled' ? (
            <Text className="text-[20px] font-extrabold text-text">{sentence}</Text>
          ) : (
            <>
              <Text className="text-[15px] font-bold text-text">{sentence}</Text>
              <Text className="text-[32px] font-extrabold text-text">{amount}</Text>
            </>
          )}
        </View>
        <Flow dir={dir} people={people} />
        {pendingNote && <Note icon={<Clock size={14} color={WARNING_DEEP} />} text={pendingNote} />}
        {dir === 'owe' && (
          <Button variant="primary" onPress={() => router.push('/home/settle')}>
            {k('pay_to', { name })}
          </Button>
        )}
      </Card>
      {nextNote && <Note icon={<CalendarDays size={14} color={WARNING_DEEP} />} text={nextNote} />}

      {current && (
        <Card className="flex-col gap-2 p-4">
          <View className="flex-row items-center justify-between gap-3 px-0.5 pb-1">
            <Text className="text-[17px] font-extrabold text-text">{k('where_title')}</Text>
            {months.length > 1 && (
              <Pressable
                hitSlop={12}
                onPress={() =>
                  router.push({ pathname: '/home/current-account-months', params: { currency } })
                }
                className="flex-row items-center gap-0.5"
              >
                <Text className="text-[13px] font-bold text-slate">{k('previous_months')}</Text>
                <ChevronRight size={14} color={SLATE} />
              </Pressable>
            )}
          </View>
          <MonthRows key={currency} month={current} currency={currency} people={people} isCurrent initialOpen={initialOpen} />
        </Card>
      )}
    </>
  )
}
