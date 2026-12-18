import { Card } from '@/components/ui/card'

const SectionSkeleton = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-col gap-2.5">
    <span className="h-3 w-24 rounded bg-muted/70 animate-pulse" />
    {children}
  </div>
)

const SharedSettingsLoading = () => (
  <div className="flex flex-col gap-5" aria-busy="true">
    {/* Name */}
    <SectionSkeleton>
      <Card className="p-4">
        <span className="block h-11 w-full rounded-lg bg-muted animate-pulse" />
      </Card>
    </SectionSkeleton>

    {/* Members */}
    <SectionSkeleton>
      <Card className="flex flex-col gap-4 p-4">
        <span className="h-10 w-1/2 rounded-lg bg-muted animate-pulse" />
        <span className="h-10 w-1/2 rounded-lg bg-muted animate-pulse" />
      </Card>
    </SectionSkeleton>
  </div>
)

export default SharedSettingsLoading
