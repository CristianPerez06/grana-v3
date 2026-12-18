'use client'

import { useState } from 'react'
import { Check, ChevronDown, Undo2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { PendingReimbursementsList } from './pending-reimbursements-list'
import type { PendingReimbursementVM } from '../queries'

type Props = {
  pending: PendingReimbursementVM[]
  /** Financial "today" (AR) for the default received date. */
  todayISO: string
}

/**
 * The collapsible «Reintegros a confirmar» block of the account detail: a
 * header, its own success notice and «todo al día», over the shared rows.
 * Everywhere else the rows live in the «Por revisar» screen.
 */
export const PendingReimbursementsBlock = ({ pending, todayISO }: Props) => {
  const t = useTranslations('transactions')
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  // Collapsible, like the pending-recurrences hub: open with one pending
  // reintegro, collapsed with several so it stays a thin header above the chart.
  const [isOpen, setIsOpen] = useState(pending.length <= 1)

  if (pending.length === 0 && !successMessage) return null

  return (
    // The slate accent from the tokens, as on native: the border is `slate` at a
    // quarter, the halo `slate` at 6% — the same two colors the literal values
    // used to spell out by hand.
    <section className="overflow-hidden rounded-[22px] border border-slate/25 bg-card ring-4 ring-slate/6">
      {/* Notice header — collapsible toggle. Slate accent (informational), to
          read as distinct from the golden pending-recurrences hub above. */}
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="flex w-full items-center gap-3 px-4 pb-3.5 pt-4 text-left transition-colors hover:bg-state-hover sm:gap-3.5 sm:px-6 sm:pb-4 sm:pt-5"
      >
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-[13px] sm:size-11"
          style={{ backgroundColor: 'var(--slate-soft)', color: 'var(--slate)' }}
        >
          <Undo2 className="size-5 sm:size-[22px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-extrabold leading-tight tracking-[-0.02em] text-text sm:text-[18px]">
            {t('reimbursement.pending.title')}
          </h2>
          <p className="mt-0.5 hidden text-sm font-medium text-text-muted sm:block">
            {t('reimbursement.pending.subtitle')}
          </p>
        </div>
        {pending.length > 0 && (
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold sm:px-3.5 sm:py-1.5 sm:text-[13px]"
            style={{ backgroundColor: 'var(--slate-soft)', color: 'var(--slate)' }}
          >
            {t('reimbursement.pending.count', { count: pending.length })}
          </span>
        )}
        <ChevronDown
          className={`size-5 shrink-0 text-text-muted transition-transform ${isOpen ? '' : '-rotate-90'}`}
          aria-hidden
        />
      </button>

      {isOpen && successMessage && (
        <div className="mx-4 mb-3 flex items-center justify-between gap-2 rounded-[12px] border border-emerald/30 bg-[var(--emerald-soft)] px-3 py-2 text-sm font-medium text-emerald-deep sm:mx-6">
          <span className="flex items-center gap-2">
            <Check className="size-4" aria-hidden />
            {successMessage}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-deep/70 hover:text-emerald-deep"
            aria-label={t('reimbursement.pending.close_notice')}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {isOpen && (pending.length === 0 ? (
        <div
          className="flex items-center gap-3.5 border-t px-4 py-5 text-[15px] font-semibold text-emerald-deep sm:px-6 sm:py-6"
          style={{ borderColor: 'var(--border-soft)' }}
        >
          <Check className="size-5 shrink-0" aria-hidden />
          {t('reimbursement.pending.all_clear')}
        </div>
      ) : (
        <div className="border-t" style={{ borderColor: 'var(--border-soft)' }}>
          <PendingReimbursementsList
            pending={pending}
            todayISO={todayISO}
            onResolved={setSuccessMessage}
          />
        </div>
      ))}
    </section>
  )
}
