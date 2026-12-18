import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * A HOVER BACKGROUND NEVER SITS UNDER AN INLINE FILL (#301, finding 19).
 *
 * The installments − and + carried `hover:bg-state-hover` and an inline
 * `backgroundColor`: the inline style wins, so the hover never showed. A control
 * with an inline fill takes the veil (`hover:veil-hover`), which paints OVER it.
 * Checked per element: from its opening tag down to the inline style.
 */

const web = path.resolve(__dirname, '../..')
const files = execFileSync('git', ['ls-files', 'app', 'lib', 'components'], { cwd: web, encoding: 'utf8' })
  .split('\n')
  .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__'))

describe('hover over an inline fill', () => {
  it('no element pairs an inline backgroundColor with a hover background class', () => {
    const found: string[] = []
    for (const file of files) {
      const lines = readFileSync(path.join(web, file), 'utf8').split('\n')
      lines.forEach((line, i) => {
        if (!/style=\{\{[^}]*backgroundColor/.test(line)) return
        let start = i
        while (start > 0 && !/^\s*<\w/.test(lines[start])) start--
        const element = lines.slice(start, i + 1).join('\n')
        if (/(?<![\w-])hover:bg-/.test(element)) found.push(`${file}:${i + 1}`)
      })
    }
    expect(found).toEqual([])
  })

  it('the installments stepper uses the veil', () => {
    const source = readFileSync(path.join(web, 'lib/transactions/components/movement-form.tsx'), 'utf8')
    expect(source.match(/enabled:hover:veil-hover enabled:active:veil-pressed/g)).toHaveLength(2)
  })
})
