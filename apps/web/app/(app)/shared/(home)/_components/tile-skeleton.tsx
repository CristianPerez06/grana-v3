import { Card } from '@/components/ui/card'

// The debt tile's placeholder, shape-matched so nothing shifts when the real
// card streams in: eyebrow, then the headline (two avatars around a figure)
// beside the decomposition from `lg` and stacked below it, then the actions.
export const TileSkeleton = () => (
  <Card className="flex flex-col gap-4 p-5" aria-busy="true">
    <span className="h-3 w-28 rounded bg-muted/70 animate-pulse" />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-center lg:gap-x-6">
      <div className="flex items-center justify-center gap-3">
        <span className="size-10 shrink-0 rounded-full bg-muted animate-pulse" />
        <span className="h-7 w-28 rounded bg-muted animate-pulse" />
        <span className="size-10 shrink-0 rounded-full bg-muted animate-pulse" />
      </div>
      <div className="flex w-full flex-col gap-2 border-t border-border-soft pt-4 lg:max-w-xs lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
        <span className="h-3 w-full rounded bg-muted/70 animate-pulse" />
        <span className="h-3 w-5/6 rounded bg-muted/70 animate-pulse" />
      </div>
    </div>
    <div className="mt-auto flex gap-2">
      <span className="h-10 flex-1 rounded-xl bg-muted/70 animate-pulse" />
      <span className="h-10 w-32 rounded-xl bg-muted/70 animate-pulse" />
    </div>
  </Card>
)
