import { Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react-native'
import type { MovementKind } from '@grana/money-logic'
import type { SeededRecurrenceInfo } from '@grana/transactions-mutations'
import { isEditableWithMovementForm } from '@grana/movement-form'
import {
  getRecurrenceLinkForTransaction,
  occurrenceAfterDelete,
  recurrenceLinkLabelKey,
  recurrenceTitle,
  type RecurrenceMovementType,
  type SeededRecurrenceResolution,
} from '@grana/recurrences'
import { db } from '../../../../../lib/backend'
import { PageHeader } from '../../../../../components/ui/PageHeader'
import { Card } from '../../../../../components/ui/Card'
import { MovementDetailView } from '../../../../../components/transactions/detail/MovementDetailView'
import { MovementDetailSkeleton } from '../../../../../components/transactions/detail/MovementDetailSkeleton'
import { getMovementDetail } from '../../../../../lib/transactions/queries'
import {
  deleteMovement,
  resolveSeededRecurrenceAndDelete,
} from '../../../../../lib/transactions/mutators'
import { invalidateAfterRecurrenceResolution } from '../../../../../lib/recurrences/invalidate'
import { colors } from '../../../../../lib/colors'
import { useLocale, useT } from '../../../../../lib/locale-context'
import { formatShortDate } from '../../../../../components/transactions/detail/format'
import {
  categoryName,
  movementLabel,
  subcategoryName,
} from '../../../../../components/recurrences/format'

// Section title (navy header) per kind. The hero carries the specific title, so
// the header stays a stable, generic type label — no duplication, visible from
// the first paint (placeholder while the read resolves).
const TITLE_KEY: Record<MovementKind, string> = {
  income: 'transactions.types.income',
  expense: 'transactions.types.expense',
  transfer: 'transactions.types.transfer',
  adjustment: 'transactions.types.adjustment',
  exchange: 'transactions.types.exchange',
  card_payment: 'transactions.card_payment_label',
  installment_purchase: 'transactions.installment_purchase_label',
  reimbursement: 'transactions.reimbursement.label',
}

/**
 * Native movement detail. Thin consumer of `getMovementDetail` (extracted
 * transaction-graph reads + the shared-info mirror). Renders the tone hero +
 * core tiles via `MovementDetailView`, plus the edit/delete affordances gated by
 * `canManage`/`canEdit`/`canDelete` (mirror of web's detail). The topbar
 * (PageHeader) is mounted from the first paint; the loading skeleton sits below
 * it, never covering the back affordance or the actions.
 */
export default function MovementDetailScreen() {
  const t = useT()
  const router = useRouter()
  const locale = useLocale()
  const queryClient = useQueryClient()
  const { txId, from } = useLocalSearchParams<{ txId: string; from?: string }>()
  const fromQuery = from ? `?from=${encodeURIComponent(from)}` : ''

  const query = useQuery({
    queryKey: ['transactions', 'detail', txId] as const,
    queryFn: () => getMovementDetail(txId),
  })

  // DE QUÉ REGLA VIENE ESTE MOVIMIENTO, y si lo originó o el usuario lo vinculó.
  // Web lo muestra desde siempre; nativo no mostraba nada, así que el mismo
  // movimiento decía «generado por una regla» en una pantalla y nada en la otra.
  const linkQuery = useQuery({
    queryKey: ['transactions', 'recurrence-link', txId] as const,
    queryFn: () => getRecurrenceLinkForTransaction(db, txId),
  })

  const data = query.data ?? null
  const notFound = query.isError || (query.isSuccess && data === null)

  // Back resolves the origin (`?from=account:<id>` / `card:<id>`); otherwise it
  // pops the stack (feed → detail, or detail → linked detail), falling back to
  // the feed on a cold deep-link with no history.
  const onBack = () => {
    if (from?.startsWith('account:')) {
      router.push(`/accounts/${from.slice('account:'.length)}`)
      return
    }
    if (from?.startsWith('card:')) {
      router.push(`/cards/${from.slice('card:'.length)}`)
      return
    }
    // A line of «Las cuentas entre ustedes» unfolded (spec `shared`).
    if (from === 'shared') {
      router.push('/home/current-account')
      return
    }
    if (from === 'shared-months') {
      router.push('/home/current-account-months')
      return
    }
    if (router.canGoBack()) {
      router.back()
      return
    }
    router.push('/activity')
  }

  // Edit/delete gating — mirror of web's `global-transaction-detail.tsx`. Only
  // the owner (payer) manages; a paid consumption and an installment child are
  // locked; delete additionally excludes any parent (madre).
  const tx = data?.transaction ?? null
  const actionAccountId = tx
    ? (tx.account_id ?? data?.installmentSiblings?.[0]?.account_id ?? null)
    : null
  const isInstallmentChild = tx ? !tx.is_parent && tx.parent_id != null : false
  // A `paid` card consumption stays EDITABLE (category/description; the amount
  // and date are locked by `getEditableFields` and rejected by the mutator).
  // Deleting it stays blocked. Mirror of web's detail. A reimbursement or a
  // debt settlement has no form to open (spec `movement-detail`), so it never
  // shows «Editar».
  const canEdit =
    !!data?.canManage &&
    actionAccountId != null &&
    !isInstallmentChild &&
    tx != null &&
    isEditableWithMovementForm(tx.type)
  const canDelete =
    !!data?.canManage && actionAccountId != null && !tx?.parent_id && tx?.status !== 'paid'

  const onEdit = () => router.push(`/activity/${txId}/edit${fromQuery}`)

  const confirmDelete = () => {
    if (!data) return
    const warning =
      data.movement.kind === 'card_payment'
        ? t('transactions.detail.actions.delete_warning_card_payment')
        : data.transaction.is_parent
          ? t('transactions.detail.actions.delete_warning_parent')
          : t('transactions.detail.actions.delete_warning_default')
    // If this movement resolves an occurrence, deleting it reopens it (0075,
    // #104): the confirmation says which one, and that the balance changes.
    // Web's twin is `occurrenceNotice` in the detail page.
    const link = linkQuery.data
    let occurrenceNotice: string | null = null
    if (link) {
      const typeLabel = movementLabel(link.movement_type as RecurrenceMovementType, t)
      const ruleName =
        recurrenceTitle({
          description: link.rule.description,
          subcategory: subcategoryName(link.rule.subcategory, t),
          category: categoryName(link.rule.category, t),
          type: typeLabel,
        }) ?? typeLabel
      occurrenceNotice = [
        t('recurrences.link.delete_balance_changes'),
        occurrenceAfterDelete(link) === 'back_to_review' && link.due_date
          ? t('recurrences.link.delete_back_to_review', {
              dueDate: formatShortDate(link.due_date, locale),
              rule: ruleName,
            })
          : link.rule.status === 'deleted'
            ? t('recurrences.link.delete_leaves_history_deleted_rule', { rule: ruleName })
            : t('recurrences.link.delete_leaves_history', { rule: ruleName }),
      ].join(' ')
    }
    const body =
      occurrenceNotice && data.movement.kind !== 'card_payment'
        ? `${warning}\n\n${occurrenceNotice}`
        : warning
    Alert.alert(t('transactions.detail.actions.delete'), body, [
      { text: t('transactions.detail.actions.cancel'), style: 'cancel' },
      {
        text: t('transactions.detail.actions.delete_confirm'),
        style: 'destructive',
        onPress: async () => {
          const result = await deleteMovement(txId, t)
          if (result.ok) {
            finishDeleted()
          } else if ('seededRecurrence' in result) {
            askSeededRecurrence(result.seededRecurrence)
          } else {
            Alert.alert(result.formError)
          }
        },
      },
    ])
  }

  const finishDeleted = () => {
    // The wide helper: deleting a movement can reopen an occurrence (0075), and
    // a shared expense moves the household debt — this one refreshes recurrences,
    // movements, balances, dashboard, cards AND Compartido.
    invalidateAfterRecurrenceResolution(queryClient)
    router.push('/activity')
  }

  // The movement created a recurrence rule, so the DB refuses to delete it until
  // the rule is resolved (FK RESTRICT). Same two choices as web, asked with the
  // native Alert instead of a dialog.
  const askSeededRecurrence = (rule: SeededRecurrenceInfo) => {
    const body = rule.description
      ? t('transactions.seeded_recurrence.body', { rule: rule.description })
      : t('transactions.seeded_recurrence.body_untitled')

    const resolve = async (resolution: SeededRecurrenceResolution) => {
      const result = await resolveSeededRecurrenceAndDelete(txId, rule.id, resolution, t)
      if (result.ok) finishDeleted()
      else Alert.alert(result.formError)
    }

    Alert.alert(t('transactions.seeded_recurrence.title'), body, [
      { text: t('transactions.seeded_recurrence.cancel'), style: 'cancel' },
      {
        text: t('transactions.seeded_recurrence.unlink'),
        onPress: () => void resolve('unlink'),
      },
      {
        text: t('transactions.seeded_recurrence.delete_rule'),
        style: 'destructive',
        onPress: () => void resolve('delete_rule'),
      },
    ])
  }

  const title = data ? t(TITLE_KEY[data.movement.kind]) : '—'

  const actions =
    canEdit || canDelete ? (
      <View className="flex-row items-center gap-1">
        {canDelete && (
          <Pressable
            onPress={confirmDelete}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('transactions.detail.actions.delete')}
            className="h-9 w-9 items-center justify-center rounded-lg"
          >
            <Trash2 size={20} color={colors.white} />
          </Pressable>
        )}
        {canEdit && (
          <Pressable
            onPress={onEdit}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('transactions.detail.actions.edit')}
            className="h-9 w-9 items-center justify-center rounded-lg"
          >
            <Pencil size={20} color={colors.white} />
          </Pressable>
        )}
      </View>
    ) : undefined

  return (
    <View className="flex-1 bg-page">
      <PageHeader
        title={title}
        backLink={{ href: '/activity', label: t('common.back') }}
        onBackPress={onBack}
        actions={actions}
      />
      <ScrollView contentContainerClassName="gap-4 px-6 py-6 pb-16">
        {query.isPending ? (
          <MovementDetailSkeleton />
        ) : notFound || !data ? (
          <Card className="p-8">
            <Text className="text-center text-base font-bold text-text">
              {t('notFound.transactions.title')}
            </Text>
            <Text className="mt-1.5 text-center text-sm text-text-muted">
              {t('notFound.transactions.description')}
            </Text>
          </Card>
        ) : (
          <>
            {/* DE QUÉ REGLA VIENE ESTE MOVIMIENTO. En web esta frase se mudó
                adentro de la tarjeta «Recurrencia», que allá existe; acá el
                detalle nativo no tiene esa tarjeta, así que la frase sigue
                siendo su propia fila —primera del contenido, debajo del
                encabezado— y ya no más angosta que el resto: el `mx-4` se
                sumaba al `px-6` del scroll y la dejaba metida hacia adentro. */}
            {linkQuery.data ? (
              <Pressable
                onPress={() =>
                  // `from` para que la regla rotule su «volver» con este
                  // movimiento, igual que en web. Ir hacia atrás ya funcionaba
                  // —la pila lo resuelve—, pero el rótulo decía «Recurrencias».
                  router.push(
                    `/activity/recurring/${linkQuery.data!.recurrence_id}?from=transaction:${txId}`,
                  )
                }
                className="mb-1 flex-row items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5"
              >
                <Text className="flex-1 text-[13px] text-text-muted">
                  {t(
                    `recurrences.link.label_${recurrenceLinkLabelKey(
                      linkQuery.data.resolution_kind,
                    )}`,
                  )}
                </Text>
              </Pressable>
            ) : null}
            <MovementDetailView data={data} />
          </>
        )}
      </ScrollView>
    </View>
  )
}
