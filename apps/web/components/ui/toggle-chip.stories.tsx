import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { CreditCard, Repeat } from 'lucide-react'
import { ToggleChip } from './toggle-chip'

const meta: Meta<typeof ToggleChip> = {
  title: 'UI/ToggleChip',
  component: ToggleChip,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof ToggleChip>

export const Row: Story = {
  render: () => {
    const [card, setCard] = useState(false)
    const [rec, setRec] = useState(true)
    const [usd, setUsd] = useState(false)
    return (
      <div className="flex gap-2">
        <ToggleChip pressed={card} onPressedChange={setCard} label="Con tarjeta">
          <CreditCard size={16} />
        </ToggleChip>
        <ToggleChip pressed={rec} onPressedChange={setRec} label="Recurrentes">
          <Repeat size={16} />
        </ToggleChip>
        <ToggleChip pressed={usd} onPressedChange={setUsd} label="En dólares">
          US$
        </ToggleChip>
      </div>
    )
  },
}
