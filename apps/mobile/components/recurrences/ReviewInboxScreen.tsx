import { useState, type ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Check, Clock, Repeat, Undo2, X } from 'lucide-react-native'
import { formatDateISO, getTodayAR } from '@grana/money-logic'
import { reviewFeedState, reviewInboxAllClear } from '@grana/recurrences'
import { useReviewInbox } from '../../lib/recurrences/use-review-inbox'
import { useT } from '../../lib/locale-context'
import { colors } from '../../lib/colors'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { SkeletonBlock } from '../ui/SkeletonBlock'
import { RecurrenceFailureNotice } from './MaterializationNotice'
import { PendingRecurrencesList } from './PendingRecurrencesList'
import { RecurrenceSuggestionCard } from './RecurrenceSuggestionCard'
import { PendingReimbursementsList } from '../transactions/PendingReimbursementsList'

type Notice = { message: string; ruleId?: string }

// Each section's accent, from the tokens: gold for Vencimientos, slate for
// Reintegros a confirmar, neutral for Sugerencias.
const ACCENT = {
  gold: { box: 'bg-warning-bg', text: 'text-warning-deep', icon: colors.warning },
  slate: { box: 'bg-slate-soft', text: 'text-slate', icon: colors.slate },
  plain: { box: 'bg-border-soft', text: 'text-text-muted', icon: colors.textMuted },
} as const

function SectionHead({
  Icon,
  accent,
  title,
  count,
  hint,
}: {
  Icon: typeof Clock
  accent: keyof typeof ACCENT
  title: string
  count?: number
  hint?: string
}) {
  const tone = ACCENT[accent]
  return (
    <View className="gap-0.5">
      <View className="flex-row items-center gap-2">
        <View className={`h-7 w-7 items-center justify-center rounded-[9px] ${tone.box}`}>
          <Icon size={16} color={tone.icon} />
        </View>
        <Text accessibilityRole="header" className="text-[15px] font-extrabold text-text">
          {title}
        </Text>
        {count != null ? (
          <Text
            className={`overflow-hidden rounded-full px-2 py-0.5 text-[12px] font-bold ${tone.box} ${tone.text}`}
          >
            {count}
          </Text>
        ) : null}
      </View>
      {hint ? <Text className="text-[12px] text-text-muted">{hint}</Text> : null}
    </View>
  )
}

function Section({ children }: { children: ReactNode }) {
  return <View className="gap-3">{children}</View>
}

