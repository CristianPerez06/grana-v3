// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { emptyFilters, type MovementFiltersState } from '@grana/transactions'

/**
 * The filters panel works on a DRAFT (spec `transactions`: «Elegir en el panel
 * no cambia la lista hasta Aplicar» and «Cerrar sin aplicar descarta lo
 * elegido»). It used to apply every choice the moment it was made, so the list
 * moved behind the panel while the person was still choosing. What this pins is
 * the wiring: nothing reaches the host until «Aplicar», and a dismissed panel
 * reopens on the applied filters.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
  useLocale: () => 'es',
}))
vi.mock('next/link', () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

const { MovementFilters } = await import('../components/movement-filters')

afterEach(cleanup)

const setup = (filters: MovementFiltersState = emptyFilters()) => {
  const onApply = vi.fn()
  render(
    <MovementFilters
      filters={filters}
      onApply={onApply}
      onClearAll={vi.fn()}
      onSetQuery={vi.fn()}
      accounts={[]}
      categories={[]}
      showAccount={false}
    />,
  )
  const openPanel = () => fireEvent.click(screen.getByRole('button', { name: 'transactions.filters.filters_button' }))
  const usd = () => screen.getByRole('button', { name: 'USD' })
  return { onApply, openPanel, usd }
}

describe('MovementFilters panel', () => {
  it('choosing does not reach the list; «Aplicar» does, and closes the panel', () => {
    const { onApply, openPanel, usd } = setup()
    openPanel()
    fireEvent.click(usd())
    expect(usd().getAttribute('aria-pressed')).toBe('true')
    expect(onApply).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'transactions.filters.apply' }))
    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply.mock.calls[0][0]).toEqual({ ...emptyFilters(), currency: 'USD' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closing without «Aplicar» discards the draft; reopening shows the applied filters', () => {
    const { onApply, openPanel, usd } = setup()
    openPanel()
    fireEvent.click(usd())
    fireEvent.click(screen.getByRole('button', { name: 'transactions.filters.close' }))
    expect(onApply).not.toHaveBeenCalled()

    openPanel()
    expect(usd().getAttribute('aria-pressed')).toBe('false')
  })

  it('Escape closes like a tap outside: discarding', () => {
    const { onApply, openPanel, usd } = setup()
    openPanel()
    fireEvent.click(usd())
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onApply).not.toHaveBeenCalled()
  })
})
