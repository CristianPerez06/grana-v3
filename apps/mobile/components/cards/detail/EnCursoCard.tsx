import { Pressable, Text, View } from 'react-native'
import { Card } from '../../ui/Card'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import type { LifecyclePeriod } from '@grana/cards'
import { formatDayMonth } from '@grana/cards'
import { useT } from '../../../lib/locale-context'

type Props = {
  period: LifecyclePeriod
  /** Hero treatment (bigger amount + accent ring) when there is no "a pagar". */
  isHero: boolean
  selected: boolean
  accent: string
  daysToClose: number
  installmentsARS: number
  showCents?: boolean
  onSelect: () => void
}

/**
 * "En curso" statement card: live badge, accumulated amount (includes the cycle's
 * installments), the installments figure when there is one, and one line saying
 * when it closes and in how many days. Becomes the hero when there is no "a pagar".
 */
export const EnCursoCard = ({
  period,
  isHero,
  selected,
  accent,
  daysToClose,
  installmentsARS,
  showCents = false,
  onSelect,
}: Props) => {
  const t = useT()
  const hasInstallments = installmentsARS > 0
  const ringed = selected || isHero

  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
    >
      <Card className="p-5" style={ringed ? { borderColor: accent, borderWidth: 2 } : undefined}>
        <View className="flex-row flex-wrap items-center gap-3">
          {/* Neutral text, not the card's color: with a red bank it read as an
              alarm. The accent stays on the selection border. */}
          <Text className="text-xs font-extrabold uppercase tracking-wider text-text-soft">
            {t('cards.detail.curso_eyebrow')}
          </Text>
          <View className="flex-row items-center gap-1.5">
            <View className="h-2 w-2 rounded-full bg-emerald" />
            <Text className="text-xs font-semibold text-emerald-deep">{t('cards.detail.curso_live')}</Text>
          </View>
        </View>

        <View className="mt-3 flex-row flex-wrap items-baseline gap-x-2 gap-y-1">
          <Text className={`font-extrabold tracking-tight text-text ${isHero ? 'text-5xl' : 'text-4xl'}`}>
            {formatARS(period.pendingAmountARS, showCents)}
          </Text>
          {period.pendingAmountUSD > 0 && (
            <Text className="text-base font-bold text-text-muted">
              + {formatUSD(period.pendingAmountUSD, showCents)}
            </Text>
          )}
        </View>

        <Text className="mt-2 text-sm text-text-muted">
          {hasInstallments
            ? t('cards.detail.curso_accumulated_installments')
            : t('cards.detail.curso_accumulated')}
        </Text>

        {/* When it closes, in one line (replaces the "day X" cycle panel). */}
        <Text className="mt-1.5 text-sm text-text-muted">
          {t('cards.detail.cycle_close')}{' '}
          <Text className="font-bold text-text">
            {period.is_estimated ? '~' : ''}
            {formatDayMonth(period.end_date)}
          </Text>
          {period.is_estimated ? <Text className="italic"> ({t('cards.detail.timeline_estimated_tag')})</Text> : null}
          {' · '}
          <Text className="font-bold text-text">
            {t('cards.detail.cycle_in_days', { days: daysToClose })}
          </Text>
        </Text>

        {/* No movements count: the list below already shows them with their
            number. The installments figure stays — it is nowhere else. */}
        {hasInstallments && (
          <View className="mt-3">
            <Text className="text-lg font-extrabold text-text">{formatARS(installmentsARS, showCents)}</Text>
            <Text className="text-xs text-text-muted">{t('cards.detail.curso_in_installments')}</Text>
          </View>
        )}
      </Card>
    </Pressable>
  )
}
