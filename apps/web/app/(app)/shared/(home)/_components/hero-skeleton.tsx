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
    {/* Title alone; then the two figures on the left against the comparison on
        the right; then the own share. */}
    <span className="h-3 w-40 rounded bg-navy-soft animate-pulse" />
    <div className="mt-3 flex items-start justify-between gap-4">
      <div>
        <span className="block h-9 w-44 rounded bg-navy-soft animate-pulse" />
        <span className="mt-2.5 block h-5 w-28 rounded-full bg-navy-soft animate-pulse" />
      </div>
      <div className="flex flex-col items-center">
        <span className="h-[22px] w-20 rounded bg-navy-soft animate-pulse" />
        <span className="mt-1 h-3 w-24 rounded bg-navy-soft animate-pulse" />
      </div>
    </div>
    <span className="mt-3.5 block h-3 w-36 rounded bg-navy-soft animate-pulse" />

    {/* The same 1/3 ÷ 2/3 split the real card uses from `lg`, stacked below it:
        a placeholder that reserves two stacked sections where the card draws two
        columns makes the page jump by a whole section's height when the read
        lands. */}
    <div className="mt-5 grid grid-cols-1 gap-y-5 border-t border-navy-border pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-x-5 lg:gap-y-0">
      {/* Quién puso la plata: heading, ring, two legend rows. */}
      <div>
        <span className="block h-3 w-36 rounded bg-navy-soft animate-pulse" />
        {/* The ring and the names, in the arrangement each width gets. */}
        <div className="mt-3.5 flex items-center gap-4 lg:flex-col lg:gap-4">
          <span className="size-[92px] flex-none rounded-full bg-navy-soft animate-pulse lg:size-[150px]" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:w-full lg:flex-none">
            {[0, 1].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="size-2.5 flex-none rounded-sm bg-navy-soft animate-pulse" />
                <span className="h-3.5 flex-1 rounded bg-navy-soft animate-pulse" />
                <span className="h-3.5 w-20 rounded bg-navy-soft animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* En qué gastaron: heading + toggle, bar, three legend rows. */}
      <div className="border-t border-navy-border pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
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
    </div>
  </article>
)
