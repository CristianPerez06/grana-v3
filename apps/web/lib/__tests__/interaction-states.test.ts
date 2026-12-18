import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// ═══════════════════════════════════════════════════════════════════════════
// Two interaction rules of the web app that nothing else would catch (spec
// `ui-foundations`):
//
// 1. Nothing shows the "forbidden" cursor. A disabled control shows the plain
//    arrow, and the global rule in `app/globals.css` already gives it.
// 2. No grey of the palette is a hover, a pressed or a highlighted state. The
//    light greys (`page`, `border-soft`, `border`, `muted`, `surface-sunken`
//    and the aliases that resolve to them) are almost the colour of the page,
//    so the element looks like a hole instead of reacting. It takes the
//    translucent state layer instead: `bg-state-hover`, `bg-state-pressed`,
//    `bg-card-hover` for an opaque white control, `veil-hover` over a fill.
//    A grey written as a literal (`bg-[#FBFCFD]`) is the same mistake.
//
// Both regressed silently before: lint, the type check and the build accept
// any class, and a hover only shows up under a mouse. The scan reads the code
// as text, so a colour hover (`hover:bg-error/8`, WhatsApp's green) passes and
// only the greys fail.
// ═══════════════════════════════════════════════════════════════════════════

const WEB_ROOT = resolve(__dirname, '../..')
const SCAN_DIRS = ['app', 'components', 'lib'].map((dir) => join(WEB_ROOT, dir))
const SKIP_DIRS = new Set(['node_modules', '.next'])
const THIS_FILE = resolve(__filename)

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.(ts|tsx|css)$/.test(entry) && resolve(full) !== THIS_FILE) out.push(full)
  }
  return out
}

const FILES = SCAN_DIRS.flatMap(sourceFiles).map((path) => ({
  name: relative(WEB_ROOT, path),
  lines: readFileSync(path, 'utf8').split('\n'),
}))

/** A light, almost-neutral colour: what reads as "a grey of the page". */
function isLightGrey(hex: string): boolean {
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.slice(0, 6)
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  return Math.max(r, g, b) - Math.min(r, g, b) <= 16 && Math.min(r, g, b) >= 200
}

// The palette greys, by token and by the aliases that resolve to them.
const GREY_TOKENS = 'page|background|border-soft|border|secondary|muted|surface-sunken'
const STATE = '(?:hover|active|data-\\[highlighted\\])'

// A class: `hover:bg-page`, `enabled:hover:bg-border-soft/40`, `active:bg-[var(--page)]`.
const GREY_STATE_CLASS = new RegExp(
  `(?<![\\w-])(?:[\\w\\-\\[\\]=]+:)*${STATE}:bg-(?:(?:${GREY_TOKENS})(?:/\\d+)?(?![\\w-])|\\[var\\(--(?:${GREY_TOKENS}|row-hover)\\)\\])`,
)
// The same with a literal colour: `hover:bg-[#FBFCFD]`. Only a grey fails.
const LITERAL_STATE_CLASS = new RegExp(`${STATE}:bg-\\[#([0-9a-fA-F]{3,8})\\]`, 'g')
// CSS: a `:hover`/`:active` rule whose background is a palette grey.
const CSS_RULE = /([^{}]*)\{([^{}]*)\}/g
const CSS_GREY_BACKGROUND = new RegExp(
  `background(?:-color)?\\s*:\\s*(?:var\\(--(?:${GREY_TOKENS})\\)|#([0-9a-fA-F]{3,8}))`,
)

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length
}

describe('interaction states (spec ui-foundations)', () => {
  it('scans the web app', () => {
    // A path that stopped resolving would turn both checks into a silent pass.
    expect(FILES.length).toBeGreaterThan(100)
    expect(FILES.some((file) => file.name === join('app', 'globals.css'))).toBe(true)
  })

  it('nothing uses the "forbidden" cursor: a disabled control shows the arrow', () => {
    const offenders = FILES.flatMap(({ name, lines }) =>
      lines.flatMap((line, i) => (/not-allowed/.test(line) ? [`${name}:${i + 1}  ${line.trim()}`] : [])),
    )
    expect(offenders).toEqual([])
  })

  it('no grey of the palette is used as a hover, pressed or highlighted state', () => {
    const offenders: string[] = []
    for (const { name, lines } of FILES) {
      lines.forEach((line, i) => {
        const at = `${name}:${i + 1}  ${line.trim()}`
        if (GREY_STATE_CLASS.test(line)) offenders.push(at)
        for (const match of line.matchAll(LITERAL_STATE_CLASS)) {
          if (isLightGrey(match[1]!)) offenders.push(at)
        }
      })
      if (!name.endsWith('.css')) continue
      const text = lines.join('\n')
      for (const rule of text.matchAll(CSS_RULE)) {
        const [, selector, body] = rule
        if (!/:(hover|active)\b/.test(selector!)) continue
        const grey = body!.match(CSS_GREY_BACKGROUND)
        if (grey && (grey[1] === undefined || isLightGrey(grey[1]))) {
          offenders.push(`${name}:${lineOf(text, rule.index! + selector!.length)}  ${selector!.trim()}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })
})
