import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react-native'
import type { BalanceCurrency } from '@grana/money-logic'
import { clearAccountReturn, monthTitleOf, peekAccountReturn } from '@grana/shared'
import { getCurrentAccount } from '../../../../lib/shared/queries'
import { PageHeader } from '../../../../components/ui/PageHeader'
import { Card } from '../../../../components/ui/Card'
import { ListCardSkeleton } from '../../../../components/shared/HogarSkeleton'
import {
  CloseSummary,
  CurrencyToggle,
  MonthRows,
  currentAccountQueryKey,
  peopleOf,
} from '../../../../components/shared/CurrentAccountParts'
import { useLocale, useT } from '../../../../lib/locale-context'

const TEXT_MUTED = '#6B7683'

/**
 * «Meses anteriores»: every closed month with the same account as «¿De dónde
 * sale?», one open at a time, the others folded down to their close. Each opens
 * with the previous one's close. Pushed from «Las cuentas entre ustedes».
 * See spec `shared` "Los meses anteriores se ven como la misma cuenta, encadenados".
 */
export default function PastMonthsScreen() {
  const t = useT()
  const locale = useLocale()
  const params = useLocalSearchParams<{ currency?: string }>()
  const query = useQuery({ queryKey: currentAccountQueryKey, queryFn: getCurrentAccount })
  // Back from a movement opened in an unfolded list: same currency, month and list.
  const [restore, setRestore] = useState(() => peekAccountReturn('months'))
  useEffect(() => clearAccountReturn(), [])
  const [picked, setPicked] = useState<BalanceCurrency | null>(
    restore?.currency ?? (params.currency === 'USD' ? 'USD' : params.currency === 'ARS' ? 'ARS' : null),
  )
  // The open month; null when all are folded (tapping the open one closes it),
  // undefined for the default: the most recent one.
  const [openMonth, setOpenMonth] = useState<string | null | undefined>(restore?.month)
  const currency = picked ?? query.data?.initialCurrency ?? 'ARS'
  const data = query.data
  const months = data ? data.months[currency].slice(1) : []
  const open = openMonth === null ? -1 : Math.max(0, months.findIndex((m) => m.month === openMonth))
  const people = data ? peopleOf(data, t('shared.cuenta_corriente.you')) : null

  return (
    <View className="flex-1 bg-page">
      <PageHeader
        title={t('shared.cuenta_corriente.previous_months')}
        backLink={{ href: '/home/current-account', label: t('common.back') }}
      />
      <ScrollView contentContainerClassName="gap-2.5 px-4 pt-3 pb-10">
        {data?.hasUsd && (
          <View className="self-start">
            <CurrencyToggle
              value={currency}
              onChange={(c) => {
                setPicked(c)
                setOpenMonth(undefined)
                setRestore(null)
              }}
            />
          </View>
        )}
        {query.isPending ? (
          <ListCardSkeleton rows={4} />
        ) : !people || months.length === 0 ? (
          <Card className="p-5">
            <Text className="text-sm text-text-muted">{t('shared.cuenta_corriente.previous_months_empty')}</Text>
          </Card>
        ) : (
          months.map((m, i) => (
            <Card key={m.month} className="flex-col gap-2 p-4">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: i === open }}
                onPress={() => {
                  setOpenMonth(i === open ? null : m.month)
                  setRestore(null)
                }}
                className="flex-row items-center justify-between gap-3"
              >
                <Text className="text-[16px] font-extrabold text-text">{monthTitleOf(m.month, locale)}</Text>
                <View className="flex-row items-center gap-2">
                  {i !== open && <CloseSummary month={m} currency={currency} people={people} />}
                  <View style={i === open ? { transform: [{ rotate: '180deg' }] } : undefined}>
                    <ChevronDown size={16} color={TEXT_MUTED} />
                  </View>
                </View>
              </Pressable>
              {i === open && (
                <MonthRows
                  key={currency}
                  month={m}
                  currency={currency}
                  people={people}
                  isCurrent={false}
                  initialOpen={restore?.month === m.month ? restore.list : null}
                />
              )}
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  )
}
