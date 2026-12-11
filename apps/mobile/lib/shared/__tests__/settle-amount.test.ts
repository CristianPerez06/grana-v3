import { describe, expect, it } from 'vitest'
import { initialSettleAmount, settleAmountFor } from '../settle-amount'

/**
 * SALDAR ABRE CON LA DEUDA CARGADA, TAMBIÉN EN EL TELÉFONO.
 *
 * Web abría el monto con la deuda y nativo lo abría vacío, y al cambiar de
 * moneda nativo lo vaciaba. Nadie eligió esa diferencia. La trampa del arreglo
 * es que la deuda llega tarde: sembrar antes de que llegue deja un 0 (o nada),
 * y mientras no llegó la pantalla cree que la moneda activa es 'ARS'.
 */

describe('initialSettleAmount', () => {
  it('waits while the debt has not arrived (does not seed a zero)', () => {
    expect(initialSettleAmount({}, null, '')).toBeNull()
  })

  it('owing only pesos: seeds the peso debt', () => {
    expect(initialSettleAmount({ ARS: 15000 }, null, '')).toBe('15000')
  })

  it('owing only dollars: seeds the dollar debt, not an ARS default', () => {
    expect(initialSettleAmount({ USD: 120.5 }, null, '')).toBe('120.5')
  })

  it('owing both: seeds the first currency owed', () => {
    expect(initialSettleAmount({ ARS: 15000, USD: 120 }, null, '')).toBe('15000')
  })

  it('seeds the chosen currency when there is one', () => {
    expect(initialSettleAmount({ ARS: 15000, USD: 120 }, 'USD', '')).toBe('120')
  })

  it('never overwrites what the user already typed', () => {
    expect(initialSettleAmount({ ARS: 15000 }, null, '500')).toBe('500')
  })
})

describe('settleAmountFor (switching currency)', () => {
  it('shows the debt of the currency just picked', () => {
    const owed = { ARS: 15000, USD: 120 }
    expect(settleAmountFor(owed, 'USD')).toBe('120')
    expect(settleAmountFor(owed, 'ARS')).toBe('15000')
  })

  it('is empty for a currency with no debt', () => {
    expect(settleAmountFor({ ARS: 15000 }, 'USD')).toBe('')
  })
})
