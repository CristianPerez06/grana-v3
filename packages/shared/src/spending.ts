import { Money } from '@grana/validation'
import type { BalanceCurrency } from '@grana/money-logic'
import type { SharedExpenseItem } from './types'

/**
 * Lo que puso un miembro en el mes, NETO de lo que le devolvieron, para una
 * moneda. Es la unidad del bloque "Gastos del hogar" de la home de Compartido.
 */
export type MemberContribution = {
  memberId: string
  memberName: string
  /** Gasto del hogar que este miembro pagó (bruto). */
  paid: number
  /** Reintegros que este miembro recibió, sobre gastos compartidos. */
  reimbursed: number
  /** `paid − reimbursed`. Puede ser NEGATIVO si le devolvieron más de lo que puso. */
  net: number
  /**
   * Porción del neto del hogar, 0–100. Se calcula sobre los netos CLAMPEADOS a
   * cero: un neto negativo no tiene tramo de barra que dibujar, y repartir un
   * porcentaje negativo sobre un total positivo daría tramos que no cierran.
   * El signo real vive en `net`, que es lo que se muestra como texto.
   */
  percent: number
}

export type HouseholdSpendingSplit = {
  /** Gasto bruto del hogar en la moneda (ambas partes). */
  gross: number
  /** Reintegros recibidos por el hogar en la moneda. */
  reimbursements: number
  /** `gross − reimbursements`. Es el monto protagonista del bloque 1. */
  net: number
  /** Un item por miembro del hogar, en el orden en que se pasaron los miembros. */
  byMember: MemberContribution[]
}

/**
 * Reparto por persona del gasto compartido de un mes, para una moneda.
 *
 * Responde "quién puso la plata", no "a quién le tocaba": los gastos se
 * atribuyen a quien los pagó (`payerId`) y los reintegros a quien los recibió
 * (en las filas de reintegro `payerId` ES el receptor — la misma lectura que
 * hace la cuenta corriente).
 *
 * El reparto es NETO a propósito. El monto protagonista del bloque es el neto
 * del hogar; si los tramos fueran brutos, las dos barras sumarían un número
 * distinto al que encabeza la card, a cinco centímetros de distancia.
 *
 * Invariante: `sum(byMember[].net) === net`. Pure; acumula con `Money` para que
 * los centavos del reparto cierren exactamente con el total.
 */
export function householdSpendingSplit(
  items: SharedExpenseItem[],
  currency: BalanceCurrency,
  members: { userId: string; fullName: string }[],
): HouseholdSpendingSplit {
  const paid = new Map(members.map((m) => [m.userId, Money.from(0)]))
  const reimbursed = new Map(members.map((m) => [m.userId, Money.from(0)]))
  let gross = Money.from(0)
  let reimb = Money.from(0)

  for (const e of items) {
    if (e.currencyCode !== currency) continue
    const amount = Money.from(e.amount)
    if (e.kind === 'expense') {
      gross = Money.add(gross, amount)
      const cur = paid.get(e.payerId)
      // Un movimiento de alguien que ya no está en el hogar cuenta en el total
      // pero no tiene tramo. Perderlo del total sería peor: el número dejaría de
      // reconciliar con Movimientos.
      if (cur) paid.set(e.payerId, Money.add(cur, amount))
    } else {
      reimb = Money.add(reimb, amount)
      const cur = reimbursed.get(e.payerId)
      if (cur) reimbursed.set(e.payerId, Money.add(cur, amount))
    }
  }

  const nets = members.map((m) => {
    const p = paid.get(m.userId) ?? Money.from(0)
    const r = reimbursed.get(m.userId) ?? Money.from(0)
    return { member: m, paid: p, reimbursed: r, net: Money.subtract(p, r) }
  })

  // Base del porcentaje: la suma de los netos POSITIVOS. Usar el neto del hogar
  // daría más de 100% cuando alguien queda en negativo.
  const positiveBase = nets.reduce(
    (acc, n) => (Money.toNumber(n.net) > 0 ? Money.add(acc, n.net) : acc),
    Money.from(0),
  )
  const base = Money.toNumber(positiveBase)

  return {
    gross: Money.toNumber(gross),
    reimbursements: Money.toNumber(reimb),
    net: Money.toNumber(Money.subtract(gross, reimb)),
    byMember: nets.map((n) => {
      const net = Money.toNumber(n.net)
      return {
        memberId: n.member.userId,
        memberName: n.member.fullName,
        paid: Money.toNumber(n.paid),
        reimbursed: Money.toNumber(n.reimbursed),
        net,
        percent: base > 0 && net > 0 ? (net / base) * 100 : 0,
      }
    }),
  }
}

/** Las monedas en las que el hogar efectivamente tuvo actividad en el mes.
 *  La home no ofrece toggle de moneda: muestra lo que hay. */
export function activeCurrencies(
  items: SharedExpenseItem[],
  currencies: BalanceCurrency[],
): BalanceCurrency[] {
  return currencies.filter((c) => items.some((e) => e.currencyCode === c && e.amount !== 0))
}

// ─── Comparación con el mes anterior ─────────────────────────────────────────

/**
 * El veredicto de la comparación mensual, SIN texto. La lógica vive acá —una
 * sola definición para web y nativo— y cada superficie elige cómo decirlo: este
 * paquete es agnóstico de plataforma y no tiene i18n.
 *
 * `no_prior` no es "0%": es "no se puede calcular". Un porcentaje sobre una base
 * cero no existe, y mostrar "0%" ahí diría que el hogar gastó lo mismo que un mes
 * en el que no gastó nada.
 */
export type SpendingTrend =
  | { kind: 'no_prior' }
  | { kind: 'same' }
  | { kind: 'more'; percent: number }
  | { kind: 'less'; percent: number }

/**
 * Cuánto más o menos gastó el hogar que el mes anterior, sobre los NETOS.
 *
 * Se redondea a entero antes de decidir la dirección, no después: con un cambio
 * de medio punto, decidir primero daría "más" y mostraría "0% más", que se lee
 * como un error de la app. Redondeando primero, medio punto es `same`.
 */
export function householdSpendingTrend(net: number, priorNet: number): SpendingTrend {
  if (priorNet <= 0) return { kind: 'no_prior' }
  const percent = Math.round(((net - priorNet) / priorNet) * 100)
  if (percent === 0) return { kind: 'same' }
  return percent > 0 ? { kind: 'more', percent } : { kind: 'less', percent: Math.abs(percent) }
}
