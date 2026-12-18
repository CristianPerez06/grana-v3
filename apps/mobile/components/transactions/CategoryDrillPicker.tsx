import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import type {
  CategoryDrillCategory,
  CategoryDrillPickerProps,
  CategoryDrillSubcategory,
} from '@grana/ui-contracts'
import { SheetRow } from '../ui/SelectField'
import { SelectSheet } from '../ui/SelectSheet'
import { colors } from '../../lib/colors'

/**
 * The category list with one level of subcategory drill — the movement form's
 * choice, shared with the filter panel (spec `activity`). Mirror of web's
 * `CategoryDrillPicker` through the shared contract. Native shows it in its own
 * sheet, so it adds `visible`/`onClose`/`title` (the web list lives inside the
 * host's popover); and it always splits the drill: tapping the row picks the
 * whole category, its chevron opens the subcategories.
 */
export function CategoryDrillPicker({
  visible,
  onClose,
  title,
  categories,
  categoryId,
  subcategoryId,
  onPick,
  wholeCategoryLabel,
  drillLabel,
  header,
  footer,
}: CategoryDrillPickerProps & { visible: boolean; onClose: () => void; title: string }) {
  const [drillId, setDrillId] = useState<string | null>(null)
  const drill = drillId ? categories.find((c) => c.id === drillId) ?? null : null

  const close = () => {
    setDrillId(null)
    onClose()
  }
  const pick = (catId: string, subId: string | null) => {
    onPick(catId, subId)
    close()
  }
  const badgeText = (item: CategoryDrillCategory | CategoryDrillSubcategory) =>
    item.badges?.map((b) => b.label).join(' · ') || undefined

  return (
    <SelectSheet<CategoryDrillCategory | CategoryDrillSubcategory>
      visible={visible}
      onClose={close}
      title={title}
      items={drill ? drill.subcategories : categories}
      keyExtractor={(item) => item.id}
      header={
        drill ? (
          <View className="pb-1">
            <Pressable onPress={() => setDrillId(null)} accessibilityRole="button" className="flex-row items-center gap-1.5 py-3">
              <ChevronLeft size={18} color={colors.textMuted} />
              <Text className="text-sm font-semibold text-text-muted">{drill.label}</Text>
            </Pressable>
            <SheetRow
              primary={wholeCategoryLabel}
              selected={categoryId === drill.id && !subcategoryId}
              onPress={() => pick(drill.id, null)}
            />
          </View>
        ) : (
          header
        )
      }
      footer={drill ? undefined : footer}
      renderRow={(item) => {
        if ('subcategories' in item) {
          const drillable = item.subcategories.length > 0
          return (
            <SheetRow
              leading={item.leading}
              primary={item.label}
              secondary={badgeText(item)}
              selected={categoryId === item.id && !subcategoryId}
              trailing={
                drillable ? (
                  // Its own Pressable: RN routes the touch to the child.
                  <Pressable
                    onPress={() => setDrillId(item.id)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={drillLabel(item.label)}
                  >
                    <ChevronRight size={18} color={colors.textSoft} />
                  </Pressable>
                ) : undefined
              }
              onPress={() => pick(item.id, null)}
            />
          )
        }
        return (
          <SheetRow
            primary={item.label}
            secondary={badgeText(item)}
            selected={subcategoryId === item.id}
            onPress={() => {
              if (drill) pick(drill.id, item.id)
            }}
          />
        )
      }}
    />
  )
}
