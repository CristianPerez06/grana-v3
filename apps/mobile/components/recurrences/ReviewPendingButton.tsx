import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Clock } from 'lucide-react-native'
import {
  reviewInboxLabel,
  reviewScreenHref,
  type ReviewInboxState,
  type ReviewOrigin,
} from '@grana/recurrences'
import { useReviewInbox } from '../../lib/recurrences/use-review-inbox'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'

// Tones from the design tokens, never a hex: gold when a vencimiento already
// arrived, slate otherwise.
const BADGE_TONE = {
  due: { box: 'bg-warning', text: 'text-white' },
  neutral: { box: 'bg-white', text: 'text-slate' },
} as const

function badgeOf(state: Exclude<ReviewInboxState, { kind: 'hidden' }>) {
  if (state.kind === 'suggestion-only') return null
  return {
    text: String(state.total),
    tone: state.tone === 'due' ? BADGE_TONE.due : BADGE_TONE.neutral,
  }
}

// The «Por revisar» button: the one announcement of what is waiting for an
// answer, the same on the dashboard, Actividad and the hub (spec
// `recurring-occurrences`). What it shows is decided by `reviewInboxState`,
// shared with web.
//
// It reserves NO space while reading and renders nothing when nothing is pending
// or suggested, so the header never changes height and the content stays put. A
// failed money read with nothing cached renders nothing too, exactly as while
// reading: the header carries no error notices (#258), and the next read that
// works — refetched when the app comes back to the foreground — brings the number
// back. Only a suggestion: the bare icon.
// Mirrors `apps/web/lib/recurrences/components/review-pending-button.tsx` below `md`.
export function ReviewPendingButton({ origin }: { origin: ReviewOrigin }) {
  const t = useT()
  const router = useRouter()
  const { state } = useReviewInbox()
  if (state.kind === 'hidden') return null

  const label = reviewInboxLabel(state)
  const badge = badgeOf(state)

  return (
    // 32pt — the height of the title's line — so the navy band does not grow
    // when the button shows up. `hitSlop` gives back the 44pt touch target
    // (web uses `::after` for the same thing).
    <Pressable
      onPress={() => router.push(reviewScreenHref(origin))}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label ? t(`recurrences.${label.key}`, label.params) : undefined}
      className="h-8 w-8 items-center justify-center rounded-[10px] border border-navy-border bg-navy-soft active:opacity-80"
    >
      <Clock size={18} color={colors.white} />
      {badge ? (
        <View
          className={`absolute -right-1.5 -top-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-navy px-1 ${badge.tone.box}`}
        >
          <Text className={`text-[10px] font-extrabold ${badge.tone.text}`}>{badge.text}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}
