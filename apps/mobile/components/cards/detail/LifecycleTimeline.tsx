import { Pressable, Text, View } from 'react-native'
import type { PeriodKey } from '@grana/cards'
import { formatDayMonth } from '@grana/cards'
import { useT } from '../../../lib/locale-context'
import { detailColors } from './format'

type Props = {
  hasApagar: boolean
  cursoCloseDate: string | null
  cursoIsEstimated?: boolean
  apagarDueDate: string | null
  proxCloseDate: string | null
  proxIsEstimated?: boolean
  active: PeriodKey
  accent: string
  onSelect: (period: PeriodKey) => void
}

type Step = {
  key: PeriodKey
  label: string
  date: string
  color: string
  selectable: boolean
  estimated?: boolean
}

/**
 * Native statement-lifecycle strip: [A pagar] → En curso → Próximo, as
 * one compact horizontal row where the steps share the width (mirrors the web
 * phone-width variant), so the statement card below starts on the first screen.
 * Every step selects the statement shown below. No "Pagado" step: it had no
 * date and could not be tapped (paid statements live in the periods list).
 */
export const LifecycleTimeline = ({
  hasApagar,
  cursoCloseDate,
  cursoIsEstimated = false,
  apagarDueDate,
  proxCloseDate,
  proxIsEstimated = false,
  active,
  accent,
  onSelect,
}: Props) => {
  const t = useT()

  const steps: Step[] = []
  if (hasApagar) {
    steps.push({
      key: 'apagar',
      label: t('cards.detail.timeline_apagar'),
      date: t('cards.detail.timeline_due', { date: formatDayMonth(apagarDueDate) }),
      color: detailColors.terracotta,
      selectable: true,
    })
  }
  steps.push({
    key: 'curso',
    label: t('cards.detail.timeline_curso'),
    date: t(cursoIsEstimated ? 'cards.detail.timeline_close_estimated' : 'cards.detail.timeline_close', {
      date: formatDayMonth(cursoCloseDate),
    }),
    color: accent,
    selectable: true,
    estimated: cursoIsEstimated,
  })
  if (proxCloseDate) {
    steps.push({
      key: 'prox',
      label: t('cards.detail.timeline_prox'),
      date: t(proxIsEstimated ? 'cards.detail.timeline_close_estimated' : 'cards.detail.timeline_close', {
        date: formatDayMonth(proxCloseDate),
      }),
      color: detailColors.textMuted,
      selectable: true,
      estimated: proxIsEstimated,
    })
  }

  return (
    <View
      className="flex-row rounded-2xl border border-border-soft bg-card px-2 py-3"
      accessibilityLabel={t('cards.detail.timeline_rail_title')}
    >
      {steps.map((step, i) => {
        const isActive = step.key === active
        const isLast = i === steps.length - 1

        const inner = (
          <View className={`items-center rounded-xl px-0.5 py-1.5 ${isActive ? 'bg-terracotta-soft' : ''}`}>
            <View className="w-full items-center">
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: step.color }} />
              {/* Connector to the next step: from this dot's right edge to the
                  next dot's left edge (each step is an equal flex-1 column). */}
              {!isLast && (
                <View
                  className="absolute top-[5px] h-0.5 rounded-full"
                  style={{
                    left: '50%',
                    right: '-50%',
                    marginLeft: 10,
                    marginRight: 10,
                    backgroundColor: detailColors.border,
                  }}
                />
              )}
            </View>
            <Text className="mt-1.5 text-center text-[11.5px] font-extrabold" style={{ color: step.color }}>
              {step.label}
            </Text>
            {!!step.date && (
              <Text className="mt-0.5 text-center text-[10.5px] text-text-muted">{step.date}</Text>
            )}
            {step.estimated && (
              <Text className="text-center text-[9.5px] font-semibold italic text-text-soft">
                ({t('cards.detail.timeline_estimated_tag')})
              </Text>
            )}
          </View>
        )

        return step.selectable ? (
          <Pressable
            key={step.key}
            onPress={() => onSelect(step.key as PeriodKey)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            className="min-w-0 flex-1"
          >
            {inner}
          </Pressable>
        ) : (
          <View key={step.key} className="min-w-0 flex-1">
            {inner}
          </View>
        )
      })}
    </View>
  )
}
