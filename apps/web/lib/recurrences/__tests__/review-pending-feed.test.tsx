// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { act } from 'react'

/**
 * The «Por revisar» screen: three sections in a fixed order, a section with
 * nothing to show not rendered at all, and A FAILED READ IS NOT AN EMPTY LIST —
 * per section, with its own retry. «Todo al día» only when both money reads
 * arrived empty; the suggestion, a hint, just leaves when its read fails.
 */

const readPending = vi.fn()
const readReimbursements = vi.fn()
const readSuggestion = vi.fn()
const readAccounts = vi.fn()

vi.mock('@/lib/recurrences/queries', () => ({
  getPendingRecurrenceInstances: () => readPending(),
  getTopRecurrenceSuggestion: () => readSuggestion(),
}))
vi.mock('@/lib/transactions/queries', () => ({
  getPendingReimbursements: () => readReimbursements(),
}))
vi.mock('@/lib/accounts/queries', () => ({
  getAccounts: () => readAccounts(),
}))
vi.mock('@/lib/backend/client', () => ({ createClient: () => ({}) }))
vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key
    return values == null ? full : `${full}(${JSON.stringify(values)})`
  },
}))
vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>{children}</a>
  ),
}))
vi.mock('@/lib/date', async () => {
  const actual = await vi.importActual<typeof import('@/lib/date')>('@/lib/date')
  return { ...actual, getTodayAR: () => new Date(2026, 9, 7) }
})
// Each section's rows are rendered by their own tests; here the screen's
// composition is what is under test, so stand-ins keep the DOM readable.
vi.mock('@/lib/recurrences/components/review-pending-list', () => ({
  PendingRecurrencesList: ({ pending }: { pending: { id: string }[] }) => (
    <ul data-testid="instances-rows">
      {pending.map((instance) => (
        <li key={instance.id}>{instance.id}</li>
      ))}
    </ul>
  ),
}))
vi.mock('@/lib/transactions/components/pending-reimbursements-list', () => ({
  PendingReimbursementsList: ({
    pending,
    onResolved,
  }: {
    pending: { id: string }[]
    onResolved: (message: string) => void
  }) => (
    <ul data-testid="reimbursements-rows">
      {pending.map((r) => (
        <li key={r.id}>
          <button type="button" onClick={() => onResolved('confirmed!')}>
            {r.id}
          </button>
        </li>
      ))}
    </ul>
  ),
}))
vi.mock('@/lib/recurrences/components/recurrence-suggestion-card', () => ({
  RecurrenceSuggestionCard: () => <div data-testid="suggestion-card" />,
}))

const { ReviewPendingScreen } = await import(
  '@/lib/recurrences/components/review-pending-screen'
)

const renderScreen = (from?: string, defaultRetry: number | boolean = false) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: defaultRetry } } })}
    >
      <ReviewPendingScreen from={from} />
    </QueryClientProvider>,
  )

const sectionTitles = () =>
  screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  readPending.mockReset().mockResolvedValue([])
  readReimbursements.mockReset().mockResolvedValue([])
  readSuggestion.mockReset().mockResolvedValue(null)
  readAccounts.mockReset().mockResolvedValue({ cash: [], bank: [], credit: [] })
})
afterEach(cleanup)

describe('«Por revisar» screen', () => {
  it('shows the three sections in order', async () => {
    readPending.mockResolvedValue([{ id: 'i1', due_date: '2026-10-01' }])
    readReimbursements.mockResolvedValue([{ id: 'r1' }])
    readSuggestion.mockResolvedValue({ fingerprint: 'x' })
    renderScreen('dashboard')

    await screen.findByTestId('suggestion-card')
    expect(sectionTitles()).toEqual([
      'recurrences.review_inbox.sections.instances',
      'recurrences.review_inbox.sections.reimbursements',
      'recurrences.review_inbox.sections.suggestions',
    ])
    expect(screen.getByTestId('instances-rows').textContent).toBe('i1')
  })

  it('an empty section is not rendered, not even its title', async () => {
    readReimbursements.mockResolvedValue([{ id: 'r1' }])
    readSuggestion.mockResolvedValue({ fingerprint: 'x' })
    renderScreen()

    await screen.findByTestId('suggestion-card')
    expect(sectionTitles()).toEqual([
      'recurrences.review_inbox.sections.reimbursements',
      'recurrences.review_inbox.sections.suggestions',
    ])
    expect(screen.queryByText('recurrences.review_inbox.all_clear_title')).toBeNull()
  })

  it('a failed section says so in its place with a retry, and the others still show', async () => {
    readPending.mockResolvedValue([{ id: 'i1', due_date: '2026-10-01' }, { id: 'i2', due_date: '2026-10-02' }])
    readReimbursements.mockRejectedValue(new Error('network'))
    renderScreen()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('recurrences.review_inbox.reimbursements_failed_title')
    expect(screen.getByTestId('instances-rows').textContent).toBe('i1i2')
    expect(screen.queryByText('recurrences.review_inbox.all_clear_title')).toBeNull()

    readReimbursements.mockResolvedValue([{ id: 'r1' }])
    await act(async () => {
      screen.getByRole('button', { name: 'recurrences.materialization.retry' }).click()
    })
    await waitFor(() => expect(screen.getByTestId('reimbursements-rows')).toBeTruthy())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a failed vencimientos read is not «todo al día»', async () => {
    readPending.mockRejectedValue(new Error('network'))
    renderScreen()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('recurrences.materialization.read_failed_title')
    expect(screen.queryByText('recurrences.review_inbox.all_clear_title')).toBeNull()
  })

  it('a failed suggestion read leaves its section out, quietly', async () => {
    readPending.mockResolvedValue([{ id: 'i1', due_date: '2026-10-01' }])
    readSuggestion.mockRejectedValue(new Error('boom'))
    renderScreen()

    await screen.findByTestId('instances-rows')
    await waitFor(() => expect(readSuggestion).toHaveBeenCalled())
    expect(screen.queryByTestId('suggestion-card')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('with nothing pending it is «todo al día», offers the way back, and keeps the suggestion', async () => {
    readSuggestion.mockResolvedValue({ fingerprint: 'x' })
    renderScreen('hub')

    await screen.findByText('recurrences.review_inbox.all_clear_title')
    const backs = screen.getAllByText('recurrences.review_inbox.back').map((el) => el.closest('a'))
    expect(backs.every((a) => a?.getAttribute('href') === '/activity/recurring')).toBe(true)
    expect(await screen.findByTestId('suggestion-card')).toBeTruthy()
  })

  it('without a known origin, back goes to Actividad', () => {
    readPending.mockReturnValue(new Promise(() => {}))
    const { container } = renderScreen()
    // The header's way back is there from first paint, before any read lands.
    expect(container.querySelector('a[href="/activity"]')).toBeTruthy()
  })

  it('a resolved row leaves one notice for the screen', async () => {
    readReimbursements.mockResolvedValue([{ id: 'r1' }, { id: 'r2' }])
    renderScreen()

    const row = await screen.findByText('r1')
    await act(async () => row.click())
    expect(screen.getAllByText('confirmed!')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'recurrences.review_inbox.close_notice' })).toBeTruthy()
  })

  it('does not retry a money read behind the person', async () => {
    // The vencimientos read carries its own 15s deadline. A client-level retry on
    // top of it is seconds of a screen that looks like having nothing to review.
    readPending.mockRejectedValue(new Error('read_timeout'))
    renderScreen(undefined, 1)

    await screen.findByRole('alert')
    expect(readPending).toHaveBeenCalledTimes(1)
  })
})
