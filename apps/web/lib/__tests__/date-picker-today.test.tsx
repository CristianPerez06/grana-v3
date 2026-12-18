// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

/**
 * «HOY» RESPECTS MIN/MAX (#301, finding 4).
 *
 * The grid greyed out the days outside the range, but «Hoy» wrote today's
 * date anyway — e.g. a recurrence end date before its start. The shortcut now
 * follows the same bounds as the grid.
 */

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}))
vi.mock('@/lib/date', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/date')>()
  return { ...actual, todayISO: () => '2026-12-18' }
})

const { DatePicker } = await import('@/components/ui/date-picker')

afterEach(cleanup)

const openWith = (props: { min?: string; max?: string }) => {
  const onChange = vi.fn()
  render(<DatePicker value="" onChange={onChange} label="Fecha" {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Fecha' }))
  return { onChange, today: screen.getByRole('button', { name: 'common.today' }) }
}

describe('DatePicker «Hoy»', () => {
  it('picks today when no bounds are set', () => {
    const { onChange, today } = openWith({})
    expect(today).toHaveProperty('disabled', false)
    fireEvent.click(today)
    expect(onChange).toHaveBeenCalledWith('2026-12-18')
  })

  it('picks today when it sits on the bounds', () => {
    const { onChange, today } = openWith({ min: '2026-12-18', max: '2026-12-18' })
    fireEvent.click(today)
    expect(onChange).toHaveBeenCalledWith('2026-12-18')
  })

  it('is off when today is before min', () => {
    const { onChange, today } = openWith({ min: '2027-01-01' })
    expect(today).toHaveProperty('disabled', true)
    fireEvent.click(today)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('is off when today is after max', () => {
    const { onChange, today } = openWith({ max: '2026-12-01' })
    expect(today).toHaveProperty('disabled', true)
    fireEvent.click(today)
    expect(onChange).not.toHaveBeenCalled()
  })
})
