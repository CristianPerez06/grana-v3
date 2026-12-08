import { FormScreen } from '../../../../../components/layout/FormScreen'
import { useFormExit } from '../../../../../components/layout/form-modal-options'
import { CreateCategoryForm } from '../../../../../components/categories/CreateCategoryForm'
import { useT } from '../../../../../lib/locale-context'

export default function NewCategoryScreen() {
  const t = useT()
  const { backLink, close } = useFormExit('/(app)/settings/categories')

  return (
    <FormScreen
      title={t('settings.categories.new.title')}
      backLink={backLink}
      onBackPress={close}
      contentClassName="px-6 py-6"
    >
      <CreateCategoryForm />
    </FormScreen>
  )
}
