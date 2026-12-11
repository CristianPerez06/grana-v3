'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Drawer } from '@/components/ui/drawer'
import type { BalanceCurrency } from '@grana/money-logic'
import { useIsMobile } from '@/lib/use-is-mobile'
import { SettleForm, type SettleAccount } from './settle-form'

/**
 * "Saldar" as a drawer (same pattern as the movement form) — triggered from the
 * home's debt tile. Wraps the (enhanced) SettleForm; on success the form calls
 * `onDone` to close. The /shared/settle route still renders the same form for
 * deep links.
 */
export function SettleDrawer({
  owed,
  accounts,
  partnerName,
  appStartDate = null,
  triggerClassName,
}: {
  owed: Partial<Record<BalanceCurrency, number>>
  accounts: SettleAccount[]
  partnerName: string
  appStartDate?: string | null
  triggerClassName?: string
}) {
  const t = useTranslations('shared')
  const tCommon = useTranslations('common')
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button className={triggerClassName ?? 'w-auto px-4'} onPress={() => setOpen(true)}>
        <Send size={16} /> {t('settle.title')}
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} ariaLabel={t('settle.title')}>
        {/* Same shell as the movement drawer: header, scrollable body and a
            fixed footer (the last two rendered by SettleForm). */}
        <div className="flex min-h-0 flex-1 flex-col">
          <header className={`shrink-0 border-b border-border bg-card px-5 pt-[22px] sm:px-7 ${isMobile ? 'pb-3' : 'pb-4'}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-text-soft">
                  {t('title')} · {(partnerName || '').trim().split(/\s+/)[0]}
                </p>
                <h2 className="truncate text-[20px] font-extrabold leading-tight tracking-[-0.03em] text-text sm:text-[25px]">
                  {t('settle.title')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex size-[38px] shrink-0 items-center justify-center rounded-[11px] border border-border text-text-muted transition-colors hover:bg-border-soft"
                aria-label={tCommon('close')}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          </header>
          <SettleForm
            owed={owed}
            accounts={accounts}
            partnerName={partnerName}
            appStartDate={appStartDate}
            onDone={() => setOpen(false)}
          />
        </div>
      </Drawer>
    </>
  )
}
