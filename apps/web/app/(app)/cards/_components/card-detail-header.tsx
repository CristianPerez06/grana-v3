import type { ReactNode } from 'react'
import { cardMonogram } from '@grana/cards'

type Props = {
  name: string
  bank: string | null
  accent: string
  /**
   * Right-side actions at md+ (register purchase + edit/archive icons). Below
   * md they are not rendered here: the page puts edit/archive on the back-link
   * row and registering a purchase is the tab bar's «+», so the name and the
   * bank get the whole width next to the avatar.
   */
  actions?: ReactNode
}

/**
 * Compound detail header (avatar + name + bank). A permitted exception to
 * `PageHeader`, like CardHero / AccountDetailHeader. No status pill: the
 * highlighted timeline step and the statement card right below already say
 * what state the card is in.
 */
export const CardDetailHeader = ({ name, bank, accent, actions }: Props) => (
  <div className="flex items-start gap-3 md:items-center md:gap-4">
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <span
        className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[15px] text-2xl font-extrabold text-white"
        style={{ backgroundColor: accent }}
        aria-hidden
      >
        {cardMonogram(name)}
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight md:truncate">{name}</h1>
        {bank && <p className="mt-0.5 text-sm text-text-muted md:truncate">{bank}</p>}
      </div>
    </div>
    {actions && <div className="hidden shrink-0 items-center gap-2 md:flex">{actions}</div>}
  </div>
)
