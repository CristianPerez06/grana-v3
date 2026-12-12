import { MovementListSkeleton } from '@/lib/transactions/components/movement-list-skeleton'

// The shape of Actividad's real toolbar (`MovementFilters` with `inlineSearch`):
// the search field taking the row, then the square icon buttons, with the same
// height, radius and gaps, so the bar does not change shape when it lands. Only
// the two icons that are always there (Recurrencias, Filtros): the shared toggle
// depends on having a household, which the route does not know yet.
const FiltersBarSkeleton = () => (
  <div className="flex items-center gap-1 md:gap-1.5" aria-hidden>
    <span className="h-9 min-w-0 flex-1 rounded-[10px] border border-border bg-card" />
    <span className="size-9 shrink-0 rounded-[10px] border border-border bg-muted animate-pulse" />
    <span className="size-9 shrink-0 rounded-[10px] border border-border bg-muted animate-pulse" />
  </div>
)

const TransactionsLoading = () => (
  <>
    <FiltersBarSkeleton />
    <MovementListSkeleton dayCards />
  </>
)

export default TransactionsLoading
