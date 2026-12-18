import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Check, ChevronDown } from 'lucide-react-native'
import type { MultiSelectOption, MultiSelectProps } from '@grana/ui-contracts'
import { SelectSheet } from './SelectSheet'
import { colors } from '../../lib/colors'

type Row = { kind: 'section'; title: string; ids: string[] } | { kind: 'option'; option: MultiSelectOption }

/**
 * A closed field that opens a sheet where several options can be marked, in
 * sections — mirror of web's `MultiSelect` through the shared contract. Each
 * section has a green «mark all», which turns into «clear all» once complete;
 * each row carries a circle on the right that fills green with a tick.
 */
export function MultiSelect({
  value,
  sections,
  onValueChange,
  summary,
  badge,
  selectAllLabel,
  clearAllLabel,
  ariaLabel,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false)
  const marked = new Set(value)
  const rows: Row[] = sections.flatMap((s) => [
    { kind: 'section' as const, title: s.title, ids: s.options.map((o) => o.value) },
    ...s.options.map((option) => ({ kind: 'option' as const, option })),
  ])

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={ariaLabel}
        className="min-h-[48px] flex-row items-center gap-2 rounded-xl border border-border bg-card px-3 py-2"
      >
        <Text
          className={`flex-1 text-base ${value.length ? 'font-semibold text-text' : 'text-text-soft'}`}
          numberOfLines={1}
        >
          {summary}
        </Text>
        {badge != null && badge > 0 && (
          <View className="h-5 min-w-5 items-center justify-center rounded-full bg-text px-1.5">
            <Text className="text-xs font-semibold text-card">{badge}</Text>
          </View>
        )}
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>
      <SelectSheet<Row>
        visible={open}
        onClose={() => setOpen(false)}
        title={ariaLabel}
        items={rows}
        keyExtractor={(row) => (row.kind === 'section' ? `s:${row.title}` : row.option.value)}
        renderRow={(row) => {
          if (row.kind === 'section') {
            const complete = row.ids.length > 0 && row.ids.every((id) => marked.has(id))
            return (
              <View className="flex-row items-center justify-between pb-1 pt-3">
                <Text className="text-xs font-bold uppercase tracking-wider text-text-soft">{row.title}</Text>
                <Pressable
                  onPress={() =>
                    onValueChange(
                      complete
                        ? value.filter((v) => !row.ids.includes(v))
                        : [...value, ...row.ids.filter((v) => !marked.has(v))],
                    )
                  }
                  accessibilityRole="button"
                  hitSlop={10}
                >
                  <Text className="text-sm font-semibold text-emerald">
                    {complete ? clearAllLabel : selectAllLabel}
                  </Text>
                </Pressable>
              </View>
            )
          }
          const on = marked.has(row.option.value)
          return (
            <Pressable
              onPress={() =>
                onValueChange(on ? value.filter((v) => v !== row.option.value) : [...value, row.option.value])
              }
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              className="flex-row items-center gap-3 border-b border-border-soft py-3"
            >
              {row.option.leading}
              <Text className="flex-1 text-base text-text" numberOfLines={1}>
                {row.option.label}
              </Text>
              <View
                className={`h-5 w-5 items-center justify-center rounded-full border-2 ${
                  on ? 'border-emerald bg-emerald' : 'border-border'
                }`}
              >
                {on && <Check size={12} strokeWidth={3} color={colors.card} />}
              </View>
            </Pressable>
          )
        }}
      />
    </>
  )
}
