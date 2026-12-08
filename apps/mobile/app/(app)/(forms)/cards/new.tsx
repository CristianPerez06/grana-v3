import { Text } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { FormScreen } from '../../../../components/layout/FormScreen'
import { useFormExit } from '../../../../components/layout/form-modal-options'
import { CreateCardForm } from '../../../../components/cards/CreateCardForm'
import { CreateCardFormSkeleton } from '../../../../components/cards/CreateCardFormSkeleton'
import { useInstitutions } from '../../../../lib/accounts/queries'
import { getCardNetworks } from '../../../../lib/cards/queries'
import { useT } from '../../../../lib/locale-context'

export default function NewCardScreen() {
  const t = useT()
  const { backLink, close } = useFormExit('/(app)/cards')
  const institutionsQ = useInstitutions()
  const networksQ = useQuery({
    queryKey: ['cards', 'networks'] as const,
    queryFn: getCardNetworks,
  })

  const pending = institutionsQ.isPending || networksQ.isPending
  const failed = institutionsQ.isError || networksQ.isError || !institutionsQ.data || !networksQ.data

  return (
    <FormScreen
      title={t('cards.new.title')}
      backLink={backLink}
      onBackPress={close}
      contentClassName="px-6 py-6"
    >
      {pending ? (
        <CreateCardFormSkeleton />
      ) : failed ? (
        <Text className="text-center text-sm text-text-muted">{t('cards.route.wallet_error')}</Text>
      ) : (
        <CreateCardForm institutions={institutionsQ.data} networks={networksQ.data} />
      )}
    </FormScreen>
  )
}