// The «Por revisar» screen's body: everything waiting for the person's answer, in
// three sections, always in this order — Vencimientos, Reintegros a confirmar,
// Sugerencias. A section with nothing to show is not rendered, not even its
// title, and nothing folds. Web's twin is `review-pending-screen.tsx`.
//
// Reads through `useReviewInbox`, the cache the header button uses. The screen
// owns the ONE success notice (each section reports through `onResolved`) and
// «todo al día», which needs both money reads arrived and empty. A section whose
// read failed says so in its place, with a retry; the suggestion just leaves.
export function ReviewInboxScreen({ onBack }: { onBack: () => void }) {
  const t = useT()
  const router = useRouter()
  const { instances, reimbursements, suggestion } = useReviewInbox()
  const [notice, setNotice] = useState<Notice | null>(null)
  const todayISO = formatDateISO(getTodayAR())

  // A FAILED READ IS NOT AN EMPTY LIST: «todo al día» would be a claim a failed
  // read cannot support. `reviewFeedState` keeps the two apart, shared with web.
  const instancesFeed = reviewFeedState(instances)
  const reimbursementsFeed = reviewFeedState(reimbursements)
  const allClear = reviewInboxAllClear({ instances, reimbursements })
  const loading = instancesFeed.kind === 'loading' || reimbursementsFeed.kind === 'loading'

  const onResolved = (message: string) => setNotice({ message })

  if (loading) {
    return (
      <View className="gap-3">
        <SkeletonBlock className="h-32 w-full rounded-2xl" />
        <SkeletonBlock className="h-32 w-full rounded-2xl" />
      </View>
    )
  }

  return (
    <View className="gap-5">
      {notice ? (
        <View className="flex-row items-center justify-between gap-2 rounded-xl border border-emerald/30 bg-emerald-soft px-3 py-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Check size={16} color={colors.emeraldDeep} />
            <Text className="min-w-0 flex-shrink text-[13px] font-medium text-emerald-deep">
              {notice.message}
            </Text>
            {notice.ruleId ? (
              <Pressable
                onPress={() => router.push(`/activity/recurring/${notice.ruleId}`)}
                accessibilityRole="link"
                hitSlop={10}
              >
                <Text className="text-[13px] font-bold text-emerald-deep underline">
                  {t('recurrences.review_inbox.view_rule')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => setNotice(null)}
            accessibilityRole="button"
            accessibilityLabel={t('recurrences.review_inbox.close_notice')}
            hitSlop={10}
          >
            <X size={14} color={colors.emeraldDeep} />
          </Pressable>
        </View>
      ) : null}

      {allClear ? (
        // NOT an empty screen and NOT a redirect: resolving the last one leaves
        // the notice above and says the person is caught up, with the way back in
        // reach. A suggestion, if any, stays below.
        <Card className="items-center gap-2.5 px-6 py-10">
          <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-emerald-soft">
            <Check size={26} color={colors.emeraldDeep} />
          </View>
          <Text className="text-[17px] font-extrabold text-text">
            {t('recurrences.review_inbox.all_clear_title')}
          </Text>
          <Text className="text-center text-sm text-text-muted">
            {t('recurrences.review_inbox.all_clear')}
          </Text>
          <View className="mt-1.5">
            <Button variant="secondary" size="sm" onPress={onBack}>
              {t('recurrences.review_inbox.back')}
            </Button>
          </View>
        </Card>
      ) : null}

      {instancesFeed.kind === 'unreadable' ? (
        <Section>
          <SectionHead Icon={Clock} accent="gold" title={t('recurrences.review_inbox.sections.instances')} />
          <RecurrenceFailureNotice
            title={t('recurrences.materialization.read_failed_title')}
            body={t('recurrences.materialization.read_failed_body')}
            onRetry={() => void instances.refetch()}
            retrying={instances.isFetching}
          />
        </Section>
      ) : instancesFeed.kind === 'list' ? (
        <Section>
          <SectionHead
            Icon={Clock}
            accent="gold"
            title={t('recurrences.review_inbox.sections.instances')}
            count={instances.data?.length}
            hint={t('recurrences.pending.subtitle')}
          />
          {/* Rows are on screen and a refresh failed. They stay, stale and said
              to be so, rather than vanish over a transient failure. */}
          {instancesFeed.refreshFailed ? (
            <RecurrenceFailureNotice
              title={t('recurrences.materialization.refresh_failed_title')}
              body={t('recurrences.materialization.refresh_failed_body')}
              onRetry={() => void instances.refetch()}
              retrying={instances.isFetching}
            />
          ) : null}
          <PendingRecurrencesList instances={instances.data ?? []} onResolved={onResolved} />
        </Section>
      ) : null}

      {reimbursementsFeed.kind === 'unreadable' ? (
        <Section>
          <SectionHead
            Icon={Undo2}
            accent="slate"
            title={t('recurrences.review_inbox.sections.reimbursements')}
          />
          <RecurrenceFailureNotice
            title={t('recurrences.review_inbox.reimbursements_failed_title')}
            body={t('recurrences.review_inbox.reimbursements_failed_body')}
            onRetry={() => void reimbursements.refetch()}
            retrying={reimbursements.isFetching}
          />
        </Section>
      ) : reimbursementsFeed.kind === 'list' ? (
        <Section>
          <SectionHead
            Icon={Undo2}
            accent="slate"
            title={t('recurrences.review_inbox.sections.reimbursements')}
            count={reimbursements.data?.length}
            hint={t('transactions.reimbursement.pending.subtitle')}
          />
          {reimbursementsFeed.refreshFailed ? (
            <RecurrenceFailureNotice
              title={t('recurrences.materialization.refresh_failed_title')}
              body={t('recurrences.materialization.refresh_failed_body')}
              onRetry={() => void reimbursements.refetch()}
              retrying={reimbursements.isFetching}
            />
          ) : null}
          <PendingReimbursementsList
            items={reimbursements.data ?? []}
            todayISO={todayISO}
            onResolved={onResolved}
          />
        </Section>
      ) : null}

      {/* A hint, not money: a failed read just leaves the section out. */}
      {suggestion.data && !suggestion.error ? (
        <Section>
          <SectionHead
            Icon={Repeat}
            accent="plain"
            title={t('recurrences.review_inbox.sections.suggestions')}
          />
          <RecurrenceSuggestionCard
            suggestion={suggestion.data}
            onResolved={(message, ruleId) => setNotice({ message, ruleId })}
          />
        </Section>
      ) : null}
    </View>
  )
}
