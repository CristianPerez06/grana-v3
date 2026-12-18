'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { getHousehold } from '@grana/shared'
import { createClient } from '@/lib/backend/client'
import { QUERY_KEYS } from '@/lib/transactions/query-keys'
import { Drawer } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { useDiscardGuard } from '@/components/layout/use-discard-guard'
import { DiscardChangesDialog } from '@/components/layout/discard-changes-dialog'
import { CreateCategoryForm } from './create-category-form'

/**
 * Header action on the categories list: opens the "Nueva categoría" drawer.
 * Trigger and Drawer are colocated, so this owns the open state directly — no
 * context needed. There is no create page to fall back to (spec
 * `web-app-shell`). The form remounts on each open (`key`) to reset to clean
 * state.
 */
export function CreateCategoryButton() {
  const t = useTranslations('settings.categories')
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [formInstance, setFormInstance] = useState(0)
  // Closing with unsaved changes — ✕, «Cancelar», Esc or the scrim, all routed
  // here — asks first (spec `unsaved-changes`). Saving closes straight away.
  const guard = useDiscardGuard(useCallback(() => setOpen(false), []))

  // Same key the transactions header and drawer loader use, so this costs no
  // extra fetch once the user has been through /activity. Gates the "Es
  // del hogar" switch: without a household there is nothing to put it into.
  const householdQuery = useQuery({
    queryKey: QUERY_KEYS.householdDetail,
    queryFn: () => getHousehold(createClient()),
  })
  const hasHousehold = householdQuery.data != null

  // Bridge: open the create drawer when arriving with `?nuevaCategoria=1` (e.g.
  // the "+ Agregar nueva categoría" shortcut in the movement form), so category
  // creation always shows in the drawer — consistent with the rest of the app.
  // We clean the param afterwards so a refresh or back-nav doesn't reopen it.
  const bridgedRef = useRef(false)
  useEffect(() => {
    if (bridgedRef.current) return
    const params = new URLSearchParams(window.location.search)
    if (params.get('nuevaCategoria') !== '1') return
    bridgedRef.current = true
    // Intentional: bridge the URL param to drawer state once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFormInstance((n) => n + 1)
    setOpen(true)
    params.delete('nuevaCategoria')
    const qs = params.toString()
    router.replace(qs ? `${window.location.pathname}?${qs}` : window.location.pathname)
  }, [router])

  const openCreate = () => {
    setFormInstance((n) => n + 1)
    setOpen(true)
  }

  return (
    <>
      <Button className="inline-flex w-auto" onClick={openCreate}>
        <Plus className="size-4" aria-hidden />
        {t('actions.add')}
      </Button>
      <Drawer open={open} onClose={guard.requestClose} widthPx={540} ariaLabel={t('new.title')}>
        <CreateCategoryForm
          key={formInstance}
          hasHousehold={hasHousehold}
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
