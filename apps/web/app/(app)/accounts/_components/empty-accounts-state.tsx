import Link from 'next/link'
import { Plus } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export const EmptyAccountsState = async () => {
  const t = await getTranslations('accounts')
  return (
    <Card className="grid min-h-[280px] place-items-center px-6 py-12 text-center">
      <div className="max-w-sm">
        <p className="text-lg font-semibold text-text">{t('empty.title')}</p>
        <p className="mt-2 text-sm text-text-soft">{t('empty.description')}</p>
        <Button asChild variant="primary" className="mt-6 w-auto">
          <Link href="/accounts/new">
            <Plus className="size-4" aria-hidden />
            {t('actions.create')}
          </Link>
        </Button>
      </div>
    </Card>
  )
}
