import { useCallback, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { PageHeader } from '../../../../../components/ui/PageHeader'
import { CategoryList } from '../../../../../components/categories/CategoryList'
import { CategoryListSkeleton } from '../../../../../components/categories/CategoryListSkeleton'
import { getAllCategories, type CategoryWithSubcategories } from '../../../../../lib/categories'
import { db } from '../../../../../lib/backend'
import { useT } from '../../../../../lib/locale-context'
import { TabBarSpacer } from '../../../../../components/layout/TabBar'

export default function CategoriesScreen() {
  const t = useT()
  const router = useRouter()
  const [categories, setCategories] = useState<CategoryWithSubcategories[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fetchCategories = useCallback(async () => {
    try {
      const userId = await db.getUserId()
      if (!userId) {
        setError(t('settings.categories.errors.generic'))
        return
      }
      const result = await getAllCategories(userId)
      setCategories(result)
      setError(null)
    } catch {
      setError(t('settings.categories.errors.generic'))
    }
  }, [t])

  // Re-fetch every time the screen returns to focus (e.g. after archiving /
  // deleting from a child route). The Stack keeps the list screen mounted, so a
  // plain `useEffect` would only fire on first mount and miss those transitions.
  useFocusEffect(
    useCallback(() => {
      void fetchCategories()
    }, [fetchCategories]),
  )

  return (
    <View className="flex-1 bg-page">
      <PageHeader
        title={t('settings.categories.label')}
        description={t('settings.categories.description')}
        backLink={{ href: '/(app)/settings', label: t('settings.title') }}
        actions={
          <Pressable
            onPress={() => router.push('/(app)/settings/categories/new')}
            className="rounded-xl bg-emerald px-4 py-2"
            accessibilityRole="button"
          >
            <Text className="text-sm font-semibold text-white">
              {t('settings.categories.actions.add')}
            </Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerClassName="px-6 py-6">
        {error ? (
          <Text className="text-sm text-error">{error}</Text>
        ) : categories === null ? (
          <CategoryListSkeleton />
        ) : (
          <CategoryList categories={categories} onChanged={fetchCategories} />
        )}
        <TabBarSpacer />
      </ScrollView>
    </View>
  )
}
