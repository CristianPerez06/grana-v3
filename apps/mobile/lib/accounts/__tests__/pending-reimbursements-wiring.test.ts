import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * LOS REINTEGROS DEL DETALLE DE CUENTA SE CONFIRMAN AHÍ MISMO, COMO EN LA WEB.
 *
 * El bloque nativo fue de solo lectura durante meses: quien miraba la cuenta
 * tenía que irse a «Por revisar» para confirmar. Las pantallas de React Native
 * no se montan en Node, así que se mira el código: el detalle usa el bloque
 * accionable, el bloque usa las mismas filas que «Por revisar» (que invalidan
 * saldo y botón), arranca plegado con más de un pendiente, y el detalle lo saca
 * entero cuando la cuenta se queda sin pendientes —igual que el contenedor web—.
 */

const ROOT = path.resolve(__dirname, '../../..')
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8')

describe('reintegros pendientes en el detalle de cuenta nativo', () => {
  const screen = read('app/(app)/(tabs)/accounts/[id]/index.tsx')
  const block = read('components/accounts/PendingReimbursementsBlock.tsx')
  const list = read('components/transactions/PendingReimbursementsList.tsx')

  it('el detalle usa el bloque accionable, no una tarjeta de solo lectura', () => {
    expect(screen).toMatch(/<PendingReimbursementsBlock/)
    expect(screen).not.toMatch(/PendingReimbursementsCard/)
  })

  it('el bloque usa las filas de «Por revisar», que invalidan saldo y botón', () => {
    expect(block).toMatch(/<PendingReimbursementsList/)
    expect(list).toMatch(/invalidateAfterReimbursementMutation\(queryClient\)/)
  })

  it('arranca desplegado con uno y plegado con varios', () => {
    expect(block).toMatch(/useState\(items\.length <= 1\)/)
  })

  it('el detalle lo saca entero cuando no quedan pendientes', () => {
    expect(screen).toMatch(/reimbursements\.length > 0 && \(\s*<PendingReimbursementsBlock/)
  })
})
