import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Check, ChevronDown, Undo2, X } from 'lucide-react-native'
import type { PendingReimbursementVM } from '@grana/transactions'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { PendingReimbursementsList } from '../transactions/PendingReimbursementsList'

type Props = {
  items: PendingReimbursementVM[]
  /** Financial "today" (AR) for the default received date. */
  todayISO: string
}

// The foldable «Reintegros a confirmar» block of the account detail — web's
// twin is `apps/web/lib/transactions/components/pending-reimbursements-block.tsx`,
// and it behaves the same: open with one pending reintegro, folded with several
// so it stays a thin header above the history; its own success notice, seen only
// while open. The subtitle is left out, as web leaves it out at phone width.
//
// The screen renders this only while the account has pending reintegros, so
// resolving the last one removes the whole block, notice included — exactly what
// web's container does. That is a decision, not an oversight (spec
// `reimbursements`).
export function PendingReimbursementsBlock({ items, todayISO }: Props) {
  const t = useT()
  const [notice, setNotice] = useState<string | null>(null)
  const [isOpen, setIsOpen] = useState(items.length <= 1)

  return (
    <View className="overflow-hidden rounded-[22px] border border-slate/25 bg-card">
      <Pressable
        onPress={() => setIsOpen((open) => !open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: isOpen }}
        className="flex-row items-center gap-3 px-4 pb-3.5 pt-4 active:bg-state-pressed"
      >
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-slate-soft">
          <Undo2 size={20} color={colors.slate} />
        </View>
        <Text
          accessibilityRole="header"
          className="min-w-0 flex-1 text-[15px] font-extrabold text-text"
          numberOfLines={1}
        >
          {t('transactions.reimbursement.pending.title')}
        </Text>
        <Text className="shrink-0 overflow-hidden rounded-full bg-slate-soft px-2.5 py-1 text-[12px] font-bold text-slate">
          {t('transactions.reimbursement.pending.count', { count: items.length })}
        </Text>
        <View style={{ transform: [{ rotate: isOpen ? '0deg' : '-90deg' }] }}>
          <ChevronDown size={20} color={colors.textMuted} />
        </View>
      </Pressable>

      {isOpen && notice ? (
        <View className="mx-4 mb-3 flex-row items-center justify-between gap-2 rounded-xl border border-emerald/30 bg-emerald-soft px-3 py-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Check size={16} color={colors.emeraldDeep} />
            <Text className="min-w-0 flex-shrink text-[13px] font-medium text-emerald-deep">
              {notice}
            </Text>
          </View>
          <Pressable
            onPress={() => setNotice(null)}
            accessibilityRole="button"
            accessibilityLabel={t('transactions.reimbursement.pending.close_notice')}
            hitSlop={10}
          >
            <X size={14} color={colors.emeraldDeep} />
          </Pressable>
        </View>
      ) : null}

      {isOpen ? (
        <View className="border-t border-border-soft">
          <PendingReimbursementsList items={items} todayISO={todayISO} onResolved={setNotice} bare />
        </View>
      ) : null}
    </View>
  )
}
