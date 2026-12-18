import { Pressable, Text, View } from 'react-native'
import {
  AlertTriangle,
  ArrowDownLeft,
  CheckCircle2,
  ArrowLeftRight,
  Coins,
  CreditCard,
  RotateCw,
  Scale,
  Tag,
  Users,
} from 'lucide-react-native'
import { formatARS, formatUSD } from '@grana/i18n-messages'
import {
  legInCurrency,
  resolveMovementView,
  type BalanceCurrency,
  type MovementKind,
  type MovementPerspective,
} from '@grana/money-logic'
import {
  rowHasCardBadge,
  rowIsCardPending,
  rowTitleAndTaxonomy,
  rowTone,
  sharedRowInfo,
  toMovementViewInput,
  type FinancialMovement,
} from '@grana/transactions'
import { CategoryGlyph } from '../transactions/CategoryGlyph'
import { useShowCents } from '../../lib/preferences-context'
import { useT } from '../../lib/locale-context'
import { accountColors, colors } from '../../lib/colors'
import { toneToClass } from './tone'

/** Lucide icon for the "structure" family (movements with no category). */
const structureIcon: Partial<Record<MovementKind, typeof Tag>> = {
  transfer: ArrowLeftRight,
  exchange: Coins,
  adjustment: Scale,
  card_payment: CreditCard,
}

/** Fallback icon for categorized movements without a category emoji. */
const categorizedFallbackIcon: Partial<Record<MovementKind, typeof Tag>> = {
  income: ArrowDownLeft,
  expense: Tag,
  installment_purchase: CreditCard,
  reimbursement: ArrowDownLeft,
}

const typeLabelKey: Record<MovementKind, string> = {
  income: 'transactions.types.income',
  expense: 'transactions.types.expense',
  transfer: 'transactions.types.transfer',
  adjustment: 'transactions.types.adjustment',
  exchange: 'transactions.types.exchange',
  card_payment: 'transactions.card_payment_label',
  installment_purchase: 'transactions.installment_purchase_label',
  reimbursement: 'transactions.reimbursement.label',
}

const formatAmount = (amount: number, currency: 'ARS' | 'USD', showCents: boolean) =>
  currency === 'ARS' ? formatARS(amount, showCents) : formatUSD(amount, showCents)

// Account display: institution leads, the account's own name is the fallback
// (cash/wallet accounts have no institution).
const accountLabel = (name: string | null, institutionName: string | null | undefined): string =>
  institutionName?.trim() || name || '?'

type Props = {
  movement: FinancialMovement
  perspective: MovementPerspective
  /** Position of a card installment (1 of 6): a segment bar and «1/6» under the amount. */
  installment?: { n: number; total: number } | null
  /** Whether this movement confirmed an occurrence of a recurring rule (↻). */
  isRecurrent?: boolean
  /** Dated after today: dashed icon border and a gray amount. */
  isFuture?: boolean
  /** Card statement: the row's charge is already paid — a check beside the amount. */
  paid?: boolean
  /** Show the owning account in the subtitle (only when the person has several). */
  showAccount?: boolean
  /** Navigate to the movement detail on tap. Absent ⇒ the row renders flat
   *  (non-navigable) — the account/card panes keep their inert rows. */
  onPress?: () => void
  /** Account balance per currency AFTER this movement (account detail, no filters). */
  runningBalanceSnapshot?: Record<BalanceCurrency, number> | null
  /**
   * Account detail currency lens (ARS | USD): only this currency's leg and
   * balance. A same-account exchange shows its outgoing leg in one lens and its
   * incoming leg in the other. Absent ⇒ the movement's own currency and, for
   * that exchange, both legs. Same rule as the web row.
   */
  currencyLens?: BalanceCurrency | null
  /**
   * Who is looking, so a shared row can say who paid («Pagaste» / «Pagó
   * {nombre}») and show «Tu parte» under the total (spec `shared`). Actividad
   * passes it; same prop as the web row.
   */
  sharedViewer?: { currentUserId: string | null; otherName: string | null } | null
}

/**
 * Native movement row — mirror of the web `MovementRow` (same name + public
 * props), RN-idiomatic. Handles all 8 movement kinds: amount/sign/currency come
 * from `resolveMovementView`, the title, subtitle, marks and tone from the row
 * anatomy of `@grana/transactions` (shared with web, spec `activity`).
 * Navigable when the caller passes `onPress` (the global feed opens
 * the movement detail); flat otherwise. The account detail adds the running
 * balance and its currency lens.
 */
