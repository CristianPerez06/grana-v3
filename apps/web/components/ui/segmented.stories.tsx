import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import { Segmented } from './segmented'

const meta: Meta<typeof Segmented> = {
  title: 'UI/Segmented',
  component: Segmented,
  parameters: { layout: 'padded' },
}
export default meta

type Story = StoryObj<typeof Segmented>

const TYPES = [
  { value: 'gasto', label: 'Gasto' },
  { value: 'ingreso', label: 'Ingreso' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'ajuste', label: 'Ajuste' },
  { value: 'cambio', label: 'Cambio' },
]

export const FiveOptions: Story = {
  render: () => {
    const [value, setValue] = useState('gasto')
    return (
      <div className="w-[520px]">
        <Segmented value={value} options={TYPES} onValueChange={setValue} ariaLabel="Tipo de movimiento" />
      </div>
    )
  },
}

export const WithDisabledOptions: Story = {
  render: () => {
    // Edit mode: type can't be changed — every non-active option is disabled.
    const value = 'ingreso'
    const options = TYPES.map((o) => ({ ...o, disabled: o.value !== value }))
    return (
      <div className="w-[520px]">
        <Segmented value={value} options={options} onValueChange={() => {}} ariaLabel="Tipo (edición)" />
      </div>
    )
  },
}

// Filter selectors (Actividad's panel): the option that narrows nothing stays
// white; any other active option shows in slate.
export const FilterSlate: Story = {
  render: () => {
    const [scope, setScope] = useState('all')
    const [currency, setCurrency] = useState('')
    return (
      <div className="flex w-[360px] flex-col gap-3">
        <Segmented
          value={scope}
          activeTone="slate"
          shape="soft"
          neutralValue="all"
          options={[
            { value: 'all', label: 'Toda' },
            { value: 'mine', label: 'Solo mía' },
            { value: 'shared', label: 'Compartida' },
          ]}
          onValueChange={setScope}
          ariaLabel="Actividad"
        />
        <Segmented
          value={currency}
          activeTone="slate"
          shape="soft"
          allowDeselect
          options={[
            { value: 'ARS', label: 'ARS' },
            { value: 'USD', label: 'USD' },
          ]}
          onValueChange={setCurrency}
          ariaLabel="Moneda"
        />
      </div>
    )
  },
}
