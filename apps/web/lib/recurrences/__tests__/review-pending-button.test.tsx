// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'

/**
 * Actividad's form of the review alert: a header button that reserves NO space
 * while the read is in flight and renders nothing when there is nothing to
 * review — the inline alert's placeholder used to vanish and make the list
 * jump. A failed read renders nothing too: on Actividad it is the same as
 * having nothing (Inicio and the review screen still report it).
 */

const readPending = vi.fn()

vi.mock('@/lib/recurrences/queries', () => ({
  getPendingRecurrenceInstances: () => readPending(),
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

const renderButton = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReviewPendingButton />
    </QueryClientProvider>,
  )

const instance = (id: string, due_date: string) => ({ id, due_date })

beforeEach(() => {
  readPending.mockReset()
})
afterEach(() => cleanup())

describe('ReviewPendingButton', () => {
  it('renders nothing, and reserves nothing, while the read is in flight', () => {
    readPending.mockReturnValue(new Promise(() => {}))
    const { container } = renderButton()
    expect(container.innerHTML).toBe('')
  })

  it('renders nothing when there is nothing to review', async () => {
    readPending.mockResolvedValue([])
    const { container } = renderButton()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(container.innerHTML).toBe('')
  })

  it('stands out in gold when something has already arrived, and leads to the review screen', async () => {
    readPending.mockResolvedValue([instance('a', '2026-10-06'), instance('b', '2026-10-20')])
    renderButton()
    const link = await screen.findByRole('link', {
      name: 'recurrences.pending.alert({"count":2})',
    })
    expect(link.getAttribute('href')).toBe('/activity/recurring/review?from=transactions')
    expect(link.className).toContain('md:border-warning-border')
    expect(link.textContent).toContain('recurrences.pending.count({"count":2})')
    expect(screen.getByTestId('review-pending-badge').textContent).toBe('2')
  })

  it('is neutral when every occurrence is still ahead', async () => {
    readPending.mockResolvedValue([instance('a', '2026-10-20')])
    renderButton()
    const link = await screen.findByRole('link', {
      name: 'recurrences.pending.alert({"count":1})',
    })
    expect(link.className).toContain('md:text-slate')
    expect(link.className).not.toContain('md:border-warning-border')
  })

  it('renders nothing when the read failed — on Actividad, like having nothing', async () => {
    readPending.mockRejectedValue(new Error('timeout'))
    const { container } = renderButton()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(container.innerHTML).toBe('')
  })
})
