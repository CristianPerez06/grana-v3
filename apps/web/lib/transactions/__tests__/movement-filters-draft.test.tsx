// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { emptyFilters, type MovementFiltersState } from '@grana/transactions'

/**
 * The filters panel works on a DRAFT (spec `activity`: «Elegir en el panel
 * no cambia la lista hasta Aplicar» and «Cerrar sin aplicar descarta lo
 * elegido»). It used to apply every choice the moment it was made, so the list
 * moved behind the panel while the person was still choosing. What this pins is
 * the wiring: nothing reaches the host until «Ver N movimientos», a dismissed
 * panel reopens on the applied filters, and the button speaks the host's count.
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

const setup = (
  filters: MovementFiltersState = emptyFilters(),
  count: { draftCount?: number | null } = {},
) => {
  const onApply = vi.fn()
  const onDraftChange = vi.fn()
  render(
    <MovementFilters
      filters={filters}
      onApply={onApply}
      onClearAll={vi.fn()}
      onSetQuery={vi.fn()}
      accounts={[]}
      categories={[]}
      onDraftChange={onDraftChange}
      {...count}
    />,
  )
  const openPanel = () =>
    fireEvent.click(screen.getAllByRole('button', { name: 'transactions.filters.filters_button' })[0])
  const usd = () => screen.getByRole('radio', { name: 'USD' })
  const apply = () => screen.getByRole('button', { name: /^transactions\.filters\.see_/ })
  return { onApply, onDraftChange, openPanel, usd, apply }
}

describe('MovementFilters panel', () => {
  it('choosing does not reach the list; «Aplicar» does, and closes the panel', () => {
    const { onApply, onDraftChange, openPanel, usd, apply } = setup()
    openPanel()
    fireEvent.click(usd())
    expect(usd().getAttribute('aria-checked')).toBe('true')
    expect(onApply).not.toHaveBeenCalled()
    // The host hears the draft, to count it.
    expect(onDraftChange).toHaveBeenLastCalledWith({ ...emptyFilters(), currency: 'USD' })

    fireEvent.click(apply())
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
    expect(usd().getAttribute('aria-checked')).toBe('false')
  })

  it('«Limpiar todo» resets the draft and keeps the panel open', () => {
    const { onApply, openPanel, usd, apply } = setup({ ...emptyFilters(), currency: 'USD' })
    openPanel()
    expect(usd().getAttribute('aria-checked')).toBe('true')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'transactions.filters.clear_all' }))
    expect(onApply).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(usd().getAttribute('aria-checked')).toBe('false')

    fireEvent.click(apply())
    expect(onApply.mock.calls[0][0]).toEqual(emptyFilters())
  })

  it('Escape closes like a tap outside: discarding', () => {
    const { onApply, openPanel, usd } = setup()
    openPanel()
    fireEvent.click(usd())
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onApply).not.toHaveBeenCalled()
  })

  it('the button speaks the count: N, one, none (disabled), and pending', () => {
    const label = (draftCount: number | null | undefined) => {
      cleanup()
      const { openPanel, apply } = setup(emptyFilters(), { draftCount })
      openPanel()
      return apply()
    }
    expect(label(12).textContent).toBe('transactions.filters.see_count')
    expect(label(1).textContent).toBe('transactions.filters.see_one')
    const none = label(0)
    expect(none.textContent).toBe('transactions.filters.see_none')
    expect((none as HTMLButtonElement).disabled).toBe(true)
    expect(label(null).textContent).toBe('transactions.filters.see_pending')
  })
})
