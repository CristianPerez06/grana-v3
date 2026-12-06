import { Pressable } from 'react-native'
import { Pencil } from 'lucide-react-native'
import { PageHeader } from '../../ui/PageHeader'
import { colors } from '../../../lib/colors'
import { useT } from '../../../lib/locale-context'

type Props = {
  /** Card name; `null` while the detail is still loading (placeholder shown). */
  name: string | null
  bank: string | null
  /**
   * Edit affordance. Present ⇒ a pencil icon renders in the header; it's
   * disabled until the card has loaded (chrome visible from first paint, per the
   * header rule). Absent ⇒ no edit affordance (not-found / loading).
   */
  onEdit?: () => void
}

/**
 * Native detail header. Unlike web (a compound avatar header that's a permitted
 * `PageHeader` exception), mobile keeps the mandated navy `PageHeader` chrome —
 * always visible from first paint with the back-link — carrying the card name as
 * title and the bank as subtitle. No status pill: the highlighted timeline step
 * and the statement card right below already say it. Edit is the same pencil
 * icon the web uses.
 */
export const CardDetailHeader = ({ name, bank, onEdit }: Props) => {
  const t = useT()
  const actions = onEdit ? (
    <Pressable
      onPress={onEdit}
      disabled={!name}
      // 44px touch target around the 20px icon (web gets it from the 36px button).
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={t('cards.actions.edit')}
      className={`p-1 ${!name ? 'opacity-40' : ''}`}
    >
      <Pencil size={20} color={colors.white} />
    </Pressable>
  ) : undefined
  return (
    <PageHeader
      title={name ?? '…'}
      description={bank ?? undefined}
      backLink={{ href: '/(app)/cards', label: t('cards.title') }}
      actions={actions}
    />
  )
}
