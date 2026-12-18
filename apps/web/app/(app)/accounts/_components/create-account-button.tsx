'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Drawer } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { useDiscardGuard } from '@/components/layout/use-discard-guard'
import { DiscardChangesDialog } from '@/components/layout/discard-changes-dialog'
import { CreateAccountForm } from './create-account-form'
import type { Institution } from '@/lib/accounts/types'

/**
 * «Crear cuenta»: opens the create-account drawer (the twin of the edit
 * drawer). Trigger and Drawer are colocated, so this owns the open state
 * directly — no context needed. There is no create page to fall back to (spec
 * `web-app-shell`). The header and the empty state each render one. The form
 * remounts on each open (`key`) to reset to clean state.
 */
type Props = {
  institutions: Institution[]
  disabled?: boolean
  /**
   * Open on arrival with `?nuevaCuenta=1`. Only the header's copy sets it: the
   * empty state renders a second button on the same page, and a link must not
   * open two drawers.
   */
  opensFromLink?: boolean
}

export function CreateAccountButton({
  institutions,
  disabled = false,
  opensFromLink = false,
}: Props) {
  const t = useTranslations('accounts')
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [formInstance, setFormInstance] = useState(0)
  // Closing with unsaved changes — ✕, «Cancelar», Esc or the scrim, all routed
  // here — asks first (spec `unsaved-changes`). Saving closes straight away.
  const guard = useDiscardGuard(useCallback(() => setOpen(false), []))

  // Bridge: open the create drawer when arriving with `?nuevaCuenta=1` (e.g. the
  // onboarding "Mis cuentas" path), so account creation always shows in the
  // drawer — consistent with the rest of the app. We wait until institutions
  // are loaded (`disabled` flips false) so the form has its data, then clean the
  // param so a refresh or back-nav doesn't reopen it.
  const bridgedRef = useRef(false)
  useEffect(() => {
    if (!opensFromLink || bridgedRef.current || disabled) return
    const params = new URLSearchParams(window.location.search)
    if (params.get('nuevaCuenta') !== '1') return
    bridgedRef.current = true
    // Intentional: bridge the URL param to drawer state once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFormInstance((n) => n + 1)
    setOpen(true)
    params.delete('nuevaCuenta')
    const qs = params.toString()
    router.replace(qs ? `${window.location.pathname}?${qs}` : window.location.pathname)
  }, [disabled, opensFromLink, router])

  const openCreate = () => {
    setFormInstance((n) => n + 1)
    setOpen(true)
  }

  return (
    <>
      <Button
        className="inline-flex w-auto"
        disabled={disabled}
        onClick={openCreate}
      >
        <Plus className="size-4" aria-hidden />
        {t('actions.create')}
      </Button>
      <Drawer open={open} onClose={guard.requestClose} widthPx={540} ariaLabel={t('actions.create')}>
        <CreateAccountForm
          key={formInstance}
          institutions={institutions}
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
