'use client'

import { forwardRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { PasswordFieldProps as ContractPasswordFieldProps } from '@grana/ui-contracts'
import { cn } from '@/lib/utils'
import { FormField, type FormFieldProps } from './form-field'

type PasswordFieldProps = Omit<FormFieldProps, 'type'> &
  Pick<ContractPasswordFieldProps, 'toggleLabelShow' | 'toggleLabelHide'>

const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  (
    {
      className,
      toggleLabelShow,
      toggleLabelHide,
      ...props
    },
    ref,
  ) => {
    // The eye's name comes from the catalog, so screen readers hear it in the
    // app's language on every screen, not only where a caller passes one
    // (#301, finding 9).
    const t = useTranslations('common')
    const [visible, setVisible] = useState(false)
    const Icon = visible ? EyeOff : Eye

    return (
      <div className="relative">
        <FormField
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={cn('pr-10', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={
            visible ? (toggleLabelHide ?? t('hide_password')) : (toggleLabelShow ?? t('show_password'))
          }
          aria-pressed={visible}
          className={cn(
            'absolute right-2 top-7 inline-flex h-7 w-7 items-center justify-center rounded-md',
            'text-text-muted transition-colors hover:text-text',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          )}
        >
          <Icon className="h-4 w-4" />
        </button>
      </div>
    )
  },
)
PasswordField.displayName = 'PasswordField'

export { PasswordField }
export type { PasswordFieldProps }
