'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Camera, Mic, PenLine, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { QUICK_ADD_METRICS, quickAddFanOffset, type QuickAddFanProps } from '@grana/ui-contracts'

const M = QUICK_ADD_METRICS
const [DICTATE_ANGLE, WRITE_ANGLE, PHOTO_ANGLE] = M.fanAngles

/**
 * The tab bar's central «+» and the fan it opens (spec `movement-form`, «El alta
 * rápida vive en el «+» central de la barra inferior y abre un abanico»). Twin
 * of the native `QuickAddFan`; the props and the geometry come from
 * `@grana/ui-contracts`, so the two draw the same thing.
 *
 * Rendered inside the tab bar's slot. The bar is `fixed` with its own z-index,
 * so the scrim — a `fixed` sibling painted before the «+» — covers the page and
 * the rest of the bar while the «+» and the fan stay on top.
 *
 * The fan stays mounted while closed (hidden and `inert`): Foto is a `<label>`
 * around a file input, and the input has to be in the DOM for the tap to open
 * the picker. iOS Safari only opens it inside the person's own gesture, so it
 * cannot be opened later, after the drawer animates in (design § 4).
 */
export function QuickAddFan({ onWrite, onPhoto, photoEnabled, disabled = false }: QuickAddFanProps<File>) {
  const t = useTranslations('nav.quick_add')
  const [open, setOpen] = useState(false)
  const writeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    writeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const close = () => setOpen(false)

  return (
    <div className="flex flex-1 flex-col items-center gap-1 py-1">
      {/* Scrim: the page and the rest of the bar. Navy at 58%, like the mock. */}
      <div
        aria-hidden
        data-testid="quick-add-scrim"
        onClick={close}
        className={`fixed inset-0 z-10 bg-navy/58 transition-opacity duration-200 motion-reduce:transition-none ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* The «+». `-mt` keeps the slot as tall as a tab, so the bar does not
          grow; the translate lifts it until its center sits on the bar's top
          edge (half of it above the bar). Labels share a 14px line so the five
          rows line up. */}
      <div
        className="relative z-20 -mt-[31px] -translate-y-[13px]"
        style={{ width: M.plusSize, height: M.plusSize }}
      >
        <div inert={!open} className="absolute top-1/2 left-1/2 size-0">
          <FanItem angle={DICTATE_ANGLE} index={0} open={open} label={t('dictate')} off>
            <button type="button" disabled aria-label={t('dictate')} className={fanButtonClass(true)}>
              <Mic size={24} strokeWidth={2} aria-hidden />
            </button>
          </FanItem>
          <FanItem angle={WRITE_ANGLE} index={1} open={open} label={t('write')}>
            <button
              ref={writeRef}
              type="button"
              aria-label={t('write')}
              onClick={() => {
                close()
                onWrite()
              }}
              className={fanButtonClass(false)}
            >
              <PenLine size={24} strokeWidth={2} aria-hidden />
            </button>
          </FanItem>
          <FanItem angle={PHOTO_ANGLE} index={2} open={open} label={t('photo')} off={!photoEnabled}>
            {photoEnabled ? (
              <label aria-label={t('photo')} className={`${fanButtonClass(false)} cursor-pointer`}>
                <Camera size={24} strokeWidth={2} aria-hidden />
                <input
                  type="file"
                  accept="image/*"
                  data-testid="quick-add-photo-input"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    // Reset so picking the same photo again still fires `change`.
                    event.target.value = ''
                    // Closed the picker without a photo: nothing opens.
                    if (!file) return
                    close()
                    onPhoto(file)
                  }}
                />
              </label>
            ) : (
              <button type="button" disabled aria-label={t('photo')} className={fanButtonClass(true)}>
                <Camera size={24} strokeWidth={2} aria-hidden />
              </button>
            )}
          </FanItem>
        </div>

        <button
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-label={open ? t('close') : t('open')}
          onClick={() => setOpen((o) => !o)}
          // The ring in the bar's color lifts the «+» off the content scrolling
          // behind it (5px, `QUICK_ADD_METRICS.plusRing`); it fades on the scrim.
          className={`flex size-full cursor-pointer items-center justify-center rounded-full bg-positive text-white shadow-lg ring-5 transition-[box-shadow,opacity] duration-200 motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60 ${
            open ? 'ring-transparent' : 'ring-card'
          }`}
        >
          <Plus
            size={30}
            strokeWidth={2.5}
            aria-hidden
            className={`transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-45' : ''}`}
          />
        </button>
      </div>

      <span
        aria-hidden
        className={`relative z-20 text-[10px] leading-[14px] font-bold text-emerald-deep transition-opacity motion-reduce:transition-none ${
          open ? 'opacity-0' : ''
        }`}
      >
        {t('new')}
      </span>
    </div>
  )
}

const fanButtonClass = (off: boolean) =>
  `flex items-center justify-center rounded-full ${
    off ? 'cursor-not-allowed bg-white/22 text-white/55' : 'bg-card text-emerald-deep shadow-lg'
  }`

const FanItem = ({
  angle,
  index,
  open,
  label,
  off = false,
  children,
}: {
  angle: number
  index: number
  open: boolean
  label: string
  off?: boolean
  children: ReactNode
}) => {
  const { x, y } = quickAddFanOffset(angle)
  return (
    <div
      className="absolute top-0 left-0 flex w-20 flex-col items-center gap-1.5 transition-[transform,opacity] duration-[260ms] ease-[cubic-bezier(.2,.9,.25,1.15)] motion-reduce:transition-none"
      style={{
        marginLeft: -40,
        marginTop: -M.fanButton / 2,
        opacity: open ? 1 : 0,
        pointerEvents: open ? 'auto' : 'none',
        transform: open ? `translate(${x}px, ${y}px) scale(1)` : 'translate(0, 0) scale(0.4)',
        transitionDelay: open ? `${index * 30}ms` : '0ms',
      }}
    >
      <div style={{ width: M.fanButton, height: M.fanButton }} className="[&>*]:size-full">
        {children}
      </div>
      <span
        aria-hidden
        className={`text-xs font-bold [text-shadow:0_1px_2px_rgba(0,0,0,.25)] ${off ? 'text-white/50' : 'text-white'}`}
      >
        {label}
      </span>
    </div>
  )
}
