// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Institution } from '@/lib/accounts/types'

/**
 * THE BANK SEARCH WORKS FROM THE KEYBOARD (#301, finding 6).
 *
 * The list only answered the mouse: Tab out of the field closed it, so there
 * was no way to reach a bank. Now ↓/↑ move through the options with focus kept
 * in the field, and Enter picks — on the account panels and the card panels.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key
    return values == null ? full : `${full}(${JSON.stringify(values)})`
  },
}))
vi.mock('@/app/_actions/institutions', () => ({ createCustomInstitution: vi.fn() }))

const { BankSelector } = await import('@/app/(app)/accounts/_components/bank-selector')
const { BankSelectorField } = await import('@/app/(app)/cards/_components/card-form-ui')

afterEach(cleanup)

const institution = (id: string, name: string) =>
  ({ id, name, brand_color: '#123456', icon_type: 'bank', user_id: null }) as unknown as Institution

const institutions = [institution('a', 'Banco Nación'), institution('b', 'Galicia'), institution('c', 'Ualá')]

function Harness({ which, onSelect }: { which: 'account' | 'card'; onSelect: (i: Institution) => void }) {
  const [search, setSearch] = useState('')
  const [institutionId, setInstitutionId] = useState('')
  const props = {
    institutions,
    institutionId,
    search,
    onSearchChange: setSearch,
    onSelect: (i: Institution) => {
      setInstitutionId(i.id)
      setSearch(i.name)
      onSelect(i)
    },
    label: 'Banco',
    placeholder: 'Buscá tu banco',
  }
  return which === 'account' ? (
    <BankSelector {...props} />
  ) : (
    <BankSelectorField {...props} noResultsLabel="Sin resultados" />
  )
}

describe.each(['account', 'card'] as const)('bank search on the %s panel', (which) => {
  it('↓ and Enter pick a bank without leaving the field', () => {
    const onSelect = vi.fn()
    render(<Harness which={which} onSelect={onSelect} />)
    const field = screen.getByRole('combobox', { name: 'Banco' })
    fireEvent.focus(field)
    expect(field.getAttribute('aria-expanded')).toBe('true')

    fireEvent.keyDown(field, { key: 'ArrowDown' })
    fireEvent.keyDown(field, { key: 'ArrowDown' })
    const active = document.getElementById(field.getAttribute('aria-activedescendant')!)
    expect(active?.textContent).toContain('Galicia')
    expect(active?.getAttribute('aria-selected')).toBe('true')

    fireEvent.keyDown(field, { key: 'ArrowUp' })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Banco Nación' }))
  })

  it('Enter with the list open never submits the form behind it', () => {
    const onSubmit = vi.fn((e: Event) => e.preventDefault())
    render(
      <form onSubmit={(e) => onSubmit(e.nativeEvent)}>
        <Harness which={which} onSelect={() => {}} />
      </form>,
    )
    const field = screen.getByRole('combobox', { name: 'Banco' })
    fireEvent.focus(field)
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    field.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)
  })
})
