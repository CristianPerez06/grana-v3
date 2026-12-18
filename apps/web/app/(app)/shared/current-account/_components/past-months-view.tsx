'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { ChevronDown } from 'lucide-react'
import type { BalanceCurrency } from '@grana/money-logic'
import { clearAccountReturn, monthTitleOf, peekAccountReturn, type CurrentAccountData } from '@grana/shared'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { cn } from '@/lib/utils'
import { CloseSummary, CurrencyToggle, MonthRows } from './account-parts'
import { peopleOf } from './current-account-view'

/**
 * «Meses anteriores», at every width: every closed month with the same account
 * as «¿De dónde sale?», one open at a time, the others folded down to their
 * close. Each opens with the previous one's close.
 */
export function PastMonthsView({ data, initialCurrency }: { data: CurrentAccountData; initialCurrency: BalanceCurrency }) {
  const t = useTranslations('shared.cuenta_corriente')
  const locale = useLocale()
  // Back from a movement opened in an unfolded list: same currency, month and list.
  const [restore, setRestore] = useState(() => peekAccountReturn('months'))
  useEffect(() => clearAccountReturn(), [])
  const [currency, setCurrency] = useState<BalanceCurrency>(restore?.currency ?? initialCurrency)
  const people = peopleOf(data, t('you'))
  const months = data.months[currency].slice(1)
  // Index of the open month; -1 when all are folded (tapping the open one closes it).
  const [open, setOpen] = useState(() => Math.max(0, months.findIndex((m) => m.month === restore?.month)))

  return (
    <div className="flex flex-col gap-2.5">
      <PageHeader
        title={t('previous_months')}
        backLink={{ href: '/shared/current-account', label: t('title') }}
      />
      {data.hasUsd && (
        <div className="self-start">
          <CurrencyToggle
            value={currency}
            onChange={(c) => {
              setCurrency(c)
              setOpen(0)
              setRestore(null)
            }}
          />
        </div>
      )}
      {months.length === 0 ? (
        <Card className="p-5 text-sm text-text-muted">{t('previous_months_empty')}</Card>
      ) : (
        months.map((m, i) => (
          <Card key={m.month} className="flex flex-col gap-2 p-4">
            <button
              type="button"
              aria-expanded={i === open}
              onClick={() => {
                setOpen(i === open ? -1 : i)
                setRestore(null)
              }}
              className="flex items-center justify-between gap-3 text-left"
            >
              <span className="text-[16px] font-extrabold text-text">{monthTitleOf(m.month, locale)}</span>
              <span className="flex items-center gap-2">
                {i !== open && <CloseSummary month={m} currency={currency} people={people} />}
                <ChevronDown
                  size={16}
                  aria-hidden
                  className={cn('text-text-muted transition-transform', i === open && 'rotate-180')}
                />
              </span>
            </button>
            {i === open && (
              // Keyed by currency too: switching it folds any open list.
              <MonthRows
                key={currency}
                month={m}
                currency={currency}
                people={people}
                isCurrent={false}
                initialOpen={restore?.month === m.month ? restore.list : null}
              />
            )}
          </Card>
        ))
      )}
    </div>
  )
}
