'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'

type Props = {
  open: boolean
  onClose: () => void
}

export const DeactivateBlockDialog = ({ open, onClose }: Props) => {
  const t = useTranslations('cards')
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-xl bg-background p-6 shadow-xl flex flex-col gap-4">
        <h2 className="text-base font-semibold">{t('deactivate_block.title')}</h2>
        <p className="text-sm text-muted-foreground">
          {t('deactivate_block.description')}
        </p>
        <Button type="button" onPress={onClose} className="w-auto self-end">
          {t('actions.got_it')}
        </Button>
      </div>
    </div>
  )
}
