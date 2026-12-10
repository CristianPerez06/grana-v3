// Navy "Gasto del hogar · neto" placeholder — same shape the hero renders, used
// both as the Suspense fallback (initial load) and as the in-card loading state
// while a non-current month fetches.
//
// The height tracks the real card: eyebrow, figure, the comparison line, the
// per-person tranches and the category breakdown. A placeholder shorter than
// what replaces it makes the whole page jump when the read lands.
export const HeroSkeleton = () => (
  <article
    className="bg-hero-navy relative flex min-h-[210px] flex-col overflow-hidden rounded-3xl border border-navy-border p-6 shadow-[0_24px_60px_-42px_rgba(11,26,43,0.48)]"
    aria-busy="true"
  >
    <span className="h-3 w-40 rounded bg-navy-soft animate-pulse" />
    <span className="mt-4 h-10 w-48 rounded bg-navy-soft animate-pulse" />
    <span className="mt-3 h-3.5 w-44 rounded bg-navy-soft animate-pulse" />
    <span className="mt-2.5 h-3 w-36 rounded bg-navy-soft animate-pulse" />

    {/* Quién puso la plata: heading, bar, two legend rows. */}
    <div className="mt-5 border-t border-navy-border pt-4">
      <span className="block h-3 w-36 rounded bg-navy-soft animate-pulse" />
      <span className="mt-3 block h-[11px] w-full rounded-md bg-navy-soft animate-pulse" />
      <div className="mt-3 flex flex-col gap-1.5">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="size-2.5 flex-none rounded-sm bg-navy-soft animate-pulse" />
            <span className="h-3.5 flex-1 rounded bg-navy-soft animate-pulse" />
            <span className="h-3.5 w-20 rounded bg-navy-soft animate-pulse" />
          </div>
        ))}
      </div>
    </div>

    {/* En qué gastaron: heading + toggle, bar, three legend rows. */}
    <div className="mt-5 border-t border-navy-border pt-4">
      <div className="flex items-center justify-between">
        <span className="h-3 w-32 rounded bg-navy-soft animate-pulse" />
        <span className="h-5 w-24 rounded-full bg-navy-soft animate-pulse" />
      </div>
      <span className="mt-3 block h-[11px] w-full rounded-md bg-navy-soft animate-pulse" />
      <div className="mt-3 flex flex-col gap-1.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="size-2.5 flex-none rounded-sm bg-navy-soft animate-pulse" />
            <span className="h-3.5 flex-1 rounded bg-navy-soft animate-pulse" />
            <span className="h-3.5 w-20 rounded bg-navy-soft animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  </article>
)
