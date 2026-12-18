import { Card } from '@/components/ui/card'

const ROW_COUNT = 6

const RecurringRowSkeleton = () => (
  <div className="flex items-center gap-3 border-b border-border-soft px-4 py-3 last:border-b-0">
    <span className="size-9 shrink-0 rounded-lg bg-muted animate-pulse" />
    <div className="flex flex-1 flex-col gap-1.5 min-w-0">
      <span className="h-3.5 w-40 rounded bg-muted animate-pulse" />
      <span className="h-3 w-24 rounded bg-muted/70 animate-pulse" />
    </div>
    <span className="h-3.5 w-20 shrink-0 rounded bg-muted animate-pulse" />
  </div>
)

const RecurringLoading = () => (
  <div className="flex flex-col gap-6" aria-busy="true">
    <div className="flex items-center gap-2">
      <span className="h-9 w-24 rounded-full bg-muted animate-pulse" />
      <span className="h-9 w-24 rounded-full bg-muted/70 animate-pulse" />
    </div>

    <Card className="flex flex-col">
      {Array.from({ length: ROW_COUNT }).map((_, i) => (
        <RecurringRowSkeleton key={i} />
      ))}
    </Card>
  </div>
)

export default RecurringLoading
