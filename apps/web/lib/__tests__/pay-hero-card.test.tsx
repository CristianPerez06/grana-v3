// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { LifecyclePeriod } from '@grana/cards'

/**
 * «REGISTRAR PAGO» IS NOT NESTED IN THE CARD'S SELECT BUTTON (#301, finding 7).
 *
 * The whole card was a `<button>` with the payment link inside it: invalid
 * markup, and screen readers could not reach the link. The select action is now
 * a sibling of the content.
 */

vi.mock('next-intl', () => {
  const t = (key: string) => key
  t.rich = (key: string) => key
  return { useTranslations: () => t }
})

const { PayHeroCard } = await import('@/app/(app)/cards/_components/pay-hero-card')

afterEach(cleanup)

const period = {
  id: 'p1',
  end_date: '2026-12-05',
  due_date: '2026-12-20',
  pendingAmountARS: 340000,
  pendingAmountUSD: 0,
} as unknown as LifecyclePeriod

describe('PayHeroCard', () => {
  it('keeps the payment link outside the select button', () => {
    const onSelect = vi.fn()
    render(<PayHeroCard cardId="c1" period={period} daysToDue={2} selected onSelect={onSelect} />)

    const link = screen.getByRole('link', { name: 'detail.pay_cta' })
    expect(link.getAttribute('href')).toBe('/cards/c1/periods/p1/pay?from=card')
    expect(link.closest('button')).toBeNull()

    const select = screen.getByRole('button', { pressed: true })
    expect(select.contains(link)).toBe(false)
    fireEvent.click(select)
    expect(onSelect).toHaveBeenCalledTimes(1)
  })
})
