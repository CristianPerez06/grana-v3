// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { toInitialBalanceMovement } from '@grana/transactions'

/**
 * ONLY A ROW THAT OPENS SOMETHING ANSWERS THE MOUSE (#301, finding 20).
 *
 * «Saldo inicial», in an account's detail, has nothing to open
 * (`detail_href: null`), yet it greyed under the mouse like every other row.
 */

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'es',
}))

const { MovementRow } = await import('../transactions/components/movement-row')

const initial = toInitialBalanceMovement({
  accountId: 'acc',
  accountName: 'Billetera',
  currencyCode: 'ARS',
  initialBalance: 1000,
  date: '2026-12-01',
  createdAt: '2026-12-01T12:00:00Z',
  label: 'Saldo inicial',
})

const rowClass = (movement: typeof initial) =>
  render(<MovementRow movement={movement} perspective={{ kind: 'account', accountId: 'acc' }} />)
    .container.firstElementChild?.className ?? ''

afterEach(() => cleanup())

describe('MovementRow hover', () => {
  it('«Saldo inicial» does not grey under the mouse', () => {
    expect(rowClass(initial)).not.toContain('hover:')
  })

  it('a row with a detail does', () => {
    expect(rowClass({ ...initial, id: 'tx-1', detail_href: '/activity/tx-1' })).toContain(
      'hover:bg-state-hover',
    )
  })
})
