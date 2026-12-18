import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getTodayAR, type BalanceCurrency, type PairwiseDebt } from '@grana/money-logic'
import type { DebtRollforwardByCurrency } from '../../lib/shared/queries'
import { Button } from '../ui/Button'
import { useLocale, useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { fmtMoney } from './money'
import { Card } from '../ui/Card'

type Props = {
  roll: DebtRollforwardByCurrency
  youId: string
  youName: string
  partnerName: string
}

const CURRENCIES: BalanceCurrency[] = ['ARS', 'USD']
// The web's «Ver el detalle» background (`!bg-[#C2705C]`).
const DETAIL_BG = '#C2705C'
const firstName = (n: string) => (n || '').trim().split(/\s+/)[0] ?? ''
const initial = (n: string) => (n.trim()[0] || '?').toUpperCase()

/** The `YYYY-MM` before the given one. */
const previousMonth = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

function Avatar({ name, color }: { name: string; color: string }) {
  return (
    <View
      className="h-11 w-11 items-center justify-center rounded-full"
      style={{ backgroundColor: color }}
    >
      <Text className="text-lg font-black text-white">{initial(name)}</Text>
    </View>
  )
}

/**
 * One line of where the balance came from. The label is the only part allowed to
 * shrink (`numberOfLines`), so a long month or first name costs letters of the
 * label and never pushes the figure out of the card.
 */
function BreakdownRow({
  label,
  debt,
  currency,
  youId,
  nameOf,
  settledText,
  emphasis = false,
}: {
  label: string
  debt: PairwiseDebt
  currency: BalanceCurrency
  youId: string
  nameOf: (id: string) => string
  settledText: string
  /** The line that carries the sum, set apart from its two terms. */
  emphasis?: boolean
}) {
  return (
    <View className="flex-row items-baseline gap-2">
      <Text
        numberOfLines={1}
        className={`flex-1 ${
          emphasis ? 'text-[12px] font-bold text-text' : 'text-[12px] font-semibold text-text-soft'
        }`}
      >
        {label}
      </Text>
      {debt.kind === 'settled' ? (
        <Text className="text-[12px] font-semibold text-text-muted">{settledText}</Text>
      ) : (
        <>
          {/* Each line carries its own direction: the month can move the balance
              the opposite way to what was already owed. */}
          <Text className="text-[10.5px] font-extrabold tracking-wide text-text-muted">
            {initial(nameOf(debt.from))} → {initial(nameOf(debt.to))}
          </Text>
          <Text
            className={`${emphasis ? 'text-[15px] font-black' : 'text-[13.5px] font-bold'} ${
              debt.to === youId ? 'text-positive' : 'text-negative'
            }`}
          >
            {fmtMoney(debt.amount, currency)}
          </Text>
        </>
      )}
    </View>
  )
}

// "Qué se deben hoy" — the net debt strip, today-anchored (does NOT follow the
// month navigator). Bimoneda: ARS leads with the two-member avatars + a
// directional bar, USD subordinate as a pill. Below them, where that figure
// came from: what was already owed when the month began and what the month
// moved, one group per currency that has something to decompose. Stacked, not
// side by side as on a wide screen — there is no width here for both. Natural
// language, never jargon. Mirror of web's debt-section.
export function DebtSection({ roll, youId, youName, partnerName }: Props) {
  const t = useT()
  const locale = useLocale()
  const router = useRouter()

  const you = firstName(youName)
  const partner = firstName(partnerName)
  const nameOf = (id: string) => (id === youId ? you : partner)

  // `closing` is the debt today — the figure this card has always shown. The
  // decomposition explains it; it does not replace it.
  const debt = { ARS: roll.ARS.closing, USD: roll.USD.closing }

  const balanceForYou = (cur: BalanceCurrency): number => {
    const d = debt[cur]
    if (!d || d.kind === 'settled') return 0
    return d.to === youId ? d.amount : -d.amount
  }
  const ars = balanceForYou('ARS')
  const usd = balanceForYou('USD')
  const arsSettled = Math.abs(ars) < 0.01
  const usdSettled = Math.abs(usd) < 0.01
  const youOwe = CURRENCIES.some((c) => {
    const d = debt[c]
    return d?.kind === 'owes' && d.from === youId
  })

  // The month is named, not called "this month": this card is anchored to today
  // and does not follow the month navigator, so a relative word would be
  // ambiguous while the navigator sits somewhere else.
  const today = getTodayAR()
  const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  const intlLocale = locale === 'en' ? 'en-US' : 'es-AR'
  const nameOfMonth = (m: string) => {
    const [y, mm] = m.split('-').map(Number)
    return new Date(y, mm - 1, 1).toLocaleDateString(intlLocale, { month: 'long' })
  }
  const thisMonthLabel = nameOfMonth(ym)
  const lastMonthLabel = nameOfMonth(previousMonth(ym))

  // A currency earns a decomposition only when it has something to decompose.
  const decomposed = CURRENCIES.filter(
    (c) =>
      roll[c].opening.kind === 'owes' ||
      roll[c].month.kind === 'owes' ||
      roll[c].closing.kind === 'owes',
  )

  return (
    <Card className="p-5">
      <Text className="text-[11px] font-extrabold uppercase tracking-wide text-text-soft">
        {t('shared.dashboard.debt_today_title')}
      </Text>

      <View className="mt-3.5 flex-row items-center justify-center gap-3.5">
        <Avatar name={you} color={colors.slate} />
        <View className="items-center gap-1.5">
          <Text
            className={`text-2xl font-black ${arsSettled || ars > 0 ? 'text-positive' : 'text-negative'}`}
          >
            {arsSettled ? t('shared.dashboard.settled') : fmtMoney(Math.abs(ars), 'ARS')}
          </Text>
          {!arsSettled && (
            <View className="h-[3px] w-16 flex-row overflow-hidden rounded-full">
              <View
                className="flex-1"
                style={{ backgroundColor: ars < 0 ? colors.slate : colors.terracotta }}
              />
              <View
                className="flex-1"
                style={{ backgroundColor: ars < 0 ? colors.terracotta : colors.slate }}
              />
            </View>
          )}
        </View>
        <Avatar name={partner} color={colors.terracotta} />
      </View>

      <Text className="mt-3 text-center text-xs font-bold text-text-muted">
        {arsSettled
          ? t('shared.dashboard.settled')
          : ars > 0
            ? t('shared.dashboard.owes_to', { from: partner, to: you })
            : t('shared.dashboard.owes_to', { from: you, to: partner })}{' '}
        · {t('shared.dashboard.in_pesos')}
      </Text>

      <View className="mt-3 flex-row justify-center">
        <View className="flex-row items-center gap-1.5 rounded-full bg-emerald-soft px-3 py-1.5">
          <View className="rounded-full bg-emerald/20 px-1.5 py-0.5">
            <Text className="text-[9.5px] font-extrabold tracking-wide text-emerald-deep">USD</Text>
          </View>
          <Text className="text-[12.5px] font-bold text-emerald-deep">
            {usdSettled
              ? t('shared.dashboard.settled')
              : `${
                  usd > 0
                    ? t('shared.dashboard.you_are_owed', { name: partner })
                    : t('shared.dashboard.you_owe', { name: partner })
                } ${fmtMoney(Math.abs(usd), 'USD')}`}
          </Text>
        </View>
      </View>

      {decomposed.length > 0 && (
        /* A surface of its own, named: the same lines as bare text read as a
            stray footnote next to the avatars and the figure. Same panel as web. */
        <View className="mt-4 rounded-2xl border border-border bg-border-soft p-4">
          <Text className="text-[10px] font-extrabold uppercase tracking-wide text-text-soft">
            {t('shared.dashboard.debt_breakdown_title')}
          </Text>
          <View className="mt-2.5 flex-col gap-3.5">
            {decomposed.map((c) => (
              <View key={c} className="flex-col gap-1.5">
                {(decomposed.length > 1 || c !== 'ARS') && (
                  <Text className="text-[9.5px] font-extrabold uppercase tracking-wide text-text-soft">
                    {c}
                  </Text>
                )}
                <BreakdownRow
                  label={t('shared.dashboard.debt_until', { month: lastMonthLabel })}
                  debt={roll[c].opening}
                  currency={c}
                  youId={youId}
                  nameOf={nameOf}
                  settledText={t('shared.dashboard.debt_was_even')}
                />
                <BreakdownRow
                  label={thisMonthLabel}
                  debt={roll[c].month}
                  currency={c}
                  youId={youId}
                  nameOf={nameOf}
                  settledText={t('shared.dashboard.debt_unchanged')}
                />
                {/* The sum, under a rule: what shows the two lines above add up
                    to the figure in the headline. */}
                <View className="mt-0.5 border-t border-border pt-2">
                  <BreakdownRow
                    label={t('shared.dashboard.debt_today_row')}
                    debt={roll[c].closing}
                    currency={c}
                    youId={youId}
                    nameOf={nameOf}
                    settledText={t('shared.dashboard.settled')}
                    emphasis
                  />
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      <View className="mt-4 flex-row items-center gap-2 border-t border-border-soft pt-4">
        {youOwe && (
          <View className="flex-1">
            <Button variant="primary" onPress={() => router.push('/home/settle')}>
              {t('shared.dashboard.settle_action')}
            </Button>
          </View>
        )}
        <View className="flex-1">
          {/* Same colour as the web's «Ver el detalle» (`debt-section.tsx`, an
              override on its Button). The native Button takes no colour
              override, so this is its `md` shape with that background. */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/home/current-account')}
            className="w-full flex-row items-center justify-center rounded-xl px-4 py-2.5 active:opacity-90"
            style={{ backgroundColor: DETAIL_BG }}
          >
            <Text className="text-sm font-semibold text-white">
              🧾 {t('shared.dashboard.current_account_action')}
            </Text>
          </Pressable>
        </View>
      </View>
    </Card>
  )
}
