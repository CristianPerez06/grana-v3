import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// ═══════════════════════════════════════════════════════════════════════════
// A card composes `Card`, and a filled action composes `Button` (spec
// `ui-foundations`; AGENTS.md, «Actions use the Button primitive»). A surface
// typed by hand misses what the primitive carries: the card's shadow, the
// button's shadow, its hover and pressed states. Nothing else notices, because
// lint, the type check and the build accept any class. It happened twice: the
// survey behind this rule found 33 cards typed by hand, and 15 more were hiding
// behind `rounded-[18px]`, the card's own corner spelled another way.
//
// Two shapes count, read from the JSX itself:
//
// 1. A card: a white surface (`bg-card`) with a border and a card corner
//    (`rounded-2xl` or larger, or an arbitrary 18px or more) that is not a
//    `Card`.
// 2. A filled action: a `<button>`, `<a>` or `<Link>` whose fill is always on
//    (not a selected state) and is an action colour, that is not a `Button`.
//
// Exempt by rule: a dashed box, which is a placeholder and stays flat; the
// primitives' own files under `components/ui/`; and a dialog's content, which
// floats with its own shadow. Anything else drawn by hand on purpose is listed
// in KNOWN, with the reason. The list must match the code exactly: an entry
// that stops matching fails as well, so the list can only shrink.
// ═══════════════════════════════════════════════════════════════════════════

const WEB_ROOT = resolve(__dirname, '../..')
const SCAN_DIRS = ['app', 'components', 'lib'].map((dir) => join(WEB_ROOT, dir))
const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__'])
const PRIMITIVES = join('components', 'ui') + sep

type Kind = 'card' | 'action'

const KNOWN: Record<string, Partial<Record<Kind, number>> & { why: string }> = {
  [join('app', '(app)', 'activity', '_components', 'discard-changes-dialog.tsx')]: {
    card: 1,
    why: "the dialog's own panel, which floats with its own shadow",
  },
  [join('app', '(app)', 'dashboard', '_components', 'committed-body.tsx')]: {
    card: 1,
    why: 'the back face of «Próximo mes»: its card carries the shadow',
  },
  [join('app', '(app)', 'dashboard', '_components', 'spent-tile.tsx')]: {
    card: 1,
    why: 'a face of the «Cuánto gastaste» tiles: their card carries the shadow',
  },
  [join('app', '(app)', 'dashboard', '_components', 'spent-card-body-skeleton.tsx')]: {
    card: 1,
    why: 'the skeleton of that same face',
  },
  [join('lib', 'transactions', 'components', 'movement-form.tsx')]: {
    card: 3,
    action: 1,
    why: "the amount fields (the amount, the read-only amount while editing, the amount an exchange receives) are fields, not cards; the round swap button of a transfer is an icon on the fields' edge",
  },
  [join('lib', 'transactions', 'components', 'pending-reimbursements-block.tsx')]: {
    card: 1,
    why: 'a notice with its own slate border and halo, drawn inside the reimbursements card',
  },
  [join('lib', 'transactions', 'components', 'quick-add-fan.tsx')]: {
    action: 1,
    why: "the tab bar's floating round «+», not an action of the page",
  },
  [join('app', '(app)', 'activity', '[txId]', '_components', 'detail', 'detail-actions.tsx')]: {
    action: 1,
    why: "the dark-blue edit icon of a movement's header: `Button` has neither a 42px square icon size nor a dark-blue fill",
  },
}

const CARD_CORNER = /^rounded-(2xl|3xl|4xl|\[(1[89]|[2-9]\d)px\])$/
const ACTION_FILL = /^bg-(emerald|emerald-deep|primary|navy|text|positive|negative|terracotta|warning|red-\d+)$/
const ACTION_TAGS = new Set(['button', 'a', 'Link'])

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (entry.endsWith('.tsx') && !entry.endsWith('.stories.tsx')) out.push(full)
  }
  return out
}

type ClassToken = { cls: string; always: boolean }

/**
 * The classes a `className` can produce: string literals, template literals,
 * the arguments of `cn()`, and the string constants of the same file. A class
 * behind a condition (`a ? 'x' : 'y'`, `a && 'x'`) is not `always`.
 */
