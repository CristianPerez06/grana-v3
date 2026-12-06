import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Clock } from 'lucide-react-native'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import {
  reviewAlertTone,
  reviewFeedState,
  reviewScreenHref,
  type ReviewOrigin,
} from '@grana/recurrences'
import { getPendingRecurrences } from '../../lib/recurrences/queries'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { SkeletonBlock } from '../ui/SkeletonBlock'
import { RecurrenceFailureNotice } from './MaterializationNotice'

// One line that says how many occurrences are waiting for review, and leads to
// the screen where they are resolved. Mounted on the dashboard, Movimientos and
// the recurrences hub, in place of the collapsible block that used to hold the
// rows themselves — with many occurrences that block took half of each screen.
//
// Gold when anything has already arrived (`reviewAlertTone`, shared with web),
// slate when every occurrence is still in the future. Renders nothing when there
// is nothing to review — but a failed read is NOT nothing, so it says so.
//
// Same query key as the review screen: resolving there and coming back finds
// this already up to date.
export function ReviewPendingAlert({ origin }: { origin: ReviewOrigin }) {
  const t = useT()
  const router = useRouter()
  // Same reason as the screen: the read has its own 15s deadline, and a silent
  // retry on top of it is a screen that looks like having nothing to review.
  const query = useQuery({
    queryKey: ['recurrences', 'pending'] as const,
    queryFn: getPendingRecurrences,
    retry: false,
  })
  const feed = reviewFeedState(query)

  if (feed.kind === 'loading') {
    // The alert's own height, so the screen does not jump when it arrives.
    return <SkeletonBlock className="h-[62px] w-full rounded-2xl" />
  }
  if (feed.kind === 'unreadable') {
    return (
      <RecurrenceFailureNotice
        title={t('recurrences.materialization.read_failed_title')}
        body={t('recurrences.materialization.read_failed_body')}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    )
  }
  if (feed.kind === 'empty') return null

  const pending = query.data ?? []
  const due = reviewAlertTone(pending, formatDateISO(getTodayAR())) === 'due'

  return (
    // The whole row is the target and it is taller than 44pt, so it needs no
    // `hitSlop` — the platform divergence web solves with `::after` does not
    // arise here, nor on web, for a full-width row.
    <Pressable
      onPress={() => router.push(reviewScreenHref(origin))}
      accessibilityRole="button"
      className={`flex-row items-center gap-3 rounded-2xl border bg-card px-3.5 py-3 active:bg-page ${
        due ? 'border-warning-border' : 'border-border'
      }`}
    >
      <View
        className={`h-[38px] w-[38px] items-center justify-center rounded-xl ${
          due ? 'bg-warning-bg' : 'bg-slate-soft'
        }`}
      >
        <Clock size={20} color={due ? colors.warning : colors.slate} />
      </View>
      <Text className="min-w-0 flex-1 text-[15px] font-bold text-text">
        {t('recurrences.pending.alert', { count: pending.length })}
      </Text>
      <ChevronRight size={20} color={colors.textSoft} />
    </Pressable>
  )
}
