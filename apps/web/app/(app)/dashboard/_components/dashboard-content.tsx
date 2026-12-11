import { Suspense } from 'react'
import { formatDateISO, getTodayAR } from '@/lib/date'
import { BalanceCardContainer } from './balance-card-container'
import { BalanceCardSkeleton } from './balance-card-skeleton'
import { CommittedSectionContainer } from './committed-section-container'
import { CommittedSkeleton } from './committed-skeleton'
import { DashboardErrorBoundary } from './dashboard-error-boundary'
import { SharedStripContainer } from './shared-strip-container'
import { SpentCardContainer } from './spent-card-container'
import { SpentCardSkeleton } from './spent-card-skeleton'
import { SpendingOverviewContainer } from './spending-overview-container'
import { SaveSuggestionStrip } from '@/lib/savings/components/save-suggestion-strip'
import { ReviewPendingAlert } from '@/lib/recurrences/components/review-pending-alert'

// Dashboard composition (design handoff `docs/design/dashboard-home/`), five
// blocks in fixed order: "Saldo disponible total" (full width) → "Cuánto
// gastaste" + "Compromisos del próximo mes" → "¿En qué se fue?" (full width) →
// "Compartido" (only with activity). Each block streams behind its own
// Suspense with a shape-matched skeleton.
//
// "¿En qué se fue?" lives here since `movements-become-activity`: Actividad is
// the list, and the breakdown is where you start before going into it.
export const DashboardContent = async () => {
  const today = getTodayAR()
  const currentYear = today.getFullYear()
  const currentMonth = today.getMonth() + 1
  const todayISO = formatDateISO(today)

  return (
    <DashboardErrorBoundary>
      <div className="flex flex-col gap-4">
        {/* La sugerencia de guardar. Va ARRIBA de la card porque su momento es
            "acabás de cobrar", y se resuelve entera en el cliente: si no
            corresponde ofrecerla no renderiza nada y la fila 1 sube sola. No es
            una tarea pendiente — sin badge, sin contador, sin bloquear nada. */}
        {/* Vencimientos por revisar. Va en el INICIO porque es donde empieza la
            sesión: vivía solo en Movimientos y en el hub, así que un usuario
            podía tener vencimientos sin revisar y no enterarse nunca. Arriba de
            todo, porque es lo único de esta pantalla que espera una decisión.
            Una sola línea que lleva a su pantalla: las filas ya no viven acá. */}
        <ReviewPendingAlert origin="dashboard" />

        <SaveSuggestionStrip year={currentYear} month={currentMonth} />

        {/* Fila 1 — "Saldo disponible total" a ancho completo: el total, la
            fila USD y "Dónde está" plegado adentro del hero oscuro. */}
        <Suspense fallback={<BalanceCardSkeleton />}>
          <BalanceCardContainer
            currentYear={currentYear}
            currentMonth={currentMonth}
            todayISO={todayISO}
          />
        </Suspense>

        {/* Fila 2 — "Cuánto gastaste" + "Compromisos del próximo mes". La
            PRIMERA es la ancha: sus tres tiles se reparten un tercio del ancho
            cada uno y tienen que sostener montos de hasta diez dígitos con
            centavos, mientras que Compromisos apila filas de ancho completo. Las
            dos terminan a la misma altura (`items-stretch` + la tira de ritmo
            anclada al pie). */}
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[1.12fr_1fr]">
          <Suspense fallback={<SpentCardSkeleton />}>
            <SpentCardContainer />
          </Suspense>

          <Suspense fallback={<CommittedSkeleton />}>
            <CommittedSectionContainer />
          </Suspense>
        </div>

        {/* Fila 3 — "¿En qué se fue?" a ancho completo, con el mes del
            encabezado. Tocar una categoría abre Actividad filtrada. */}
        <SpendingOverviewContainer />

        {/* Compartido — tira condicional con el neto del Hogar (solo con actividad). */}
        <Suspense fallback={null}>
          <SharedStripContainer />
        </Suspense>
      </div>
    </DashboardErrorBoundary>
  )
}
