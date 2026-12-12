// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { emptyFilters } from '@grana/transactions'

/**
 * Two shapes of the same search (spec `activity`): on Actividad the field is
 * always in view (`searchMode="inline"`), with a clear control and no
 * «Cancelar»; on the account detail, whose row also holds its title, search is
 * an icon that expands. Both debounce the query by 300ms.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
  useLocale: () => 'es',
}))
vi.mock('next/link', () => ({
  default: ({ children, ...rest }: { children: React.ReactNode }) => <a {...rest}>{children}</a>,
}))

const { MovementFilters } = await import('../components/movement-filters')

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const setup = (searchMode?: 'inline' | 'expandable') => {
  const onSetQuery = vi.fn()
  render(
    <MovementFilters
      filters={emptyFilters()}
      onApply={vi.fn()}
      onClearAll={vi.fn()}
      onSetQuery={onSetQuery}
      accounts={[]}
      categories={[]}
      showAccount={false}
      searchMode={searchMode}
      sharedToggle={{ active: true, onToggle: vi.fn() }}
    />,
  )
  return { onSetQuery }
}

const field = () => screen.queryByRole('textbox', { name: 'transactions.filters.search' })

describe('MovementFilters searchMode="inline"', () => {
  it('shows the field from the start, next to the other three icons', () => {
    setup('inline')
    expect(field()).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'transactions.filters.search' })).toBeNull()
    expect(screen.getByLabelText('transactions.header.see_recurrences')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'transactions.filters.hide_shared' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'transactions.filters.filters_button' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'transactions.filters.cancel' })).toBeNull()
  })

  it('applies the search 300ms after the last key, and clearing removes it', () => {
    vi.useFakeTimers()
    const { onSetQuery } = setup('inline')
    fireEvent.change(field()!, { target: { value: 'coto' } })
    act(() => vi.advanceTimersByTime(299))
    expect(onSetQuery).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onSetQuery).toHaveBeenLastCalledWith('coto')

    fireEvent.click(screen.getByRole('button', { name: 'transactions.filters.clear_search' }))
    expect(onSetQuery).toHaveBeenLastCalledWith('')
    expect((field() as HTMLInputElement).value).toBe('')
    // Still in view: there is nothing to cancel back to.
    expect(field()).not.toBeNull()
  })
})

describe('MovementFilters searchMode="expandable" (default)', () => {
  it('starts as an icon that expands to a field with «Cancelar»', () => {
    setup()
    expect(field()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'transactions.filters.search' }))
    expect(field()).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'transactions.filters.cancel' }))
    expect(field()).toBeNull()
  })
})
