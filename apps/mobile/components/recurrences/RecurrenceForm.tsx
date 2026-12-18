import { useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  endConditionColumns,
  formatDateISO,
  getTodayAR,
  validateEndCondition,
  type RecurrenceEndDraft,
} from '@grana/money-logic'
import { parseMoneyInput } from '@grana/validation'
import type {
  CategoryWithSubcategories,
  Frequency,
  Household,
  IntervalUnit,
  MovementFormAccount,
} from '@grana/movement-form'
import { Label } from '../ui/Label'
import { Input } from '../ui/Input'
import { MoneyAmountInput } from '../ui/MoneyAmountInput'
import { DateField } from '../ui/DateField'
import { Segmented } from '../ui/Segmented'
import { Switch } from '../ui/Switch'
import { FormError } from '../ui/FormError'
import { Alert } from '../ui/Alert'
import { EndConditionField } from './EndConditionField'
import { Card } from '../ui/Card'
import { AccountSelectField, CategorySelectField } from '../transactions/form-pickers'
import { useT } from '../../lib/locale-context'
import { createRecurrence } from '../../lib/recurrences/mutators'
import { getDuplicateRules, type DuplicateMatch } from '../../lib/recurrences/queries'
import { invalidateAfterRecurrenceMutation } from '../../lib/recurrences/invalidate'
import { Button } from '../ui/Button'
import { useScreenDiscardGuard } from '../layout/use-discard-guard'

type MovementType = 'income' | 'expense' | 'transfer'

const TYPES: MovementType[] = ['expense', 'income', 'transfer']
const FREQUENCIES: Frequency[] = ['weekly', 'biweekly', 'monthly', 'annual', 'custom']
const INTERVAL_UNITS: IntervalUnit[] = ['day', 'week', 'month', 'year']

const todayISO = () => formatDateISO(getTodayAR())

// Income/transfer live on cash/bank; only an expense can target a credit card
// (mirror of the web create modal's `eligibleFor`).
const eligibleFor = (accounts: MovementFormAccount[], type: MovementType) =>
  type === 'expense' ? accounts : accounts.filter((a) => a.type !== 'credit')

type Props = {
  accounts: MovementFormAccount[]
  categories: CategoryWithSubcategories[]
  household: Household | null
  onDone: () => void
}

/**
 * Native "create a recurrence from scratch" form (the mobile twin of web's
 * `CreateRecurrenceModal`). Deliberately NOT `MovementForm`: it composes the same
 * shared primitives/pickers but its own submit calls `createRecurrence` — the
 * rule is created with no movement today; the first due occurrence lands as a
 * pending instance. Covers income/expense/transfer + cadence + optional
 * end-date / max-occurrences + a shared template (expense + 2-member household).
 */
