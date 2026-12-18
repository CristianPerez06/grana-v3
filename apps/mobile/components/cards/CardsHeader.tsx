import { useRouter } from 'expo-router'
import { Plus } from 'lucide-react-native'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '../ui/PageHeader'
import { db } from '../../lib/backend'
import { getTodayAR } from '../../lib/date'
import { useLocale, useT } from '../../lib/locale-context'
import { Button } from '../ui/Button'

export const CardsHeader = () => {
  const t = useT()
  const locale = useLocale()

  const monthLabel = getTodayAR().toLocaleDateString(
    locale === 'en' ? 'en-US' : 'es-AR',
    { month: 'long', year: 'numeric' },
  )

  const countQuery = useQuery({
    queryKey: ['cards', 'count'] as const,
    queryFn: async (): Promise<number> => {
      const { count, error } = await db
        .from('accounts')
        .select('id', { count: 'exact', head: true })
        .eq('type', 'credit')
        .eq('is_active', true)
      if (error) throw error
      return count ?? 0
    },
  })

  const description =
    countQuery.data == null
      ? t('cards.route.subtitle_loading', { month: monthLabel })
      : t('cards.route.subtitle', { count: countQuery.data, month: monthLabel })

  return (
    <PageHeader
      title={t('cards.title')}
      description={description}
      // Root screen of a section reached from the menu: it keeps its link back
      // to Inicio even with the tab bar visible. Fixed href over `router.back()` so the
      // destination is the same coming from the menu, a deep link or the
      // dashboard cards (see spec `page-header`).
      backLink={{ href: '/(app)/dashboard', label: t('nav.dashboard') }}
      actions={<AddCardButton label={t('cards.actions.add_label')} />}
    />
  )
}

// Header CTA: pushes the native /cards/new alta route. The route screen loads
// its own catalog (institutions + networks) and shows a spinner meanwhile, so
// the button itself stays enabled.
const AddCardButton = ({ label }: { label: string }) => {
  const router = useRouter()
  return (
    <Button onPress={() => router.push('/(app)/cards/new')} className="w-auto">
      <Plus size={16} color="white" strokeWidth={3} />
      {label}
    </Button>
  )
}

