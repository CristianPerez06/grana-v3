// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'

/**
 * The «Por revisar» button, the one announcement of what waits for an answer on
 * Actividad, the dashboard and the hub. It reserves NO space while reading and
 * renders nothing when nothing is pending or suggested — nor when a money read
 * failed with nothing cached: the header carries no error notices (#258).
 */

const readPending = vi.fn()
const readReimbursements = vi.fn()
const readSuggestion = vi.fn()

vi.mock('@/lib/recurrences/queries', () => ({
  getPendingRecurrenceInstances: () => readPending(),
  getTopRecurrenceSuggestion: () => readSuggestion(),
}))
vi.mock('@/lib/transactions/queries', () => ({
  getPendingReimbursements: () => readReimbursements(),
}))
vi.mock('@/lib/backend/client', () => ({ createClient: () => ({}) }))
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key
    return values == null ? full : `${full}(${JSON.stringify(values)})`
  },
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('@/lib/date', async () => {
  const actual = await vi.importActual<typeof import('@/lib/date')>('@/lib/date')
  return { ...actual, getTodayAR: () => new Date(2026, 9, 7) }
})

const { ReviewPendingButton } = await import(
  '@/lib/recurrences/components/review-pending-button'
)

const renderButton = (origin: 'transactions' | 'dashboard' | 'hub' = 'transactions') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReviewPendingButton origin={origin} />
    </QueryClientProvider>,
  )

const instance = (id: string, due_date: string) => ({ id, due_date })
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  readPending.mockReset()
  readReimbursements.mockReset()
  readSuggestion.mockReset()
  readPending.mockResolvedValue([])
  readReimbursements.mockResolvedValue([])
  readSuggestion.mockResolvedValue(null)
})
afterEach(() => cleanup())

describe('ReviewPendingButton', () => {
  it('renders nothing, and reserves nothing, while a read is in flight', () => {
    readPending.mockReturnValue(new Promise(() => {}))
    const { container } = renderButton()
    expect(container.innerHTML).toBe('')
  })

  it('renders nothing when nothing is pending nor suggested', async () => {
    const { container } = renderButton()
    await tick()
    expect(container.innerHTML).toBe('')
  })

  it('adds vencimientos and reimbursements, stands out when one arrived, and leads to the screen', async () => {
    readPending.mockResolvedValue([instance('a', '2026-10-06'), instance('b', '2026-10-20')])
    readReimbursements.mockResolvedValue([{ id: 'r' }])
    readSuggestion.mockResolvedValue({ fingerprint: 'x' })
    renderButton('dashboard')
    const link = await screen.findByRole('link', {
      name: 'recurrences.review_inbox.aria.both({"total":3,"instances":2,"reimbursements":1})',
    })
    expect(link.getAttribute('href')).toBe('/activity/review?from=dashboard')
    expect(link.className).toContain('md:border-warning-border')
    expect(link.textContent).toContain('recurrences.review_inbox.count({"count":3})')
    expect(screen.getByTestId('review-pending-badge').textContent).toBe('3')
  })

  it('is neutral when every vencimiento is still ahead', async () => {
    readPending.mockResolvedValue([instance('a', '2026-11-23')])
    renderButton()
    const link = await screen.findByRole('link', { name: /review_inbox\.aria\.instances/ })
    expect(link.className).toContain('md:text-slate')
    expect(link.className).not.toContain('md:border-warning-border')
  })

  it('a reimbursement alone never stands out', async () => {
    readReimbursements.mockResolvedValue([{ id: 'r' }])
    renderButton()
    const link = await screen.findByRole('link', { name: /review_inbox\.aria\.reimbursements/ })
    expect(link.className).not.toContain('md:border-warning-border')
    expect(screen.getByTestId('review-pending-badge').textContent).toBe('1')
  })

  it('with only a suggestion it is the bare icon: no count, no label, no badge', async () => {
    readSuggestion.mockResolvedValue({ fingerprint: 'x' })
    renderButton('hub')
    const link = await screen.findByRole('link', { name: 'recurrences.review_inbox.aria.suggestion' })
    expect(link.getAttribute('href')).toBe('/activity/review?from=hub')
    expect(link.textContent).toBe('')
    expect(screen.queryByTestId('review-pending-badge')).toBeNull()
  })

  it('a failed money read renders nothing, never a partial total nor a «!» (#258)', async () => {
    readPending.mockResolvedValue([instance('a', '2026-10-06'), instance('b', '2026-10-06')])
    readReimbursements.mockRejectedValue(new Error('timeout'))
    const { container } = renderButton()
    await waitFor(() => expect(readReimbursements).toHaveBeenCalled())
    await tick()
    expect(container.innerHTML).toBe('')
  })

  it('a failed read is read again when the person comes back, and the number returns', async () => {
    readPending.mockResolvedValue([instance('a', '2026-10-06')])
    readReimbursements.mockRejectedValue(new Error('timeout'))
    const { container } = renderButton()
    await waitFor(() => expect(readReimbursements).toHaveBeenCalledTimes(1))
    await tick()
    expect(container.innerHTML).toBe('')

    readReimbursements.mockResolvedValue([{ id: 'r' }])
    await act(async () => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })
    expect(await screen.findByTestId('review-pending-badge')).toHaveProperty('textContent', '2')
    // Only the failed read is redone: the one that worked waits for its invalidations.
    expect(readPending).toHaveBeenCalledTimes(1)
    focusManager.setFocused(undefined)
  })

  it('a failed suggestion read does not show on the button', async () => {
    readPending.mockResolvedValue([instance('a', '2026-10-06')])
    readSuggestion.mockRejectedValue(new Error('boom'))
    renderButton()
    const link = await screen.findByRole('link', { name: /review_inbox\.aria\.instances/ })
    expect(screen.getByTestId('review-pending-badge').textContent).toBe('1')
    expect(link.className).toContain('md:border-warning-border')
  })
})
