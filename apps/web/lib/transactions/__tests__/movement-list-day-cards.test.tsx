// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { FinancialMovement } from '../movements'

/**
 * Actividad shows each day as its own card (`dayCards`). The grouping runs over
 * every loaded page at once, so a page that continues the last day on screen
 * must join that day's card instead of opening a second one with the same
 * label. Without the option, the list keeps its single surface — the account
 * detail and the card statement already sit inside a card of their own.
 */

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'es',
}))
vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}))
// The row draws itself in its own tests; here only which card holds it matters.
vi.mock('../components/movement-row', () => ({
  MovementRow: ({ movement }: { movement: FinancialMovement }) => (
    <span data-testid="row">{movement.id}</span>
  ),
}))

const { MovementList } = await import('../components/movement-list')
const { MovementListSkeleton } = await import('../components/movement-list-skeleton')

const movement = (id: string, date: string) =>
  ({ id, date, detail_href: null }) as unknown as FinancialMovement

const TODAY = '2026-12-12'

const renderList = (movements: FinancialMovement[], dayCards: boolean) =>
  render(
    <MovementList
      movements={movements}
      perspective={{ kind: 'global' }}
      todayISO={TODAY}
      dayCards={dayCards}
    />,
  )

/** The cards are the `Card` shells: rounded-2xl bordered boxes holding rows. */
const cards = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('section > div.rounded-2xl'))

afterEach(() => cleanup())

describe('MovementList dayCards', () => {
  it('draws one card per day, with the day label above it', () => {
    const { container } = renderList(
      [movement('a', '2026-12-12'), movement('b', '2026-12-11'), movement('c', '2026-12-09')],
      true,
    )
    const shells = cards(container)
    expect(shells).toHaveLength(3)
    expect(shells.map((card) => card.textContent)).toEqual(['a', 'b', 'c'])
    // The label is outside the card, right before it.
    expect(shells[0].previousElementSibling?.textContent).toBe('list.today')
    expect(shells[1].previousElementSibling?.textContent).toBe('list.yesterday')
  })

  it('adds a next page that continues the last day to that day’s card', () => {
    const firstPage = [movement('a', '2026-12-03'), movement('b', '2026-12-02')]
    const { container, rerender } = renderList(firstPage, true)
    expect(cards(container)).toHaveLength(2)

    const nextPage = [movement('c', '2026-12-02'), movement('d', '2026-12-01')]
    rerender(
      <MovementList
        movements={[...firstPage, ...nextPage]}
        perspective={{ kind: 'global' }}
        todayISO={TODAY}
        dayCards
      />,
    )
    const shells = cards(container)
    expect(shells).toHaveLength(3)
    expect(shells[1].textContent).toBe('bc')
  })

  it('keeps a single surface without the option', () => {
    const { container } = renderList(
      [movement('a', '2026-12-12'), movement('b', '2026-12-11')],
      false,
    )
    expect(cards(container)).toHaveLength(0)
    expect(screen.getAllByTestId('row')).toHaveLength(2)
  })

  it('loads with the same shape: a date placeholder above each card', () => {
    const { container } = render(<MovementListSkeleton dayCards />)
    const shells = cards(container)
    expect(shells.length).toBeGreaterThan(0)
    for (const card of shells) {
      expect(card.previousElementSibling?.querySelector('.animate-pulse')).not.toBeNull()
    }
  })
})
