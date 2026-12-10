import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * WHILE A RECEIPT IS BEING READ, THE TYPE CAN'T CHANGE (issue #223).
 *
 * The read lands in whatever tab is open when it ends, so leaving Gasto
 * mid-read loaded the ticket into an Ingreso. Neither screen can be rendered
 * here (one is React Native, the other lives in the web app), so this pins the
 * wiring by reading the source: every control that changes the type must be
 * disabled while `scanning`.
 */
const REPO = path.resolve(__dirname, '../../../../..')
const read = (rel: string): string => readFileSync(path.join(REPO, rel), 'utf8')

describe('type selector locks while scanning', () => {
  it('native: the primary tabs and «Otros» are disabled while scanning', () => {
    const src = read('apps/mobile/components/transactions/MovementForm.tsx')
    expect(src).toMatch(/onPress=\{\(\) => form\.setTab\(tab\)\}\s*disabled=\{scanning && !active\}/)
    expect(src).toMatch(/onPress=\{\(\) => setOtrosOpen\(true\)\}\s*disabled=\{scanning\}/)
  })

  it('web: the phone strip, «Otros» and the desktop Segmented are disabled while scanning', () => {
    const src = read('apps/web/lib/transactions/components/movement-form.tsx')
    expect(src).toMatch(/onClick=\{\(\) => setTab\(k\)\}\s*disabled=\{scanning && !active\}/)
    expect(src).toMatch(/type="button"\s*disabled=\{scanning\}/)
    expect(src).toMatch(/disabled: scanning && k !== tab/)
  })
})
