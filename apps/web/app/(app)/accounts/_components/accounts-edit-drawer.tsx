'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { Drawer } from '@/components/ui/drawer'
import { useDiscardGuard } from '@/components/layout/use-discard-guard'
import { DiscardChangesDialog } from '@/components/layout/discard-changes-dialog'
import { EditAccountForm } from './edit-account-form'
import type { AccountWithDetails, Institution } from '@/lib/accounts/types'

type AccountsEditDrawerContextValue = { openEdit: (account: AccountWithDetails) => void }

const AccountsEditDrawerContext = createContext<AccountsEditDrawerContextValue | null>(null)

/** Opens the "Editar cuenta" drawer from a list row. Null outside the provider, where «Editar» stays disabled. */
export const useAccountsEditDrawer = (): AccountsEditDrawerContextValue | null =>
  useContext(AccountsEditDrawerContext)

type Props = {
  institutions: Institution[]
  children: ReactNode
}

/**
 * Hosts a single edit-account drawer over the accounts list so every row's
 * "Editar" opens the same drawer the detail page uses — there is no edit page
 * (spec `web-app-shell`). The row passes its own account into `openEdit`. The
 * form remounts on each open (`key`) so it re-prefills cleanly for whichever
 * account is edited.
 */
export function AccountsEditDrawerProvider({ institutions, children }: Props) {
  const t = useTranslations('accounts')
  const [editing, setEditing] = useState<AccountWithDetails | null>(null)
  const [formInstance, setFormInstance] = useState(0)
  // Closing with unsaved changes — ✕, «Cancelar», Esc or the scrim, all routed
  // here — asks first (spec `unsaved-changes`). Saving closes straight away.
  const guard = useDiscardGuard(useCallback(() => setEditing(null), []))

  const openEdit = useCallback((account: AccountWithDetails) => {
    setFormInstance((n) => n + 1)
    setEditing(account)
  }, [])

  return (
    <AccountsEditDrawerContext.Provider value={{ openEdit }}>
      {children}
      <Drawer
        open={editing !== null}
        onClose={guard.requestClose}
        widthPx={540}
        ariaLabel={t('edit_title')}
      >
        {editing && (
          <EditAccountForm
            key={formInstance}
            account={editing}
            institutions={institutions}
            onClose={guard.requestClose}
            onDirtyChange={guard.setDirty}
            onSuccess={() => setEditing(null)}
          />
        )}
        <DiscardChangesDialog
          open={guard.asking}
          onDiscard={guard.discard}
          onKeepEditing={guard.keepEditing}
        />
      </Drawer>
    </AccountsEditDrawerContext.Provider>
  )
}
