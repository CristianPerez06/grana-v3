// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

/**
 * The real create panels ask before discarding unsaved changes (spec
 * `unsaved-changes`), through the real `Drawer`.
 *
 * No stand-in for the drawer on purpose: the bug this pins lived exactly in the
 * part a stand-in would replace. The ✕ and «Cancelar» asked, but the scrim and
 * Esc went straight to the host's `onClose` — Radix routes them there — and the
 * card was lost without a word.
 */

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}))
vi.mock('@/app/_actions/credit-cards', () => ({ createCreditCard: vi.fn() }))
vi.mock('@/app/_actions/accounts', () => ({ createAccount: vi.fn() }))
vi.mock('@/app/_actions/categories', () => ({ createCategory: vi.fn() }))
vi.mock('@/app/_actions/institutions', () => ({ createCustomInstitution: vi.fn() }))
vi.mock('@/lib/backend/client', () => ({ createClient: () => ({}) }))
vi.mock('@grana/shared', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@grana/shared')>()),
  getHousehold: async () => null,
}))

const { AddCardButton } = await import('@/app/(app)/cards/_components/add-card-button')
const { CreateAccountButton } = await import(
  '@/app/(app)/accounts/_components/create-account-button'
)
const { CreateCategoryButton } = await import(
  '@/app/(app)/settings/categories/_components/create-category-button'
)

const withQueryClient = (ui: ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

// Radix attaches its outside-pointer listener on the tick after the panel opens.
const nextTick = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)))

const scrim = () => document.querySelector<HTMLElement>('.grana-scrim')
const question = () => screen.queryByRole('alertdialog')

const panels = [
  {
    name: 'card create',
    render: () => withQueryClient(<AddCardButton institutions={[]} networks={[]} />),
    opener: 'cards.actions.add_label',
    field: 'cards.labels.name',
  },
  {
    name: 'account create',
    render: () => withQueryClient(<CreateAccountButton institutions={[]} />),
    opener: 'accounts.actions.create',
    field: 'accounts.labels.name',
  },
  {
    name: 'category create',
    render: () => withQueryClient(<CreateCategoryButton />),
    opener: 'settings.categories.actions.add',
    field: 'settings.categories.form.name_label',
  },
]

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
afterEach(cleanup)

describe.each(panels)('the $name panel', ({ render: renderPanel, opener, field }) => {
  const open = async () => {
    renderPanel()
    fireEvent.click(screen.getByRole('button', { name: opener }))
    await nextTick()
  }
  const type = (value: string) =>
    fireEvent.change(screen.getByLabelText(field), { target: { value } })
  const fieldValue = () => (screen.queryByLabelText(field) as HTMLInputElement | null)?.value

  it('closes straight away on the scrim when nothing changed', async () => {
    await open()
    fireEvent.pointerDown(scrim()!)
    expect(question()).toBeNull()
    expect(screen.queryByLabelText(field)).toBeNull()
  })

  it('asks on the scrim when something changed, and keeps what was typed', async () => {
    await open()
    type('Mi tarjeta')
    fireEvent.pointerDown(scrim()!)
    expect(question()).not.toBeNull()
    expect(fieldValue()).toBe('Mi tarjeta')
  })

  it('asks on Esc too', async () => {
    await open()
    type('Mi tarjeta')
    fireEvent.keyDown(screen.getByLabelText(field), { key: 'Escape' })
    expect(question()).not.toBeNull()
    expect(fieldValue()).toBe('Mi tarjeta')
  })

  it('«Seguir editando» goes back to the form, «Descartar» closes it', async () => {
    await open()
    type('Mi tarjeta')
    fireEvent.pointerDown(scrim()!)
    fireEvent.click(screen.getByText('common.discard_changes.keep_editing'))
    expect(question()).toBeNull()
    expect(fieldValue()).toBe('Mi tarjeta')

    fireEvent.pointerDown(scrim()!)
    fireEvent.click(screen.getByText('common.discard_changes.discard'))
    expect(screen.queryByLabelText(field)).toBeNull()
  })
})
