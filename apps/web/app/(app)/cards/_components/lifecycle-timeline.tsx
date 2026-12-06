'use client'

import { useTranslations } from 'next-intl'
import type { PeriodKey } from '@grana/cards'
import { formatDayMonth } from '@grana/cards'

type Props = {
  hasApagar: boolean
  /** Whether at least one paid statement exists (shows the "Pagado" step). */
  hasPaid: boolean
  cursoCloseDate: string | null
  /** Estimated periods render their close as "cierra ~DD/MM" — the real dates
   * arrive with the statement and are confirmed at payment. */
  cursoIsEstimated?: boolean
  apagarDueDate: string | null
  proxCloseDate: string | null
  proxIsEstimated?: boolean
  active: PeriodKey
  accent: string
  onSelect: (period: PeriodKey) => void
}

type Step = {
  key: PeriodKey | '_pagado'
  label: string
  date: string
  color: string
  selectable: boolean
  /** Dates are a projection not yet confirmed against a statement: the step
   * shows an explicit "(estimado)" tag — the ~ alone is too subtle. */
  estimated?: boolean
}

/**
 * Statement-lifecycle stepper: Pagado → [A pagar] → En curso → Próximo.
 * The "A pagar" step only appears when that statement exists; every step
 * except "Pagado" selects the period shown below. Horizontal at every width:
 * the md+ stepper, and below md a compact strip where the steps share the
 * width, so nobody scrolls sideways and the statement card starts on the first
 * screen. The native app renders the same strip.
 */
export const LifecycleTimeline = ({
  hasApagar,
  hasPaid,
  cursoCloseDate,
  cursoIsEstimated = false,
  apagarDueDate,
  proxCloseDate,
  proxIsEstimated = false,
  active,
  accent,
  onSelect,
}: Props) => {
  const t = useTranslations('cards')

  const steps: Step[] = []
  if (hasPaid) {
    steps.push({
      key: '_pagado',
      label: t('detail.timeline_paid'),
      date: '',
      color: 'var(--emerald-deep)',
      selectable: false,
    })
  }
  if (hasApagar) {
    steps.push({
      key: 'apagar',
      label: t('detail.timeline_apagar'),
      date: t('detail.timeline_due', { date: formatDayMonth(apagarDueDate) }),
      color: 'var(--terracotta)',
      selectable: true,
    })
  }
  steps.push({
    key: 'curso',
    label: t('detail.timeline_curso'),
    date: t(cursoIsEstimated ? 'detail.timeline_close_estimated' : 'detail.timeline_close', {
      date: formatDayMonth(cursoCloseDate),
    }),
    color: accent,
    selectable: true,
    estimated: cursoIsEstimated,
  })
  if (proxCloseDate) {
    steps.push({
      key: 'prox',
      label: t('detail.timeline_prox'),
      date: t(proxIsEstimated ? 'detail.timeline_close_estimated' : 'detail.timeline_close', {
        date: formatDayMonth(proxCloseDate),
      }),
      color: 'var(--text-muted)',
      selectable: true,
      estimated: proxIsEstimated,
    })
  }

  return (
    <>
      {/* Desktop / wide: horizontal stepper */}
      <nav
        className="hidden items-start gap-2 overflow-x-auto rounded-2xl border border-border-soft bg-card p-4 md:flex"
        aria-label={t('detail.timeline_rail_title')}
      >
        {steps.map((step, i) => {
          const isActive = step.key === active
          const dotColor = step.key === '_pagado' ? 'var(--emerald)' : step.color
          const content = (
            <div className="flex min-w-[86px] flex-col gap-1.5">
              <span
                className="h-3 w-3 rounded-full"
                style={{
                  backgroundColor: dotColor,
                  boxShadow: isActive
                    ? `0 0 0 3px color-mix(in srgb, ${dotColor} 25%, transparent)`
                    : undefined,
                }}
                aria-hidden
              />
              <span className="text-xs font-extrabold" style={{ color: step.color }}>
                {step.label}
              </span>
              {step.date && <span className="text-[11px] text-text-soft">{step.date}</span>}
              {step.estimated && (
                <span className="text-[10px] font-semibold italic text-text-soft">
                  ({t('detail.timeline_estimated_tag')})
                </span>
              )}
            </div>
          )
          return (
            <div key={step.key} className="flex shrink-0 items-start gap-2">
              {step.selectable ? (
                <button
                  type="button"
                  onClick={() => onSelect(step.key as PeriodKey)}
                  className="rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald"
                >
                  {content}
                </button>
              ) : (
                content
              )}
              {i < steps.length - 1 && (
                <span
                  className="mt-1.5 h-0.5 w-10 shrink-0 rounded-full"
                  style={{
                    backgroundColor: i === 0 && hasPaid ? 'var(--emerald)' : 'var(--border)',
                  }}
                  aria-hidden
                />
              )}
            </div>
          )
        })}
      </nav>

      {/* Phone width: the same stepper, compact — one strip with the steps
          sharing the width (no sideways scroll), so the statement card below
          starts on the first screen instead of after a four-row rail. */}
      <nav
        className="flex rounded-2xl border border-border-soft bg-card px-2 py-3 md:hidden"
        aria-label={t('detail.timeline_rail_title')}
      >
        {steps.map((step, i) => {
          const isActive = step.key === active
          const dotColor = step.key === '_pagado' ? 'var(--emerald)' : step.color
          const isLast = i === steps.length - 1
          const content = (
            <>
              <span className="relative flex w-full justify-center">
                <span
                  className="relative z-10 h-3 w-3 rounded-full"
                  style={{
                    backgroundColor: dotColor,
                    boxShadow: isActive
                      ? `0 0 0 3px color-mix(in srgb, ${dotColor} 25%, transparent)`
                      : undefined,
                  }}
                  aria-hidden
                />
                {!isLast && (
                  <span
                    className="absolute left-[calc(50%+10px)] right-[calc(-50%+10px)] top-[5px] h-0.5 rounded-full"
                    style={{
                      backgroundColor: i === 0 && hasPaid ? 'var(--emerald)' : 'var(--border)',
                    }}
                    aria-hidden
                  />
                )}
              </span>
              <span className="mt-1.5 text-[11.5px] font-extrabold leading-tight" style={{ color: step.color }}>
                {step.label}
              </span>
              {step.date && (
                <span className="mt-0.5 text-[10.5px] leading-tight text-text-muted">{step.date}</span>
              )}
              {step.estimated && (
                <span className="text-[9.5px] font-semibold italic leading-tight text-text-soft">
                  ({t('detail.timeline_estimated_tag')})
                </span>
              )}
            </>
          )
          const className = `flex min-w-0 flex-1 flex-col items-center rounded-xl px-0.5 py-1.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-emerald ${
            isActive ? 'bg-terracotta-soft' : ''
          }`
          return step.selectable ? (
            <button
              key={step.key}
              type="button"
              onClick={() => onSelect(step.key as PeriodKey)}
              aria-current={isActive ? 'step' : undefined}
              className={className}
            >
              {content}
            </button>
          ) : (
            <div key={step.key} className={className}>
              {content}
            </div>
          )
        })}
      </nav>
    </>
  )
}