export function RecurrenceForm({ accounts, categories, household, onDone }: Props) {
  const t = useT()
  const queryClient = useQueryClient()

  // What the form opens with, so `dirty` below compares against the same values
  // the state starts from.
  const defaultAccount = eligibleFor(accounts, 'expense')[0]
  const defaultCurrency = defaultAccount?.activeCurrencies[0] ?? 'ARS'

  const [type, setType] = useState<MovementType>('expense')
  const eligibleAccounts = useMemo(() => eligibleFor(accounts, type), [accounts, type])

  const [accountId, setAccountId] = useState(eligibleAccounts[0]?.id ?? '')
  const selectedAccount = accounts.find((a) => a.id === accountId) ?? eligibleAccounts[0]
  const activeCurrencies = selectedAccount?.activeCurrencies ?? ['ARS']

  const [currencyCode, setCurrencyCode] = useState<'ARS' | 'USD'>(activeCurrencies[0] ?? 'ARS')
  const [amount, setAmount] = useState('')
  const [destinationAccountId, setDestinationAccountId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [subcategoryId, setSubcategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState(todayISO())

  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [intervalCount, setIntervalCount] = useState(1)
  const [intervalUnit, setIntervalUnit] = useState<IntervalUnit>('month')
  // ONE piece of state for the end condition — the chosen answer plus both raw
  // fields. The payload is derived from the answer, so a value typed and then
  // abandoned has no way to reach the rule (#142).
  const [endCondition, setEndCondition] = useState<RecurrenceEndDraft>({
    answer: 'never',
    endDate: '',
    maxOccurrences: '',
  })

  // Shared template (expense + two-member household). members[0] is the current
  // user (getHousehold orders self first); the split seeds each instance.
  const members = household && household.members.length === 2 ? household.members : null
  const [sharedEnabled, setSharedEnabled] = useState(false)
  const [splitFirstPct, setSplitFirstPct] = useState<number>(() => {
    const stored = household?.defaultSplit.find(
      (s) => s.user_id === household.members[0]?.userId,
    )?.percentage
    return stored ?? 50
  })
  const showShared = type === 'expense' && members !== null

  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Duplicate warning, mirror of web's create modal: the first submit that
  // collides shows the existing rule and stops; `duplicateAck` lets the next
  // submit through. It informs, it never blocks.
  const [duplicates, setDuplicates] = useState<DuplicateMatch[] | null>(null)
  const [duplicateAck, setDuplicateAck] = useState(false)

  // Anything visible that differs from what the form opened with (spec
  // `unsaved-changes`) — the twin of the web panel's check. Fields the form
  // hides and does not send are left out: the custom interval outside
  // «Personalizada», the destination outside a transfer, the end values while
  // the answer is «Nunca».
  const dirty =
    type !== 'expense' ||
    (selectedAccount?.id ?? '') !== (defaultAccount?.id ?? '') ||
    currencyCode !== defaultCurrency ||
    amount !== '' ||
    categoryId !== '' ||
    description !== '' ||
    startDate !== todayISO() ||
    frequency !== 'monthly' ||
    endCondition.answer !== 'never' ||
    sharedEnabled
  // Leaving with unsaved changes asks first, by every way out; creating leaves
  // without asking.
  const { allowLeave } = useScreenDiscardGuard(dirty)

  const categoryList = useMemo(
    () =>
      categories.filter((c) =>
        type === 'income' ? c.type === 'income' || c.type === 'both' : c.type === 'expense' || c.type === 'both',
      ),
    [categories, type],
  )
  const transferDestinations = accounts.filter((a) => a.type !== 'credit' && a.id !== accountId)

  const handleTypeChange = (next: MovementType) => {
    setType(next)
    setCategoryId('')
    setSubcategoryId('')
    setFormError(null)
    if (next !== 'expense') setSharedEnabled(false)
    const eligible = eligibleFor(accounts, next)
    if (!eligible.some((a) => a.id === accountId)) {
      const first = eligible[0]
      setAccountId(first?.id ?? '')
      if (first && !first.activeCurrencies.includes(currencyCode)) {
        setCurrencyCode(first.activeCurrencies[0] ?? 'ARS')
      }
    }
  }

  /**
   * EL AVISO SE VA CUANDO SE CORRIGE LO QUE LO CAUSÓ, no recién al reenviar.
   * Gemelo de web: los errores se setean en el envío, y elegir la categoría que
   * faltaba dejaba «Elegí una categoría» a la vista con la categoría ya puesta.
   */
  const pickCategory = (cat: string, sub: string) => {
    setCategoryId(cat)
    setSubcategoryId(sub)
    setFormError(null)
  }

  const editAmount = (next: string) => {
    setAmount(next)
    setFormError(null)
  }

  const pickDestination = (id: string) => {
    setDestinationAccountId(id)
    setFormError(null)
  }

  const handleAccountChange = (id: string) => {
    setAccountId(id)
    const account = accounts.find((a) => a.id === id)
    if (account && !account.activeCurrencies.includes(currencyCode)) {
      setCurrencyCode(account.activeCurrencies[0] ?? 'ARS')
    }
  }

  const submit = async () => {
    setFormError(null)

    const parsedAmount = parseMoneyInput(amount)
    if (parsedAmount === null || parsedAmount <= 0) {
      setFormError(t('recurrences.errors.amount_invalid'))
      return
    }
    if ((type === 'income' || type === 'expense') && !categoryId) {
      setFormError(t('recurrences.create.errors.category_required'))
      return
    }
    if (type === 'transfer') {
      if (!destinationAccountId) {
        setFormError(t('recurrences.create.errors.destination_required'))
        return
      }
      if (destinationAccountId === accountId) {
        setFormError(t('recurrences.create.errors.destination_same'))
        return
      }
    }
    const endProblem = validateEndCondition(endCondition, { startDate })
    if (endProblem != null) {
      setFormError(
        endProblem.kind === 'date-before-start'
          ? t('recurrences.errors.end_before_start')
          : endProblem.kind === 'date-missing'
            ? t('recurrences.create.errors.end_date_required')
            : t('recurrences.create.errors.end_count_required'),
      )
      return
    }
    const endColumns = endConditionColumns(endCondition)

    const sharedDecl =
      type === 'expense' && sharedEnabled && members && household
        ? {
            household_id: household.id,
            splits: [
              { user_id: members[0].userId, percentage: splitFirstPct },
              { user_id: members[1].userId, percentage: 100 - splitFirstPct },
            ],
          }
        : undefined

    const payload = {
      movement_type: type,
      account_id: accountId,
      currency_code: currencyCode,
      amount: parsedAmount,
      description: description.trim() || undefined,
      frequency,
      ...(frequency === 'custom' ? { interval_count: intervalCount, interval_unit: intervalUnit } : {}),
      start_date: startDate,
      ...(endColumns.end_date != null ? { end_date: endColumns.end_date } : {}),
      ...(endColumns.max_occurrences != null
        ? { max_occurrences: endColumns.max_occurrences }
        : {}),
      ...(type === 'transfer'
        ? { transfer_destination_account_id: destinationAccountId }
        : { category_id: categoryId, subcategory_id: subcategoryId || undefined }),
      ...(sharedDecl ? { shared: sharedDecl } : {}),
    }

    setSubmitting(true)
    if (!duplicateAck) {
      // A failed lookup must not stand between the user and the rule: treat it
      // as "nothing found" and create.
      const matches = await getDuplicateRules({
        account_id: accountId,
        currency_code: currencyCode,
        movement_type: type,
        amount: parsedAmount,
      }).catch(() => [] as DuplicateMatch[])
      if (matches.length > 0) {
        setDuplicates(matches)
        setDuplicateAck(true)
        setSubmitting(false)
        return
      }
    }
    const result = await createRecurrence(payload, t)
    setSubmitting(false)
    if (!result.ok) {
      setFormError(result.formError)
      return
    }
    invalidateAfterRecurrenceMutation(queryClient)
    allowLeave()
    onDone()
  }

  return (
    <View className="flex-col gap-5">
      {/* Type */}
      <View className="flex-col gap-1.5">
        <Label>{t('transactions.form.type_label')}</Label>
        <Segmented
          ariaLabel={t('transactions.form.type_label')}
          value={type}
          onValueChange={(v) => handleTypeChange(v as MovementType)}
          options={TYPES.map((tp) => ({ value: tp, label: t(`transactions.types.${tp}`) }))}
        />
      </View>

      {/* Amount (+ currency when the account has both) */}
      <View className="flex-col gap-1.5">
        <Label>{t('transactions.form.amount_label')}</Label>
        <MoneyAmountInput value={amount} onChangeText={editAmount} placeholder="0" />
        {activeCurrencies.length > 1 && (
          <View className="pt-1">
            <Segmented
              ariaLabel={t('transactions.form.currency_label')}
              value={currencyCode}
              onValueChange={(v) => setCurrencyCode(v as 'ARS' | 'USD')}
              options={activeCurrencies.map((c) => ({ value: c, label: c }))}
            />
          </View>
        )}
      </View>

      {/* Source account */}
      <AccountSelectField
        label={t('transactions.form.account_label')}
        accounts={eligibleAccounts}
        selectedId={accountId}
        onSelect={handleAccountChange}
      />

      {/* Destination (transfer) */}
      {type === 'transfer' && (
        <AccountSelectField
          label={t('transactions.form.destination_label')}
          accounts={transferDestinations}
          selectedId={destinationAccountId}
          onSelect={pickDestination}
        />
      )}

      {/* Category (income / expense) */}
      {(type === 'income' || type === 'expense') && (
        <CategorySelectField
          categories={categoryList}
          categoryId={categoryId}
          subcategoryId={subcategoryId}
          onPick={pickCategory}
        />
      )}

      {/* Description */}
      <View className="flex-col gap-1.5">
        <Label>{t('transactions.form.description_label')}</Label>
        <Input
          value={description}
          onChangeText={setDescription}
          placeholder={t('transactions.form.description_placeholder')}
        />
      </View>

      {/* Start date */}
      <View className="flex-col gap-1.5">
        <Label>{t('recurrences.create.start_date')}</Label>
        <DateField value={startDate} onChange={setStartDate} />
      </View>

      {/* Frequency */}
      <Card className="flex-col gap-3 p-4">
        <Text className="text-sm font-semibold text-text">{t('recurrences.labels.frequency')}</Text>
        <View className="flex-row flex-wrap gap-2">
          {FREQUENCIES.map((f) => {
            const active = frequency === f
            return (
              <Pressable
                key={f}
                onPress={() => setFrequency(f)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`rounded-lg px-3.5 py-2 ${active ? 'bg-navy' : 'bg-border-soft'}`}
              >
                <Text className={`text-sm font-bold ${active ? 'text-white' : 'text-text-muted'}`}>
                  {t(`transactions.frequencies.${f}`)}
                </Text>
              </Pressable>
            )
          })}
        </View>

        {/* Custom interval: count + unit chips */}
        {frequency === 'custom' && (
          <View className="flex-col gap-2 border-t border-border-soft pt-3">
            <View className="flex-row items-center gap-2">
              <Text className="text-xs text-text-muted">
                {t('recurrences.custom_interval.every')}
              </Text>
              <Input
                value={String(intervalCount)}
                onChangeText={(v) => {
                  const digits = v.replace(/\D/g, '')
                  setIntervalCount(digits === '' ? 1 : Math.max(1, parseInt(digits)))
                }}
                keyboardType="number-pad"
                accessibilityLabel={t('recurrences.custom_interval.every')}
                className="w-16 text-center"
              />
            </View>
            <View className="flex-row flex-wrap gap-2">
              {INTERVAL_UNITS.map((u) => {
                const active = intervalUnit === u
                return (
                  <Pressable
                    key={u}
                    onPress={() => setIntervalUnit(u)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`rounded-lg px-3.5 py-2 ${active ? 'bg-navy' : 'bg-border-soft'}`}
                  >
                    <Text className={`text-sm font-bold ${active ? 'text-white' : 'text-text-muted'}`}>
                      {t(`recurrences.custom_interval.units.${u}`, { count: intervalCount })}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
        )}
      </Card>

      {/* «¿Cómo termina?» — one question, three answers (#142). The count used
          to sit in its own section, always visible and always sent, so a rule
          could go out with a date AND a limit without anyone choosing that. */}
      <EndConditionField
        value={endCondition}
        onChange={setEndCondition}
        startDate={startDate}
      />

      {/* Shared split (expense, 2-member household) */}
      {showShared && members && (
        <Card className="flex-col gap-3 p-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-text">
              {t('transactions.form.shared_toggle')}
            </Text>
            <Switch
              ariaLabel={t('transactions.form.shared_toggle')}
              checked={sharedEnabled}
              onValueChange={setSharedEnabled}
            />
          </View>
          {sharedEnabled && (
            <View className="flex-col gap-2">
              <Segmented
                ariaLabel={t('transactions.form.split_label')}
                value={String(splitFirstPct)}
                onValueChange={(v) => setSplitFirstPct(Number(v))}
                options={[
                  { value: '100', label: t('transactions.form.split_you') },
                  { value: '50', label: t('transactions.form.split_even') },
                  { value: '0', label: t('transactions.form.split_other', { name: members[1].fullName }) },
                ]}
              />
              <Text className="text-xs text-text-muted">
                {t('transactions.form.your_share', { pct: splitFirstPct })}
              </Text>
            </View>
          )}
        </Card>
      )}

      {duplicates && duplicates.length > 0 && (
        <Alert variant="warning" title={t('recurrences.duplicate_warning_title')}>
          {duplicates[0].description
            ? t('recurrences.duplicate_warning_body', { rule: duplicates[0].description })
            : t('recurrences.duplicate_warning_body_untitled')}
        </Alert>
      )}
      {formError && <FormError message={formError} />}

      {/* Submit */}
      <Button
        onPress={submit}
        loading={submitting}
        size="lg"
        className="mt-1 h-14 rounded-2xl text-base font-bold"
      >
        {submitting ? t('common.saving') : t('recurrences.actions.create')}
      </Button>
    </View>
  )
}
