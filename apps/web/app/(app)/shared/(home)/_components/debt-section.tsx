import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { formatDateISO, getTodayAR, type BalanceCurrency, type PairwiseDebt } from '@grana/money-logic'
import { createClient } from '@/lib/supabase/server'
import { getHousehold, getHouseholdDebtRollforward } from '@grana/shared'
import { getAccounts } from '@/lib/accounts/queries'
import { getAppStartDate } from '@/lib/profile/queries'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { fmtMoney } from '../../_components/money'
import { SettleDrawer } from '../../settle/_components/settle-drawer'
import { monthName, previousMonth } from './format'

const CURRENCIES: BalanceCurrency[] = ['ARS', 'USD']
const firstName = (n: string) => (n || '').trim().split(/\s+/)[0] ?? ''
const initial = (name: string) => (name.trim()[0] || '?').toUpperCase()

/**
 * One line of where the balance came from.
 *
 * The order of the three parts is the whole trick: the label comes first and is
 * the only part allowed to shrink, so a long month name or a long first name
 * costs letters of the label and never pushes the figure out of the card.
 */
const BreakdownRow = ({
  label,
  debt,
  currency,
  userId,
  nameOf,
  settledText,
}: {
  label: string
  debt: PairwiseDebt
  currency: BalanceCurrency
  userId: string
  nameOf: (id: string) => string
  /** What the line says when there is nothing to show — words, not a zero. */
  settledText: string
}) => (
  <div className="flex items-baseline gap-2">
    <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-text-soft">
      {label}
    </span>
    {debt.kind === 'settled' ? (
      <span className="shrink-0 text-[11.5px] font-semibold text-text-muted">{settledText}</span>
    ) : (
      <>
        {/* Each line carries its own direction: the month can move the balance
            the opposite way to what was already owed, and that is exactly what
            a single undecomposed figure hides. */}
        <span className="shrink-0 text-[10px] font-extrabold tracking-wide text-text-muted">
          {initial(nameOf(debt.from))}
          <span className="px-[3px]">→</span>
          {initial(nameOf(debt.to))}
        </span>
        <span
          className={`shrink-0 text-[12.5px] font-bold tabular-nums ${
            debt.to === userId ? 'text-income' : 'text-expense'
          }`}
        >
          {fmtMoney(debt.amount, currency)}
        </span>
      </>
    )}
  </div>
)

