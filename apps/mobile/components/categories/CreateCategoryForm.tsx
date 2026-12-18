import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../ui/Button'
import { FormField } from '../ui/FormField'
import { FormError } from '../ui/FormError'
import { createCategory, type CategoryType } from '../../lib/categories'
import { invalidateAfterCategoryMutation } from '../../lib/categories-invalidate'
import { getHousehold } from '../../lib/shared/queries'
import { useT } from '../../lib/locale-context'
import { HouseholdScopeRow } from './HouseholdScopeRow'
import { useScreenDiscardGuard } from '../layout/use-discard-guard'

const TYPE_OPTIONS: CategoryType[] = ['expense', 'income', 'both']

type Props = {
  /** When provided, a successful create calls this instead of navigating (sheet host closes + refetches). */
  onSuccess?: () => void
}

export function CreateCategoryForm({ onSuccess }: Props = {}) {
  const t = useT()
  const queryClient = useQueryClient()
  const router = useRouter()

  const [name, setName] = useState('')
  const [type, setType] = useState<CategoryType>('expense')
  const [icon, setIcon] = useState('')
  const [color, setColor] = useState('')
  const [household, setHousehold] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Leaving with unsaved changes asks first, by every way out (spec
  // `unsaved-changes`); saving leaves without asking.
  const dirty =
    name !== '' || type !== 'expense' || icon !== '' || color !== '' || household
  const { allowLeave } = useScreenDiscardGuard(dirty)

  // Gates the "Es del hogar" row: without a household there is nothing to put
  // the category into. Same key the dashboard uses for the household read.
  const householdQuery = useQuery({
    queryKey: ['shared', 'household'] as const,
    queryFn: () => getHousehold(),
    retry: false,
  })
  const hasHousehold = householdQuery.data != null

  const handleSubmit = async () => {
    setFormError(null)
    setFieldErrors({})
    setSubmitting(true)
    const result = await createCategory({
      name,
      type,
      icon: icon || null,
      color: color || null,
      scope: household ? 'household' : 'own',
    })
    setSubmitting(false)
    if (result.ok) {
      invalidateAfterCategoryMutation(queryClient)
      allowLeave()
      if (onSuccess) onSuccess()
      else router.back()
      return
    }
    if (result.fieldErrors) {
      setFieldErrors(result.fieldErrors)
    } else {
      setFormError(t(result.errorKey))
    }
  }

  return (
    <View className="flex-col gap-4">
      <FormField
        label={t('settings.categories.form.name_label')}
        value={name}
        onChangeText={setName}
        placeholder={t('settings.categories.form.name_placeholder')}
        error={fieldErrors.name}
      />

      <View className="flex-col gap-1.5">
        <Text className="text-sm font-medium text-text">
          {t('settings.categories.form.type_label')}
        </Text>
        <View className="flex-row gap-2">
          {TYPE_OPTIONS.map((option) => {
            const active = type === option
            return (
              <Pressable
                key={option}
                onPress={() => setType(option)}
                className={`flex-1 rounded-xl border px-3 py-2 ${
                  active ? 'border-emerald bg-emerald-soft' : 'border-border-soft bg-card'
                }`}
              >
                <Text
                  className={`text-center text-sm ${
                    active ? 'font-semibold text-text' : 'text-text-soft'
                  }`}
                >
                  {t(`settings.categories.types.${option}`)}
                </Text>
              </Pressable>
            )
          })}
        </View>
        {fieldErrors.type && (
          <Text className="text-xs text-error">{fieldErrors.type}</Text>
        )}
      </View>

      <FormField
        label={t('settings.categories.form.icon_label')}
        value={icon}
        onChangeText={setIcon}
        placeholder={t('settings.categories.form.icon_placeholder')}
        error={fieldErrors.icon}
      />

      <FormField
        label={t('settings.categories.form.color_label')}
        value={color}
        onChangeText={setColor}
        placeholder={t('settings.categories.form.color_placeholder')}
        autoCapitalize="none"
        error={fieldErrors.color}
      />

      {hasHousehold && <HouseholdScopeRow checked={household} onChange={setHousehold} />}

      <FormError message={formError} />

      <Button onPress={handleSubmit} loading={submitting}>
        {t('settings.categories.form.submit_create')}
      </Button>
    </View>
  )
}
