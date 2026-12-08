import { Text } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { FormScreen } from '../../../../../components/layout/FormScreen'
import { useFormExit } from '../../../../../components/layout/form-modal-options'
import { EditAccountForm } from '../../../../../components/accounts/EditAccountForm'
import { EditAccountFormSkeleton } from '../../../../../components/accounts/EditAccountFormSkeleton'
import { useAccountDetail, useInstitutions } from '../../../../../lib/accounts/queries'
import { useT } from '../../../../../lib/locale-context'

export default function EditAccountScreen() {
  const t = useT()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { backLink, close } = useFormExit(`/(app)/accounts/${id}`)
  const accountQ = useAccountDetail(id)
  const institutionsQ = useInstitutions()

  const ready = accountQ.data && institutionsQ.data

  return (
    <FormScreen
      title={t('accounts.edit_title')}
      backLink={backLink}
      onBackPress={close}
      contentClassName="px-6 py-6"
    >
      {accountQ.isPending || institutionsQ.isPending ? (
        <EditAccountFormSkeleton />
      ) : accountQ.isError || !ready ? (
        <Text className="text-center text-sm text-text-muted">
          {t('accounts.errors.account_not_found')}
        </Text>
      ) : (
        <EditAccountForm account={accountQ.data!} institutions={institutionsQ.data!} />
      )}
    </FormScreen>
  )
}