export function MovementRow({
  movement,
  perspective,
  installment = null,
  isRecurrent = false,
  isFuture = false,
  paid = false,
  showAccount = false,
  onPress,
  runningBalanceSnapshot = null,
  currencyLens = null,
  sharedViewer = null,
}: Props) {
  const t = useT()
  const showCents = useShowCents()

  const fullView = resolveMovementView(toMovementViewInput(movement), perspective)
  const lensLeg = currencyLens ? legInCurrency(fullView, currencyLens) : null
  const view = lensLeg ? { ...fullView, ...lensLeg, receivedLeg: undefined } : fullView
  const runningBalance = runningBalanceSnapshot ? runningBalanceSnapshot[view.currencyCode] : null
  const typeLabel = t(typeLabelKey[movement.kind])

  // System categories/subcategories render localized; user-owned keep their name.
  const categoryLabel =
    movement.category_is_system && movement.category_canonical_name
      ? t(`categories.${movement.category_canonical_name}`)
      : movement.category_name
  const subcategoryLabel =
    movement.subcategory_is_system && movement.subcategory_canonical_name
      ? t(`subcategories.${movement.subcategory_canonical_name}`)
      : movement.subcategory_name

  const isPendingReimbursement =
    movement.kind === 'reimbursement' && movement.state !== 'received'

  // Title and taxonomy: one rule for web and native (`@grana/transactions`).
  const { title: primary, taxonomy } = rowTitleAndTaxonomy({
    description: movement.description,
    adjustmentTitle: movement.kind === 'adjustment' ? movement.title : null,
    isCategorized: view.isCategorized,
    categoryLabel,
    subcategoryLabel,
    typeLabel,
  })

  const shared = sharedViewer ? sharedRowInfo(movement, sharedViewer.currentUserId) : null
  const payerLabel = shared
    ? shared.payer === 'me'
      ? t('transactions.shared_row.paid_by_me')
      : sharedViewer?.otherName
        ? t('transactions.shared_row.paid_by_other', { name: sharedViewer.otherName })
        : t('transactions.shared_row.paid_by_other_unknown')
    : null

  // Secondary line depends on the family.
  const familySecondary = ((): string | null => {
    if (movement.kind === 'transfer' || movement.kind === 'exchange') {
      const sourceLabel = accountLabel(movement.account_name, movement.account_institution_name)
      const destLabel = accountLabel(
        movement.destination_account_name,
        movement.destination_account_institution_name,
      )
      if (view.counterpartyDirection === 'in') return `← ${sourceLabel}`
      if (view.counterpartyDirection === 'out' && perspective.kind === 'account') {
        return `→ ${destLabel}`
      }
      return `${sourceLabel} → ${destLabel}`
    }
    if (movement.kind === 'card_payment') {
      return movement.account_name
        ? t('transactions.list.card_payment_from', {
            accountName: accountLabel(movement.account_name, movement.account_institution_name),
          })
        : null
    }
    // «subcategoría · cuenta»; the account only when the person has several.
    const parts: string[] = []
    if (taxonomy) parts.push(taxonomy)
    if (showAccount && movement.account_name) {
      parts.push(accountLabel(movement.account_name, movement.account_institution_name))
    }
    if (movement.kind === 'installment_purchase' && movement.installments_total && !installment) {
      parts.push(t('transactions.installments_count', { count: movement.installments_total }))
    }
    return parts.length > 0 ? parts.join(' · ') : null
  })()
  const secondary =
    [payerLabel, familySecondary].filter((part): part is string => Boolean(part)).join(' · ') || null

  const toneClass = toneToClass(rowTone(movement.kind, view.sign, isPendingReimbursement, isFuture))
  const cardPending = rowIsCardPending(movement)

  const FallbackIcon =
    structureIcon[movement.kind] ?? categorizedFallbackIcon[movement.kind] ?? Tag
  const glyphCategory =
    view.isCategorized && movement.category_id
      ? {
          canonicalName: movement.category_canonical_name,
          isSystem: movement.category_is_system,
          icon: movement.category_icon,
          color: movement.category_color,
        }
      : null

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      className="flex-row items-center gap-2.5 px-4 py-3"
    >
      <CategoryGlyph
        category={glyphCategory}
        fallback={FallbackIcon}
        cardBadge={rowHasCardBadge(movement)}
        future={isFuture}
      />

      <View className="min-w-0 flex-1">
        {/* The title truncates; the marks after it never shrink. */}
        <View className="flex-row items-center gap-1.5">
          <Text numberOfLines={1} className="shrink text-base font-extrabold text-text">
            {primary}
          </Text>
          {isRecurrent && (
            <View accessible accessibilityRole="image" accessibilityLabel={t('transactions.list.recurrent_short')}>
              <RotateCw size={14} strokeWidth={2.5} color={accountColors.indigo} />
            </View>
          )}
          {movement.isShared && (
            <View accessible accessibilityRole="image" accessibilityLabel={t('transactions.list.shared_short')}>
              <Users size={14} strokeWidth={2.5} color={colors.slate} />
            </View>
          )}
          {movement.review_flags.length > 0 && (
            <View className="flex-row items-center gap-1 rounded-md bg-warning-soft px-1.5 py-0.5">
              <AlertTriangle size={11} color={colors.warningDeep} />
              <Text className="text-xs font-semibold text-warning-deep">
                {t('transactions.list.review_short')}
              </Text>
            </View>
          )}
          {movement.kind === 'reimbursement' && movement.state !== 'pending' && (
            <View
              className={`rounded-md px-1.5 py-0.5 ${
                movement.state === 'received' ? 'bg-emerald-soft' : 'bg-border-soft'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  movement.state === 'received' ? 'text-emerald-deep' : 'text-text-muted line-through'
                }`}
              >
                {t(`transactions.reimbursement.state.${movement.state}`)}
              </Text>
            </View>
          )}
        </View>
        {secondary && (
          <Text numberOfLines={1} className="mt-0.5 text-sm text-text-muted">
            {secondary}
          </Text>
        )}
      </View>

      <View className="items-end">
        {/* Paid is a check beside the amount, not one more line — same as web.
            Pending carries no mark: every unpaid statement is pending and the
            header already says so. */}
        <View className="flex-row items-center gap-1">
          <Text className={`text-base font-extrabold tabular-nums ${toneClass}`}>
            {view.sign}
            {formatAmount(view.amount, view.currencyCode, showCents)}
          </Text>
          {paid && (
            <View accessible accessibilityRole="image" accessibilityLabel={t('cards.period.paid')}>
              <CheckCircle2 size={14} color={colors.emeraldDeep} />
            </View>
          )}
        </View>
        {/* Same-account exchange without a lens: the leg that came back in. */}
        {view.receivedLeg && (
          <Text className={`text-base font-extrabold tabular-nums ${toneClass}`}>
            +{formatAmount(view.receivedLeg.amount, view.receivedLeg.currencyCode, showCents)}
          </Text>
        )}
        {movement.kind === 'reimbursement' && movement.state === 'pending' && (
          <Text className="mt-0.5 text-xs font-semibold text-text-muted">
            {t('transactions.list.expected')}
          </Text>
        )}
        {cardPending && (
          <Text className="mt-0.5 text-xs font-semibold text-text-muted">
            {t('transactions.list.card_pending')}
          </Text>
        )}
        {installment && <InstallmentBar n={installment.n} total={installment.total} />}
        {/* Shared row: the total leads, the caller's part is the detail. */}
        {shared?.ownShare != null && (
          <Text className="mt-0.5 text-xs font-semibold tabular-nums text-text-muted">
            {t('transactions.shared_row.own_share', {
              amount: formatAmount(shared.ownShare, view.currencyCode, showCents),
            })}
          </Text>
        )}
        {/* Running balance under the amount — same place as web at phone width. */}
        {runningBalance != null && (
          <Text className="mt-1 text-xs font-bold tabular-nums text-text-muted">
            {formatAmount(runningBalance, view.currencyCode, showCents)}
          </Text>
        )}
      </View>
    </Pressable>
  )
}

/** Card installment position: one segment per installment, the current one lit, and «n/total». */
function InstallmentBar({ n, total }: { n: number; total: number }) {
  const t = useT()
  return (
    <View className="mt-1 flex-row items-center gap-1.5">
      {total <= 24 && (
        <View className="flex-row gap-0.5" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: total }, (_, i) => (
            <View
              key={i}
              className={`h-1 w-1.5 rounded-full ${i + 1 === n ? 'bg-text' : i + 1 < n ? 'bg-text-soft' : 'bg-border'}`}
            />
          ))}
        </View>
      )}
      <Text className="text-xs font-semibold tabular-nums text-text-muted">
        {t('transactions.list.installment_position', { n, total })}
      </Text>
    </View>
  )
}
