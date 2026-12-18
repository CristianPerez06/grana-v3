import { getTranslations } from 'next-intl/server'
import { Card } from '@/components/ui/card'
import type { Institution } from '@/lib/accounts/types'
import { CreateAccountButton } from './create-account-button'

type Props = {
  institutions: Institution[]
}

/**
 * No active cash or bank account left. Its «Crear cuenta» opens the same create
 * drawer as the header's button — there is no create page (spec
 * `web-app-shell`), the same way the empty card wallet reuses `AddCardButton`.
 */
export const EmptyAccountsState = async ({ institutions }: Props) => {
  const t = await getTranslations('accounts')
  return (
    <Card className="grid min-h-[280px] place-items-center px-6 py-12 text-center">
      <div className="max-w-sm">
        <p className="text-lg font-semibold text-text">{t('empty.title')}</p>
        <p className="mt-2 text-sm text-text-soft">{t('empty.description')}</p>
        <div className="mt-6 flex justify-center">
          <CreateAccountButton institutions={institutions} />
        </div>
      </div>
    </Card>
  )
}
