'use client'

import { useState } from 'react'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { CategoryDrillBadge, CategoryDrillPickerProps } from '@grana/ui-contracts'

/**
 * The category list with one level of subcategory drill — the movement form's
 * choice, shared with the filter panel (spec `activity`). Tapping a category's
 * name picks the whole category; its arrow opens its subcategories, under a
 * «back» row and «whole category». With `splitDrill={false}` (the form on
 * desktop) a drillable row drills instead of picking.
 *
 * Only the list: the host puts it inside its own popover or panel.
 */
export function CategoryDrillPicker({
  categories,
  categoryId,
  subcategoryId,
  onPick,
  wholeCategoryLabel,
  drillLabel,
  splitDrill = true,
  header,
  footer,
}: CategoryDrillPickerProps) {
  const [drillId, setDrillId] = useState<string | null>(null)
  const drill = drillId ? categories.find((c) => c.id === drillId) ?? null : null

  const pick = (catId: string, subId: string | null) => {
    setDrillId(null)
    onPick(catId, subId)
  }

  const rowCls = 'flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-state-hover'
  const check = <Check className="size-4 shrink-0 text-emerald" aria-hidden />

  if (drill) {
    return (
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => setDrillId(null)}
          className="flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-left text-sm font-semibold text-text-muted transition-colors hover:bg-state-hover"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {drill.leading}
          <span>{drill.label}</span>
        </button>
        <button type="button" onClick={() => pick(drill.id, null)} className={rowCls}>
          <span className="flex-1 text-sm font-medium text-text">{wholeCategoryLabel}</span>
          {categoryId === drill.id && !subcategoryId && check}
        </button>
        {drill.subcategories.map((s) => (
          <button key={s.id} type="button" onClick={() => pick(drill.id, s.id)} className={rowCls}>
            <span className="flex-1 truncate text-sm text-text">{s.label}</span>
            <Badges badges={s.badges} />
            {categoryId === drill.id && subcategoryId === s.id && check}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-0.5">
      {header}
      {categories.map((c) => {
        const drillable = c.subcategories.length > 0
        const picked = categoryId === c.id && !subcategoryId
        const name = (
          <>
            {c.leading}
            <span className="flex-1 truncate text-sm font-medium text-text">{c.label}</span>
            <Badges badges={c.badges} />
          </>
        )
        if (drillable && splitDrill) {
          return (
            <div key={c.id} className="flex items-center gap-1 rounded-[10px] pr-1 transition-colors hover:bg-state-hover">
              <button
                type="button"
                onClick={() => pick(c.id, null)}
                className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left"
              >
                {name}
                {(picked || (categoryId === c.id && subcategoryId)) && check}
              </button>
              <button
                type="button"
                onClick={() => setDrillId(c.id)}
                aria-label={drillLabel(c.label)}
                className="shrink-0 rounded-md p-1.5 text-text-soft transition-colors hover:bg-state-hover"
              >
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )
        }
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => (drillable ? setDrillId(c.id) : pick(c.id, null))}
            className={rowCls}
          >
            {name}
            {drillable ? <ChevronRight className="size-4 shrink-0 text-text-soft" aria-hidden /> : picked && check}
          </button>
        )
      })}
      {footer}
    </div>
  )
}

function Badges({ badges }: { badges?: CategoryDrillBadge[] }) {
  if (!badges?.length) return null
  return (
    <>
      {badges.map((b) => (
        <span
          key={b.label}
          className={
            b.tone === 'household'
              ? 'shrink-0 rounded-full bg-emerald/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-emerald-deep'
              : 'shrink-0 rounded-full bg-border-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-text-muted'
          }
        >
          {b.label}
        </span>
      ))}
    </>
  )
}
