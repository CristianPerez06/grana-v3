'use client'

import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { PageHeader } from '@/components/ui/page-header'
import { CreateRecurrenceButton } from './create-recurrence-button'

/**
 * Chrome del root de /activity/recurring. El layout monta este componente
 * en toda ruta bajo /activity/recurring/**; solo se renderiza en el root
 * (`/activity/recurring`) para evitar el doble-header con /[id].
 */
export const RecurrencesHeader = () => {
  const pathname = usePathname()
  const tRec = useTranslations('recurrences')

  if (pathname !== '/activity/recurring') return null

  return (
    <PageHeader
      title={tRec('title')}
      description={tRec('description')}
      backLink={{ href: '/activity', label: tRec('back_label') }}
      actions={<CreateRecurrenceButton />}
    />
  )
}
