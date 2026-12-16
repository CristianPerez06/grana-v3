import { Card } from '@/components/ui/card'

// Mirrors CurrentAccountView: the balance card, then «¿De dónde sale?» with a
// handful of rows — same shape the page renders so the chrome doesn't shift.
const CuentaCorrienteLoading = () => (
  <div className="flex flex-col gap-3" aria-busy="true">
    <span className="h-8 w-64 rounded bg-muted animate-pulse" />
    <Card className="flex flex-col items-center gap-3 rounded-[18px] p-5 md:flex-row">
      <span className="h-12 w-12 rounded-xl bg-muted animate-pulse" />
      <span className="h-9 w-40 flex-1 rounded bg-muted/70 animate-pulse" />
      <span className="h-12 w-12 rounded-xl bg-muted animate-pulse" />
    </Card>
    <Card className="flex flex-col gap-2 rounded-[18px] p-4">
      <span className="mb-1 h-4 w-36 rounded bg-muted animate-pulse" />
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className="h-11 rounded-xl bg-muted/60 animate-pulse" />
      ))}
    </Card>
  </div>
)

export default CuentaCorrienteLoading
