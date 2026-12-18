'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { Drawer } from '@/components/ui/drawer'
import { useDiscardGuard } from '@/components/layout/use-discard-guard'
import { DiscardChangesDialog } from '@/components/layout/discard-changes-dialog'
import { EditCardForm, type EditCardFormProps } from './edit-card-form'

type EditCardDrawerContextValue = { openEdit: () => void }

const EditCardDrawerContext = createContext<EditCardDrawerContextValue | null>(null)

/**
 * Opens the "Editar tarjeta" drawer. Returns null outside the provider (e.g. the
 * archived-card branch, which has no edit affordance) so consumers can opt out
 * with optional chaining rather than crashing.
 */
export const useEditCardDrawer = (): EditCardDrawerContextValue | null =>
  useContext(EditCardDrawerContext)

// The form props minus the chrome wiring the provider owns itself.
type CardData = Omit<EditCardFormProps, 'variant' | 'onClose' | 'onDirtyChange' | 'onSuccess'>

type Props = {
  card: CardData
  children: ReactNode
}

/**
 * Hosts the edit-card form in a right-side drawer over the card detail, reusing
 * the same Drawer primitive + form chrome as "Registrar movimiento". It is the
 * only way to edit a card on the web: there is no edit page (spec
 * `web-app-shell`). The header's pencil and «Cargar límite» both open it.
 */
export function EditCardDrawerProvider({ card, children }: Props) {
  const t = useTranslations('cards')
  const [open, setOpen] = useState(false)
  // Bump on each open so the form remounts to a clean (re-prefilled) state.
  const [formInstance, setFormInstance] = useState(0)
  // Closing with unsaved changes — ✕, «Cancelar», Esc or the scrim, all routed
  // here — asks first (spec `unsaved-changes`). Saving closes straight away.
  const guard = useDiscardGuard(useCallback(() => setOpen(false), []))

  const openEdit = useCallback(() => {
    setFormInstance((n) => n + 1)
    setOpen(true)
  }, [])

  return (
    <EditCardDrawerContext.Provider value={{ openEdit }}>
      {children}
      <Drawer open={open} onClose={guard.requestClose} widthPx={540} ariaLabel={t('edit.title')}>
        <EditCardForm
          key={formInstance}
          {...card}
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
    </EditCardDrawerContext.Provider>
  )
}
