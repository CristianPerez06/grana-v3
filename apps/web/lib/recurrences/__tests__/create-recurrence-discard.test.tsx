// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

/**
 * «Nueva recurrencia» asks before discarding what was typed (spec
 * `unsaved-changes`). It used to be the one create panel that never asked: the
 * ✕, Esc and the scrim all closed it and reset every field.
 *
 * The real `Drawer` on purpose, so Esc and the scrim are Radix's own paths and
 * not a stand-in's.
 */

const onClose = vi.fn()
const createRecurrence = vi.fn(async () => ({ ok: true as const, id: 'r1' }))

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }))
vi.mock('@/app/_actions/recurrences', () => ({
  createRecurrence,
  checkDuplicateRecurrences: vi.fn(async () => []),
}))
// Inline, so the category picker is reachable without driving a second Radix
// layer — saving is not what is under test, only that it does not ask.
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ trigger, children }: { trigger: React.ReactNode; children: React.ReactNode }) => (
    <div>
      {trigger}
      {children}
    </div>
  ),
}))

const { CreateRecurrenceModal } = await import(
  '@/app/(app)/activity/recurring/_components/create-recurrence-modal'
)

const accounts = [
  { id: 'a1', name: 'Billetera', type: 'cash' as const, activeCurrencies: ['ARS'] as ('ARS' | 'USD')[] },
]
const categories = [
  {
    id: 'c1',
    name: 'Comida',
    canonical_name: 'food',
    type: 'expense',
    user_id: null,
    subcategories: [],
  },
] as unknown as Parameters<typeof CreateRecurrenceModal>[0]['categories']

const renderModal = async () => {
  render(
    <CreateRecurrenceModal open onClose={onClose} accounts={accounts} categories={categories} />,
  )
  // Radix attaches its outside-pointer listener on the tick after opening.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

const amount = () => document.getElementById('rec-amount') as HTMLInputElement
const typeAmount = (value: string) => fireEvent.change(amount(), { target: { value } })
const closeButton = () => screen.getByRole('button', { name: 'common.cancel' })
const question = () => screen.queryByRole('alertdialog')
const keepEditing = () => fireEvent.click(screen.getByText('common.discard_changes.keep_editing'))

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  onClose.mockReset()
  createRecurrence.mockClear()
})
afterEach(cleanup)

describe('«Nueva recurrencia» and unsaved changes', () => {
  it('closes straight away when nothing was typed', async () => {
    await renderModal()
    fireEvent.click(closeButton())
    expect(question()).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('asks on the ✕ once an amount is typed, and keeps it', async () => {
    await renderModal()
    typeAmount('15000')
    fireEvent.click(closeButton())
    expect(question()).not.toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    keepEditing()
    // Still there — shown with its thousands separator, the input's own format.
    expect(amount().value).not.toBe('')
  })

  it('asks on Esc and on the scrim too', async () => {
    await renderModal()
    typeAmount('15000')

    fireEvent.keyDown(amount(), { key: 'Escape' })
    expect(question()).not.toBeNull()
    keepEditing()

    fireEvent.pointerDown(document.querySelector<HTMLElement>('.grana-scrim')!)
    expect(question()).not.toBeNull()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('does not count an amount typed and then erased as a change', async () => {
    await renderModal()
    typeAmount('15000')
    typeAmount('')
    fireEvent.click(closeButton())
    expect(question()).toBeNull()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('«Descartar» closes', async () => {
    await renderModal()
    typeAmount('15000')
    fireEvent.click(closeButton())
    fireEvent.click(screen.getByText('common.discard_changes.discard'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('creating closes without asking', async () => {
    await renderModal()
    typeAmount('15000')
    fireEvent.click(screen.getByText('categories.food'))
    fireEvent.click(screen.getByText('recurrences.actions.create'))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(createRecurrence).toHaveBeenCalledTimes(1)
    expect(question()).toBeNull()
  })
})
