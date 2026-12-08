import { useLocalSearchParams } from 'expo-router'
import { FormScreen } from '../../../../../../../components/layout/FormScreen'
import { useFormExit } from '../../../../../../../components/layout/form-modal-options'
import { CreateSubcategoryForm } from '../../../../../../../components/categories/CreateSubcategoryForm'
import { useT } from '../../../../../../../lib/locale-context'

export default function NewSubcategoryScreen() {
  const t = useT()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { backLink, close } = useFormExit(`/(app)/settings/categories/${id ?? ''}/subcategories`)

  return (
    <FormScreen
      title={t('settings.categories.subcategories.new.title')}
      backLink={backLink}
      onBackPress={close}
      contentClassName="px-6 py-6"
    >
      {id ? <CreateSubcategoryForm categoryId={id} /> : null}
    </FormScreen>
  )
}
