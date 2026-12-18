import { Text, View } from 'react-native'
import { Card } from '../../ui/Card'
import { Button } from '../../ui/Button'
import { BarChart3 } from 'lucide-react-native'
import { formatARS } from '@grana/i18n-messages'
import { subtractMoneyValues } from '../../../lib/cards/utils'
import { useT } from '../../../lib/locale-context'
import { detailColors, stripBold } from './format'

type Props = {
  creditLimit: number | null
  /** Committed ARS across the visible statements (ARS-only, Bimoneda + I-CRED-9). */
  committedARS: number
  accent: string
  showCents?: boolean
  /** «Cargar límite»: opens the card's edit screen, where the limit is loaded. */
  onLoadLimit: () => void
}

/**
 * Optional credit-limit panel. When the limit is loaded, shows used/total/% and
 * the available remainder. When it is null, shows the "Cargar límite" CTA, which
 * opens the card's edit screen — the limit is not always known. Mirror of the web
 * `CardLimitPanel`.
 */
export const CardLimitPanel = ({
  creditLimit,
  committedARS,
  accent,
  showCents = false,
  onLoadLimit,
}: Props) => {
  const t = useT()

  if (creditLimit === null || creditLimit <= 0) {
    return (
      <Card className="flex-row items-center gap-4 p-5">
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-border-soft">
          <BarChart3 size={20} color={detailColors.textMuted} />
        </View>
        <Text className="flex-1 text-sm text-text-muted">
          <Text className="font-semibold text-text">{t('cards.detail.limit_cta_title')}</Text>{' '}
          {t('cards.detail.limit_cta_body')}
        </Text>
        <Button size="sm" variant="secondary" className="w-auto shrink-0" onPress={onLoadLimit}>
          {t('cards.detail.limit_cta_button')}
        </Button>
      </Card>
    )
  }

  const used = Math.max(0, committedARS)
  const pct = Math.min(100, Math.round((used / creditLimit) * 100))
  const available = subtractMoneyValues(creditLimit, used)

  return (
    <Card className="flex-col gap-2.5 p-6">
      <View className="flex-row items-baseline justify-between gap-2">
        <Text className="flex-1 text-sm text-text-muted">
          {stripBold(
            t('cards.detail.limit_used', {
              used: formatARS(used, showCents),
              total: formatARS(creditLimit, showCents),
            }),
          )}
        </Text>
        <Text className="text-sm font-bold text-text">{pct}%</Text>
      </View>
      <View className="h-2.5 w-full overflow-hidden rounded-full bg-border">
        <View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: accent }} />
      </View>
      <Text className="text-sm text-text-muted">
        {stripBold(t('cards.detail.limit_available', { available: formatARS(available, showCents) }))}
      </Text>
    </Card>
  )
}
