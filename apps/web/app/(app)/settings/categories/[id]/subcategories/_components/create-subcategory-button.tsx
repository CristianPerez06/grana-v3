'use client'

import { useCallback, useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Drawer } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { useDiscardGuard } from '@/components/layout/use-discard-guard'
import { DiscardChangesDialog } from '@/components/layout/discard-changes-dialog'
import { CreateSubcategoryForm } from './create-subcategory-form'

/**
 * Header action on the subcategories list: opens the "Nueva subcategoría" drawer
 * for the category in the path. Trigger and Drawer are colocated (own open state).
 * There is no create page to fall back to (spec `web-app-shell`). `disabled` keeps
 * the button visible from first paint while the parent category resolves.
 */
type Props = {
  categoryId: string
  disabled?: boolean
}

export function CreateSubcategoryButton({ categoryId, disabled = false }: Props) {
  const t = useTranslations('settings.categories')
  const [open, setOpen] = useState(false)
  const [formInstance, setFormInstance] = useState(0)
  // Closing with unsaved changes — ✕, «Cancelar», Esc or the scrim, all routed
  // here — asks first (spec `unsaved-changes`). Saving closes straight away.
  const guard = useDiscardGuard(useCallback(() => setOpen(false), []))

  const openCreate = () => {
    setFormInstance((n) => n + 1)
    setOpen(true)
  }

  return (
    <>
      <Button className="inline-flex w-auto" disabled={disabled} onClick={openCreate}>
        <Plus className="size-4" aria-hidden />
        {t('actions.add')}
      </Button>
      <Drawer
        open={open}
        onClose={guard.requestClose}
        widthPx={540}
        ariaLabel={t('subcategories.new.title')}
      >
        <CreateSubcategoryForm
          key={formInstance}
          categoryId={categoryId}
          onClose={guard.requestClose}
          onDirtyChange={guard.setDirty}
          onSuccess={() => setOpen(false)}
        />
        <DiscardChangesDialog
          open={guard.asking}
          onDiscard={guard.discard}
          onKeepEditing={guard.keepEditing}
        />
      </Drawer>
    </>
  )
}