function classTokens(
  node: ts.Node | undefined,
  consts: Map<string, ts.Expression>,
  always: boolean,
  out: ClassToken[],
  depth = 0,
): void {
  if (!node || depth > 4) return
  const words = (text: string) => {
    for (const cls of text.split(/\s+/)) if (cls) out.push({ cls, always })
  }
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node)) {
    classTokens(node.expression, consts, always, out, depth)
  } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    words(node.text)
  } else if (ts.isTemplateExpression(node)) {
    words(node.head.text)
    for (const span of node.templateSpans) {
      classTokens(span.expression, consts, always, out, depth)
      words(span.literal.text)
    }
  } else if (ts.isCallExpression(node) || ts.isArrayLiteralExpression(node)) {
    const items = ts.isCallExpression(node) ? node.arguments : node.elements
    for (const item of items) classTokens(item, consts, always, out, depth)
  } else if (ts.isConditionalExpression(node)) {
    classTokens(node.whenTrue, consts, false, out, depth)
    classTokens(node.whenFalse, consts, false, out, depth)
  } else if (ts.isBinaryExpression(node)) {
    classTokens(node.right, consts, false, out, depth)
  } else if (ts.isIdentifier(node)) {
    classTokens(consts.get(node.text), consts, always, out, depth + 1)
  }
}

type Hit = { kind: Kind; at: string }

function hitsIn(file: string): Hit[] {
  const name = relative(WEB_ROOT, file)
  if (name.startsWith(PRIMITIVES)) return []
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const consts = new Map<string, ts.Expression>()
  const hits: Hit[] = []
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      consts.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  const check = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source)
      const className = node.attributes.properties.find(
        (attr): attr is ts.JsxAttribute => ts.isJsxAttribute(attr) && attr.name.getText(source) === 'className',
      )
      if (className?.initializer && tag !== 'Card' && tag !== 'Button') {
        const tokens: ClassToken[] = []
        classTokens(className.initializer, consts, true, tokens)
        const has = (test: (cls: string) => boolean) => tokens.some(({ cls }) => test(cls))
        const at = `${name}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}  <${tag}>`
        const isCard =
          has((cls) => cls === 'bg-card') &&
          has((cls) => cls === 'border' || /^border-\[\d/.test(cls)) &&
          has((cls) => CARD_CORNER.test(cls)) &&
          !has((cls) => cls === 'border-dashed') &&
          !/Dialog\.Content$/.test(tag)
        if (isCard) hits.push({ kind: 'card', at })
        const isFilledAction =
          ACTION_TAGS.has(tag) && tokens.some(({ cls, always }) => always && ACTION_FILL.test(cls))
        if (isFilledAction) hits.push({ kind: 'action', at })
      }
    }
    ts.forEachChild(node, check)
  }
  check(source)
  return hits
}

const FILES = SCAN_DIRS.flatMap(sourceFiles)
const HITS = new Map(FILES.map((file) => [relative(WEB_ROOT, file), hitsIn(file)]))

/** Hits beyond what KNOWN allows, per file and kind. */
function unlisted(kind: Kind): string[] {
  return [...HITS].flatMap(([name, hits]) => {
    const found = hits.filter((hit) => hit.kind === kind)
    return found.length > (KNOWN[name]?.[kind] ?? 0) ? found.map((hit) => hit.at) : []
  })
}

describe('cards compose Card and filled actions compose Button (spec ui-foundations)', () => {
  it('scans the web app', () => {
    // A path that stopped resolving would turn every check below into a silent pass.
    expect(FILES.length).toBeGreaterThan(100)
    expect(HITS.has(join('app', '(app)', 'accounts', '_components', 'account-section.tsx'))).toBe(true)
  })

  it('no card surface is drawn by hand', () => {
    expect(unlisted('card')).toEqual([])
  })

  it('no filled action is drawn by hand', () => {
    expect(unlisted('action')).toEqual([])
  })

  it('every listed exception is still there, as many times as listed', () => {
    const stale = Object.entries(KNOWN).flatMap(([name, entry]) =>
      (['card', 'action'] as const).flatMap((kind) => {
        const listed = entry[kind] ?? 0
        const found = (HITS.get(name) ?? []).filter((hit) => hit.kind === kind).length
        return found < listed ? [`${name}: lists ${listed} ${kind}, finds ${found}`] : []
      }),
    )
    expect(stale).toEqual([])
  })
})
