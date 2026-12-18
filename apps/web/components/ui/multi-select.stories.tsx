import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { MultiSelect } from './multi-select'

const meta: Meta<typeof MultiSelect> = {
  title: 'UI/MultiSelect',
  component: MultiSelect,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof MultiSelect>

const SECTIONS = [
  { title: 'Cuentas', options: [{ value: 'wallet', label: 'Billetera' }, { value: 'bank', label: 'Galicia' }] },
  { title: 'Tarjetas', options: [{ value: 'visa', label: 'Visa Galicia' }, { value: 'amex', label: 'Amex' }] },
]

export const PaidWith: Story = {
  render: () => {
    const [value, setValue] = useState<string[]>(['wallet', 'visa'])
    const names = SECTIONS.flatMap((s) => s.options).filter((o) => value.includes(o.value)).map((o) => o.label)
    return (
      <div className="w-[360px]">
        <MultiSelect
          value={value}
          sections={SECTIONS}
          onValueChange={setValue}
          summary={names.length ? names.join(', ') : 'Todas'}
          badge={names.length || undefined}
          selectAllLabel="Marcar todas"
          clearAllLabel="Quitar todas"
          ariaLabel="Pagado con"
        />
      </div>
    )
  },
}
