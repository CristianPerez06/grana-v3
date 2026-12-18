import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * A DISABLED CONTROL DOES NOT ANSWER THE MOUSE (#301, finding 18).
 *
 * A class list that dims a control when disabled (`disabled:…`) and changes it
 * on hover (`hover:…`) kept changing colour while disabled — «Sí, revertir»
 * underlined mid-save, the suggested purposes greyed under the mouse. The hover
 * goes behind `enabled:` (or the list says what disabled does on hover).
 * Checked per line, which is how every class list in the app is written.
 */

const web = path.resolve(__dirname, '../..')
const files = execFileSync('git', ['ls-files', 'app', 'lib', 'components'], { cwd: web, encoding: 'utf8' })
  .split('\n')
  .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__') && !f.includes('.stories.'))

const offenders = () => {
  const found: string[] = []
  for (const file of files) {
    readFileSync(path.join(web, file), 'utf8')
      .split('\n')
      .forEach((line, i) => {
        const tokens = line.split(/[\s"'`{}]+/)
        const dims = tokens.some((t) => t.startsWith('disabled:'))
        const hovers = tokens.some((t) => t.startsWith('hover:'))
        const guarded = tokens.some((t) => /^(enabled|disabled):hover:/.test(t))
        if (dims && hovers && !guarded) found.push(`${file}:${i + 1}`)
      })
  }
  return found
}

describe('disabled controls and hover', () => {
  it('no class list changes a disabled control on hover', () => {
    expect(offenders()).toEqual([])
  })

  it('the calendar does not light up a day outside min/max', () => {
    const css = readFileSync(path.join(web, 'app/globals.css'), 'utf8')
    expect(css).toContain('.rdp-day_button:hover:not(:disabled)')
  })
})
