import { HeroSkeleton } from './_components/hero-skeleton'
import { TileSkeleton } from './_components/tile-skeleton'

// Route-level fallback for the section area only — the header chrome (title,
// register CTA, settings, month navigator) lives in the persistent layout and
// stays visible. Mirrors the page's per-section Suspense fallbacks so nothing
// shifts as sections stream in: the hero, then the debt tile at full width.
const SharedHomeLoading = () => (
  <div className="flex flex-col gap-4" aria-busy="true">
    <HeroSkeleton />
    <TileSkeleton />
  </div>
)

export default SharedHomeLoading
