import { describe, expect, it } from 'vitest'
import {
  activeCurrencies,
  householdSpendingSplit,
  householdSpendingTrend,
} from '../src/spending'
import type { SharedExpenseItem } from '../src/types'

// ═══════════════════════════════════════════════════════════════════════════
// "Quién puso la plata" y la comparación con el mes anterior.
//
// El invariante que estos tests cuidan es uno solo y es el de toda la pantalla:
// los tramos SUMAN el titular de la card. Si dejan de sumarlo, la card muestra
// un total y, cinco centímetros abajo, un reparto que da otro número — y nadie
// vuelve a creerle a ninguno de los dos.
// ═══════════════════════════════════════════════════════════════════════════

const A = 'user-a'
const B = 'user-b'
const MEMBERS = [
  { userId: A, fullName: 'Ana Pérez' },
  { userId: B, fullName: 'Beto Gómez' },
]

/** Un item del mes; solo los campos que el reparto mira. */
const item = (
  over: Partial<SharedExpenseItem> & Pick<SharedExpenseItem, 'amount' | 'payerId'>,
): SharedExpenseItem => ({
  id: Math.random().toString(36).slice(2),
  kind: 'expense',
  reimbursementState: null,
  description: null,
  categoryId: null,
  categoryName: null,
  categoryCanonicalName: null,
  categoryIsSystem: false,
  categoryColor: null,
  categoryIcon: null,
  subcategoryName: null,
  subcategoryCanonicalName: null,
  subcategoryIsSystem: false,
  date: '2026-10-10',
  dueDate: null,
  currencyCode: 'ARS',
  payerName: '',
  ownShare: 0,
  isInstallment: false,
  ...over,
})

describe('householdSpendingSplit — los tramos suman el titular', () => {
  it('reparte por quien pagó, no por a quién le tocaba', () => {
    const split = householdSpendingSplit(
      [
        item({ amount: 70_000, payerId: A, ownShare: 35_000 }),
        item({ amount: 30_000, payerId: B, ownShare: 15_000 }),
      ],
      'ARS',
      MEMBERS,
    )

    expect(split.net).toBe(100_000)
    expect(split.byMember.map((m) => m.net)).toEqual([70_000, 30_000])
    expect(split.byMember.map((m) => Math.round(m.percent))).toEqual([70, 30])
    // El invariante.
    expect(split.byMember.reduce((a, m) => a + m.net, 0)).toBe(split.net)
  })

  it('es neto de los reintegros que cada uno recibió', () => {
    const split = householdSpendingSplit(
      [
        item({ amount: 70_000, payerId: A }),
        item({ amount: 30_000, payerId: B }),
        item({ amount: 20_000, payerId: A, kind: 'reimbursement', reimbursementState: 'received' }),
      ],
      'ARS',
      MEMBERS,
    )

    expect(split.gross).toBe(100_000)
    expect(split.reimbursements).toBe(20_000)
    expect(split.net).toBe(80_000)
    expect(split.byMember.map((m) => m.net)).toEqual([50_000, 30_000])
    expect(split.byMember.reduce((a, m) => a + m.net, 0)).toBe(split.net)
  })

  it('un neto negativo no tiene tramo y los porcentajes no pasan de 100', () => {
    // A puso 10.000 y le reintegraron 30.000: su neto queda en −20.000.
    const split = householdSpendingSplit(
      [
        item({ amount: 10_000, payerId: A }),
        item({ amount: 50_000, payerId: B }),
        item({ amount: 30_000, payerId: A, kind: 'reimbursement', reimbursementState: 'received' }),
      ],
      'ARS',
      MEMBERS,
    )

    expect(split.net).toBe(30_000)
    expect(split.byMember[0].net).toBe(-20_000)
    expect(split.byMember[0].percent).toBe(0) // sin tramo
    expect(split.byMember[1].percent).toBe(100)
    expect(split.byMember.reduce((a, m) => a + m.percent, 0)).toBeLessThanOrEqual(100)
    // La suma sigue cerrando pese al negativo.
    expect(split.byMember.reduce((a, m) => a + m.net, 0)).toBe(split.net)
  })

  it('un pagador que ya no está en el hogar cuenta en el total pero no tiene tramo', () => {
    const split = householdSpendingSplit(
      [
        item({ amount: 40_000, payerId: A }),
        item({ amount: 60_000, payerId: 'user-que-se-fue' }),
      ],
      'ARS',
      MEMBERS,
    )

    // Perderlo del total sería peor que no tener su tramo: el número dejaría de
    // reconciliar con Movimientos.
    expect(split.net).toBe(100_000)
    expect(split.byMember.map((m) => m.net)).toEqual([40_000, 0])
  })

  it('ignora la otra moneda por completo', () => {
    const split = householdSpendingSplit(
      [
        item({ amount: 1_000, payerId: A }),
        item({ amount: 500, payerId: B, currencyCode: 'USD' }),
      ],
      'ARS',
      MEMBERS,
    )

    expect(split.net).toBe(1_000)
    expect(split.byMember.map((m) => m.net)).toEqual([1_000, 0])
  })

  it('un mes sin actividad no divide por cero', () => {
    const split = householdSpendingSplit([], 'ARS', MEMBERS)
    expect(split.net).toBe(0)
    expect(split.byMember.every((m) => m.percent === 0)).toBe(true)
  })

  it('reparte los centavos sin perderlos', () => {
    const split = householdSpendingSplit(
      [item({ amount: 33.33, payerId: A }), item({ amount: 33.34, payerId: B })],
      'ARS',
      MEMBERS,
    )
    expect(split.net).toBe(66.67)
    expect(split.byMember.reduce((a, m) => a + m.net, 0)).toBe(66.67)
  })
})

describe('activeCurrencies', () => {
  it('devuelve solo las monedas en las que el hogar movió plata', () => {
    const items = [item({ amount: 100, payerId: A })]
    expect(activeCurrencies(items, ['ARS', 'USD'])).toEqual(['ARS'])
  })

  it('un mes vacío no tiene monedas activas', () => {
    expect(activeCurrencies([], ['ARS', 'USD'])).toEqual([])
  })
})

describe('householdSpendingTrend', () => {
  it('más que el mes anterior', () => {
    expect(householdSpendingTrend(180_000, 150_000)).toEqual({ kind: 'more', percent: 20 })
  })

  it('menos que el mes anterior', () => {
    expect(householdSpendingTrend(120_000, 150_000)).toEqual({ kind: 'less', percent: 20 })
  })

  it('lo mismo', () => {
    expect(householdSpendingTrend(150_000, 150_000)).toEqual({ kind: 'same' })
  })

  it('medio punto redondea a "igual", no a "0% más"', () => {
    // +0,4%: redondeando primero es `same`; decidiendo primero diría "0% más",
    // que se lee como un error de la app.
    expect(householdSpendingTrend(150_600, 150_000)).toEqual({ kind: 'same' })
  })

  it('sin mes anterior con gasto, no hay porcentaje posible', () => {
    expect(householdSpendingTrend(180_000, 0)).toEqual({ kind: 'no_prior' })
    expect(householdSpendingTrend(0, 0)).toEqual({ kind: 'no_prior' })
  })

  it('un mes anterior en negativo tampoco es base de porcentaje', () => {
    expect(householdSpendingTrend(10_000, -5_000)).toEqual({ kind: 'no_prior' })
  })
})
