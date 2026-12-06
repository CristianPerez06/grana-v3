import { useTranslations } from 'next-intl'
import type { CardTone } from '@grana/cards'

/**
 * Statement status as shown on the wallet card and the detail header.
 * Maps to the handoff pill tokens:
 *  - `due`  → terracota (a pagar / urgente): closed or overdue, unpaid, with debt.
 *  - `soon` → amber (cierra pronto): due within ~7 days.
 *  - `ok`   → emerald (al día): everything else.
 *  - `empty` → neutral (sin consumos): the statement has no charges.
 *
 * Single source of truth for the tone union is `CardTone` in `@grana/cards`
 * (shared with `grouping.ts`/`pillTone`); kept aliased here for the UI.
 */
export type CardPillTone = CardTone

const TONE_CLASS: Record<CardPillTone, string> = {
  due: 'bg-terracotta-soft text-terracotta',
  soon: 'bg-warning-soft text-warning-deep',
  ok: 'bg-emerald-soft text-emerald-deep',
  empty: 'bg-border-soft text-text-muted',
}

/** Tone → dot fill. Shared with the phone-width wallet row, whose status
 * indicator is the bare dot (no label) so the card name keeps its width. */
export const CARD_TONE_DOT_CLASS: Record<CardPillTone, string> = {
  due: 'bg-terracotta',
  soon: 'bg-warning',
  ok: 'bg-emerald',
  empty: 'bg-text-soft',
}

type Props = {
  tone: CardPillTone
  className?: string
}

export const CardStatusPill = ({ tone, className = '' }: Props) => {
  const t = useTranslations('cards')
  const label = t(`pill.${tone}`)

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${TONE_CLASS[tone]} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${CARD_TONE_DOT_CLASS[tone]}`} aria-hidden />
      {label}
    </span>
  )
}
