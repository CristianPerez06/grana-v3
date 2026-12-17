import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Users } from 'lucide-react-native'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { getHousehold, getHouseholdDebt } from '../../lib/shared/queries'
import { MaskedAmount } from './MaskedAmount'
import { Card } from '../ui/Card'

// Native mirror of the web `shared-strip.tsx` — the block the mobile dashboard
// did not have. A thin strip with the household net, in one direction only
// (te deben / debés), rendered ONLY when there is activity to surface.
//
// Tolerant by construction: any failure resolves to "nothing to show" rather
// than an error state, because an empty strip is indistinguishable from a strip
// the user was never meant to see.

type Net = { currency: 'ARS' | 'USD'; amount: number; direction: 'they_owe_you' | 'you_owe' }

export const SharedStrip = () => {
  const t = useT()
  const router = useRouter()

  const query = useQuery({
    queryKey: ['dashboard', 'shared-net'] as const,
    queryFn: async () => {
      const household = await getHousehold()
      if (!household || household.members.length < 2) return null
      const debt = await getHouseholdDebt()
      if (!debt) return null

      // getHousehold orders the current user first.
      const self = household.members[0]!
      const nets: Net[] = (['ARS', 'USD'] as const).flatMap((currency) => {
        const d = debt[currency]
        if (d.kind === 'settled') return []
        return [
          {
            currency,
            amount: d.amount,
            direction: d.to === self.userId ? 'they_owe_you' : 'you_owe',
          } as Net,
        ]
      })
      if (nets.length === 0) return null

      return { householdName: household.name, nets }
    },
    retry: false,
  })

  const data = query.data
  if (!data) return null

  const primary = data.nets[0]!
  const credit = primary.direction === 'they_owe_you'

  return (
    <Pressable
      // `/home`, not `/shared`: the two apps mount the same module under
      // different names — web serves Hogar at `/shared`, mobile at the `home`
      // tab — and this strip was ported from web with the web path.
      onPress={() => router.push('/home')}
      accessibilityRole="button"
      style={{ minHeight: 54 }}
    >
      <Card className="flex-1 flex-row items-center gap-2.5 px-3.5 py-2.5">
        <View className="size-[30px] items-center justify-center rounded-xl bg-emerald-soft">
          <Users size={16} color={colors.emeraldDeep} />
        </View>
        {/* The household's own name says whose money this is; the two member
            initials said it a third time, in the width where there is least room
            for any of them. This block shrinks first so the amount never does —
            which is exactly why every text node in it is capped at one line. */}
        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-[13px] font-extrabold text-text">
            {t('dashboard.shared_strip.title')}
          </Text>
          <Text numberOfLines={1} className="text-[11px] font-medium text-text-soft">
            {data.householdName}
          </Text>
        </View>
        {/* Stacked, not inline — same as web below `sm`. "Te deben $225.450" on
            one line is ~160px of a row that has ~290px total; it left the identity
            block too little to hold even its own title, and what a block that may
            shrink below its content does with the overflow is paint it over its
            neighbour. The number gets the line; the direction goes under it. */}
        <View className="shrink-0 flex-row items-center gap-1.5">
          <View className="items-end">
            <MaskedAmount
              amount={primary.amount}
              currency={primary.currency}
              showCentsOverride={primary.currency === 'USD'}
              className={`text-[13.5px] font-extrabold ${credit ? 'text-positive' : 'text-terracotta'}`}
            />
            <Text numberOfLines={1} className="text-[11px] font-medium text-text-soft">
              {credit
                ? t('dashboard.shared_strip.they_owe_you')
                : t('dashboard.shared_strip.you_owe')}
            </Text>
          </View>
          <ChevronRight size={15} color={colors.textSoft} />
        </View>
      </Card>
    </Pressable>
  )
}
