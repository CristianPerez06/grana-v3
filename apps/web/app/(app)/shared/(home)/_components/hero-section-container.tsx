import { getTranslations } from 'next-intl/server'
import { createClient } from '@/lib/supabase/server'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { getHousehold, getSharedAccruedMovements, type SharedExpenseItem } from '@grana/shared'
import { HeroSection, type HeroMember } from './hero-section'

/** `YYYY-MM` of the month before the given one. */
const previousYm = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

// Server-renders the current month AND the one before it; the hero then follows
// the header's shared month selection client-side (getSharedAccruedMovements
// keyed by month). The previous month travels because the comparison line needs
// it: fetching it only on the client would leave the line popping in a beat
// after the figure it qualifies.
//
// The members travel as a prop rather than being read in the client: they are
// not month-scoped, and the per-person split needs them in a stable order so
// each person keeps the same colour as the month moves.
export const HeroSectionContainer = async () => {
  const supabase = await createClient()
  const currentYm = formatDateISO(getTodayAR()).slice(0, 7)

  let data: SharedExpenseItem[]
  let prior: SharedExpenseItem[]
  let household: Awaited<ReturnType<typeof getHousehold>>
  try {
    ;[data, prior, household] = await Promise.all([
      getSharedAccruedMovements(supabase, currentYm),
      getSharedAccruedMovements(supabase, previousYm(currentYm)),
      getHousehold(supabase),
    ])
  } catch {
    const tError = await getTranslations('error')
    return (
      <div className="flex min-h-[210px] items-center justify-center rounded-3xl border border-dashed border-navy-border bg-hero-navy p-6 text-center text-sm text-navy-muted">
        {tError('generic_title')}
      </div>
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const members: HeroMember[] = [...(household?.members ?? [])]
    .sort((a, b) => Number(b.userId === user?.id) - Number(a.userId === user?.id))
    .map((m) => ({ userId: m.userId, fullName: m.fullName }))

  return <HeroSection initialData={data} initialPriorData={prior} members={members} />
}
