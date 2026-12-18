'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'

/**
 * "Discard your changes?" confirmation for a create/edit form (spec
 * `unsaved-changes`). One text for every form, `common.discard_changes`, so it
 * never names the thing being edited.
 *
 * Deliberately NOT a Radix `AlertDialog`. A second Radix modal opened over an
 * open `Dialog` portals to `document.body`, i.e. OUTSIDE the drawer's locked
 * subtree, and inherits that lock's side effects: the outer modal sets
 * `pointer-events: none` on the body and marks everything else `aria-hidden`,
 * and the two dismissable layers arbitrate Esc and outside-clicks between them.
 * `components/ui/drawer.tsx` already documents the same trap for popovers
 * portal'd to the body.
 *
 * So this renders as a plain layer, with no portal, no second focus trap and no
 * layer stack, absolutely positioned INSIDE the drawer panel. The drawer's
 * `Dialog.Content` is `position: fixed`, so `absolute inset-0` covers exactly
 * the panel: the drawer asks, instead of a page-wide modal stacking a second
 * scrim over the first.
 */
type Props = {
  open: boolean
  /** Close the form and lose the edits. */
  onDiscard: () => void
  /** Dismiss the confirmation and stay in the form. */
  onKeepEditing: () => void
}

export const DiscardChangesDialog = ({ open, onDiscard, onKeepEditing }: Props) => {
  const t = useTranslations('common.discard_changes')
  if (!open) return null
  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-scrim p-5 backdrop-blur-[2px]"
      // Clicking the backdrop is the safe choice, not the destructive one.
      onClick={onKeepEditing}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        // Swallow it: without this the drawer's own Esc handler would fire and
        // ask to close all over again.
        e.stopPropagation()
        onKeepEditing()
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={t('title')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] rounded-[18px] border border-border bg-card p-6 shadow-xl"
      >
        <p className="text-[16px] font-bold text-text">{t('title')}</p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-text-muted">{t('body')}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" autoFocus onPress={onKeepEditing} className="w-auto">
            {t('keep_editing')}
          </Button>
          <Button type="button" variant="destructive" onPress={onDiscard} className="w-auto">
            {t('discard')}
          </Button>
        </div>
      </div>
    </div>
  )
}
