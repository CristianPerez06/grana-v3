import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { Clock } from 'lucide-react-native'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import {
  reviewAlertTone,
  reviewFeedState,
  reviewScreenHref,
  type ReviewAlertTone,
} from '@grana/recurrences'
import { getPendingRecurrences } from '../../lib/recurrences/queries'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'

const BADGE_TONE: Record<ReviewAlertTone, { box: string; text: string }> = {
  due: { box: 'bg-warning', text: 'text-white' },
  upcoming: { box: 'bg-white', text: 'text-slate' },
}

// The review alert as a header button — Actividad's form of it (spec
// `recurring-occurrences`). Same query and state as `ReviewPendingAlert`, so
// the cache is shared with the alert and the review screen: resolving there and
// coming back finds this already up to date.
//
// Unlike the alert it reserves NO space while reading and renders nothing when
// there is nothing to review, so the header never changes height and the
// filters bar and the list stay put.
//
// A failed read renders nothing too — on Actividad, failing and having nothing
// are the same (PO decision, `tidy-activity-screen`). It is not hidden from the
// person: Inicio and the review screen still say the read failed and offer a
// retry. A refresh that fails over rows already read keeps showing those rows.
// Mirrors `apps/web/lib/recurrences/components/review-pending-button.tsx` below `md`.
export function ReviewPendingButton() {
  const t = useT()
  const router = useRouter()
  const query = useQuery({
    queryKey: ['recurrences', 'pending'] as const,
    queryFn: getPendingRecurrences,
    // Same reason as the alert: the read has its own deadline, and a silent
    // retry on top of it would look like having nothing to review.
    retry: false,
  })
  const feed = reviewFeedState(query)

  if (feed.kind !== 'list') return null

  const pending = query.data ?? []
  const tone = reviewAlertTone(pending, formatDateISO(getTodayAR()))

  return (
    // 32pt — the height of the title's line — so the navy band does not grow
    // when the button shows up. `hitSlop` gives back the 44pt touch target
    // (web uses `::after` for the same thing).
    <Pressable
      onPress={() => router.push(reviewScreenHref('transactions'))}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={t('recurrences.pending.alert', { count: pending.length })}
      className="h-8 w-8 items-center justify-center rounded-[10px] border border-navy-border bg-navy-soft active:opacity-80"
    >
      <Clock size={18} color={colors.white} />
      <View
        className={`absolute -right-1.5 -top-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-navy px-1 ${BADGE_TONE[tone].box}`}
      >
        <Text className={`text-[10px] font-extrabold ${BADGE_TONE[tone].text}`}>
          {pending.length}
        </Text>
      </View>
    </Pressable>
  )
}
