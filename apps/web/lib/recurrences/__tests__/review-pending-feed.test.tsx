// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { act } from 'react'

/**
 * A FAILED READ IS NOT AN EMPTY LIST.
 *
 * The container used to fold the error into "render nothing", which tells the
 * user they have nothing to review when the truth is that nobody knows — the
 * same defect as a swallowed materialization error, one layer up. It is
 * invisible to a helper unit test, because both states render the same amount of
 * markup unless you look at what it says.
 *
 * Two surfaces read the feed now: the one-line alert on the dashboard,
 * Movimientos and the hub, and the review screen it leads to. Both must keep a
 * failure apart from an empty list.
 */

const readPending = vi.fn()
const readAccounts = vi.fn()

vi.mock('@/lib/recurrences/queries', () => ({
  getPendingRecurrenceInstances: () => readPending(),
}))
vi.mock('@/lib/accounts/queries', () => ({
  getAccounts: () => readAccounts(),
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))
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
// The list itself is rendered by its own tests; here the screen's three answers
// are what is under test, so a stand-in keeps the DOM readable.
vi.mock('@/lib/recurrences/components/review-pending-list', () => ({
  PendingRecurrencesList: ({ pending }: { pending: { id: string }[] }) => (
    <ul data-testid="pending-block">
      {pending.map((instance) => (
        <li key={instance.id}>{instance.id}</li>
      ))}
    </ul>
  ),
}))

const { ReviewPendingScreen } = await import(
  '@/lib/recurrences/components/review-pending-screen'
)
const { ReviewPendingAlert } = await import(
  '@/lib/recurrences/components/review-pending-alert'
)

const renderWith = (node: React.ReactNode, defaultRetry: number | boolean = false) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: defaultRetry } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      {node}
    </QueryClientProvider>,
  )
}

const renderContainer = (defaultRetry: number | boolean = false) =>
  renderWith(<ReviewPendingScreen from="transactions" />, defaultRetry)


beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  readPending.mockReset()
  readAccounts.mockReset()
  readAccounts.mockResolvedValue({ cash: [], bank: [], credit: [] })
})
afterEach(cleanup)

describe('review screen feed', () => {
  it('a failed read shows an error with a retry', async () => {
    readPending.mockRejectedValue(new Error('network'))
    renderContainer()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('recurrences.materialization.read_failed_title')
    expect(screen.queryByTestId('pending-block')).toBeNull()

    readPending.mockResolvedValue([{ id: 'i1' }])
    await act(async () => {
      screen.getByRole('button', { name: 'recurrences.materialization.retry' }).click()
    })
    await waitFor(() => expect(screen.getByTestId('pending-block')).toBeTruthy())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('an empty list goes to the list, which says all clear — and nothing about a failure', async () => {
    readPending.mockResolvedValue([])
    renderContainer()
    const block = await screen.findByTestId('pending-block')
    expect(block.textContent).toBe('')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('back returns to the surface the user came from', async () => {
    readPending.mockResolvedValue([])
    renderContainer()
    const back = screen.getByText(/recurrences\.pending\.back/).closest('a')
    expect(back?.getAttribute('href')).toBe('/transactions')
  })

  it('rows that were read are handed to the block', async () => {
    readPending.mockResolvedValue([{ id: 'i1' }, { id: 'i2' }])
    renderContainer()
    const block = await screen.findByTestId('pending-block')
    expect(block.textContent).toBe('i1i2')
  })

  it('does not retry the read behind the user', async () => {
    // The read carries its own 15s deadline. A client-level retry on top of it
    // is thirty seconds of a page that looks exactly like having nothing to
    // review — the state this whole surface exists to keep off the screen. So
    // the container opts out of the default, and this renders with a client that
    // DOES retry: without the opt-out the read runs twice and the error takes
    // twice as long to appear.
    readPending.mockRejectedValue(new Error('read_timeout'))
    renderContainer(1)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('recurrences.materialization.read_failed_title')
    expect(readPending).toHaveBeenCalledTimes(1)
  })
})

describe('review alert', () => {
  const owed = (id: string, due_date: string) => ({ id, due_date })
  const renderAlert = () => renderWith(<ReviewPendingAlert origin="dashboard" />)

  it('says how many there are and leads to the screen, remembering where it was', async () => {
    readPending.mockResolvedValue([owed('i1', '2026-09-25'), owed('i2', '2026-11-23')])
    renderAlert()

    const link = (await screen.findByText('recurrences.pending.alert({"count":2})')).closest('a')
    expect(link?.getAttribute('href')).toBe('/transactions/recurring/review?from=dashboard')
    expect(screen.queryByTestId('pending-block')).toBeNull()
  })

  it('is gold when something has already arrived', async () => {
    readPending.mockResolvedValue([owed('i1', '2026-09-25'), owed('i2', '2026-11-23')])
    renderAlert()

    const link = (await screen.findByText(/recurrences\.pending\.alert/)).closest('a')
    expect(link?.className).toContain('border-warning-border')
  })

  it('is neutral when everything is still in the future', async () => {
    readPending.mockResolvedValue([owed('i2', '2026-11-23')])
    renderAlert()

    const link = (await screen.findByText(/recurrences\.pending\.alert/)).closest('a')
    expect(link?.className).not.toContain('border-warning-border')
  })

  it('renders nothing when there is nothing to review', async () => {
    readPending.mockResolvedValue([])
    const { container } = renderAlert()
    await waitFor(() => expect(readPending).toHaveBeenCalled())
    await waitFor(() => expect(container.querySelector('a')).toBeNull())
    await waitFor(() => expect(container.textContent).toBe(''))
  })

  it('a failed read is not nothing: it says so', async () => {
    readPending.mockRejectedValue(new Error('network'))
    renderAlert()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('recurrences.materialization.read_failed_title')
  })
})