// "Qué se deben hoy" — the net debt strip, now carrying where that figure came
// from. Today-anchored: it does NOT follow the header's month navigator, so it
// stays a server component (refreshed by the settle flows' router.refresh()).
// Own boundary: its failure/streaming is independent of the month-scoped
// sections. The decomposition names the month ("diciembre", "hasta noviembre")
// rather than saying "este mes", because the navigator may sit elsewhere.
export const DebtSection = async () => {
  const supabase = await createClient()
  const t = await getTranslations('shared')
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const userId = user.id

  const [household, roll, accounts, appStartDate] = await Promise.all([
    getHousehold(supabase),
    getHouseholdDebtRollforward(supabase),
    getAccounts(supabase),
    getAppStartDate(supabase),
  ])
  if (!household || !roll) return null

  // `closing` is the debt today — the same figure this card has always shown.
  // The decomposition explains it; it does not replace it.
  const debt = { ARS: roll.ARS.closing, USD: roll.USD.closing }

  const partner = household.members.find((m) => m.userId !== userId)
  const partnerName = firstName(partner?.fullName ?? '')
  const youName = household.members.find((m) => m.userId === userId)?.fullName ?? ''
  const nameOf = (id: string) =>
    firstName(household.members.find((m) => m.userId === id)?.fullName ?? '')

  const youOweSomething = CURRENCIES.some((c) => {
    const d = debt[c]
    return d?.kind === 'owes' && d.from === userId
  })
  const owed: Partial<Record<BalanceCurrency, number>> = {}
  for (const c of CURRENCIES) {
    const d = debt[c]
    if (d?.kind === 'owes' && d.from === userId) owed[c] = d.amount
  }
  const settleAccounts = [...accounts.cash, ...accounts.bank].map((a) => ({
    id: a.id,
    name: a.name,
    institutionName: a.institution?.name ?? null,
    balances: a.balances,
    avatar: a.avatar,
  }))

  const balanceForYou = (cur: BalanceCurrency): number => {
    const d = debt[cur]
    if (!d || d.kind === 'settled') return 0
    return d.to === userId ? d.amount : -d.amount
  }
  const arsForYou = balanceForYou('ARS')
  const usdForYou = balanceForYou('USD')
  const arsSettled = Math.abs(arsForYou) < 0.01
  const usdSettled = Math.abs(usdForYou) < 0.01

  const ym = formatDateISO(getTodayAR()).slice(0, 7)
  const thisMonthLabel = monthName(ym)
  const lastMonthLabel = monthName(previousMonth(ym))
  // A currency earns a decomposition only when it has something to decompose: a
  // household with nothing owed in dollars gets no empty dollar lines.
  const decomposed = CURRENCIES.filter(
    (c) =>
      roll[c].opening.kind === 'owes' ||
      roll[c].month.kind === 'owes' ||
      roll[c].closing.kind === 'owes',
  )

  return (
    <Card className="flex flex-col p-5">
      <span className="text-[11px] font-extrabold uppercase tracking-wide text-text-soft">
        {t('dashboard.debt_today_title')}
      </span>

      {/* The answer, and where it came from. Side by side from `lg`, where the
          card is wide and growing downwards would push the page; stacked below
          that, because on a phone there is no width to put three lines beside a
          figure this size without one of them losing its number. */}
      <div className="mt-3.5 grid grid-cols-1 gap-y-4 lg:grid-cols-2 lg:items-center lg:gap-x-6 lg:gap-y-0">
        <div className="flex flex-col">
          <div className="flex items-center justify-center gap-3.5">
            <span
              className="grid size-[46px] shrink-0 place-items-center rounded-full text-lg font-black text-white"
              style={{ background: '#3A6B8A' }}
            >
              {initial(youName)}
            </span>
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`text-[22px] font-black leading-none tabular-nums sm:text-[26px] ${
                  arsSettled || arsForYou > 0 ? 'text-income' : 'text-expense'
                }`}
              >
                {arsSettled ? t('dashboard.settled') : fmtMoney(Math.abs(arsForYou), 'ARS')}
              </span>
              {!arsSettled && (
                <span
                  className="relative h-[3px] w-16 rounded-full"
                  style={{
                    background:
                      arsForYou < 0
                        ? 'linear-gradient(90deg,#3A6B8A,#C2705C)'
                        : 'linear-gradient(90deg,#C2705C,#3A6B8A)',
                  }}
                >
                  <span
                    className="absolute top-1/2 size-0 -translate-y-1/2"
                    style={
                      arsForYou < 0
                        ? { right: -1, borderLeft: '7px solid #C2705C', borderTop: '5px solid transparent', borderBottom: '5px solid transparent' }
                        : { left: -1, borderRight: '7px solid #3A6B8A', borderTop: '5px solid transparent', borderBottom: '5px solid transparent' }
                    }
                  />
                </span>
              )}
            </div>
            <span
              className="grid size-[46px] shrink-0 place-items-center rounded-full text-lg font-black text-white"
              style={{ background: '#C2705C' }}
            >
              {initial(partnerName)}
            </span>
          </div>
          <p className="mt-3 text-center text-[12px] font-bold text-text-muted">
            {arsSettled
              ? t('dashboard.settled')
              : arsForYou > 0
                ? t('dashboard.owes_to', { from: partnerName, to: youName })
                : t('dashboard.owes_to', { from: youName, to: partnerName })}{' '}
            · {t('dashboard.in_pesos')}
          </p>
          <span className="mx-auto mt-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[12.5px] font-bold text-emerald-700">
            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide">
              USD
            </span>
            {usdSettled
              ? t('dashboard.settled')
              : `${
                  usdForYou > 0
                    ? t('dashboard.you_are_owed', { name: partnerName })
                    : t('dashboard.you_owe', { name: partnerName })
                } ${fmtMoney(Math.abs(usdForYou), 'USD')}`}
          </span>
        </div>

        {decomposed.length > 0 && (
          <div className="w-full border-t border-border-soft pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            {/* Capped so the label and its figure stay visually paired instead of
                drifting to opposite edges of a wide card. */}
            <div className="flex flex-col gap-3 lg:max-w-xs">
              {decomposed.map((c) => (
                <div key={c} className="flex flex-col gap-1.5">
                  {(decomposed.length > 1 || c !== 'ARS') && (
                    <span className="text-[9.5px] font-extrabold uppercase tracking-wide text-text-soft">
                      {c}
                    </span>
                  )}
                  <BreakdownRow
                    label={t('dashboard.debt_until', { month: lastMonthLabel })}
                    debt={roll[c].opening}
                    currency={c}
                    userId={userId}
                    nameOf={nameOf}
                    settledText={t('dashboard.debt_was_even')}
                  />
                  <BreakdownRow
                    label={thisMonthLabel}
                    debt={roll[c].month}
                    currency={c}
                    userId={userId}
                    nameOf={nameOf}
                    settledText={t('dashboard.debt_unchanged')}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-auto flex items-center gap-2 border-t border-border-soft pt-4">
        {youOweSomething && (
          <SettleDrawer
            owed={owed}
            accounts={settleAccounts}
            partnerName={partnerName}
            appStartDate={appStartDate}
            triggerClassName="flex-1 justify-center px-4"
          />
        )}
        <Button asChild className="flex-1 justify-center px-4 !bg-[#C2705C] text-white hover:opacity-90">
          <Link href="/shared/cuenta-corriente">🧾 {t('dashboard.current_account_action')}</Link>
        </Button>
      </div>
    </Card>
  )
}
