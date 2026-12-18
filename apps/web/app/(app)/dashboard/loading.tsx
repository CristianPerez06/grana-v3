import { BalanceCardSkeleton } from './_components/balance-card-skeleton'
import { CommittedSkeleton } from './_components/committed-skeleton'
import { SpentCardSkeleton } from './_components/spent-card-skeleton'
import { CategorySpendingOverviewSkeleton } from './_components/spending-overview-container'

// Route-level loading shell: mirrors the dashboard composition (balance card →
// row of "Cuánto gastaste" + "Compromisos" → "¿En qué se fue?") with the same
// section skeletons DashboardContent shows while each block loads. Compartido
// has no skeleton: it is conditional and takes no space while loading.
const DashboardLoading = () => (
  <div className="flex flex-col gap-4">
    <BalanceCardSkeleton />
    <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1.12fr_1fr]">
      <SpentCardSkeleton />
      <CommittedSkeleton />
    </div>
    {/* The card always opens in Egresos (spec `spending-by-category`). */}
    <CategorySpendingOverviewSkeleton mode="egresos" />
  </div>
)

export default DashboardLoading
