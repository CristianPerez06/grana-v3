import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/**
 * A card composes `Card`, and a filled action composes `Button` (spec
 * `ui-foundations`). The twin of the web's test of the same name: a surface
 * typed by hand misses what the primitive carries, the card's shadow and the
 * button's shadow, pressed state and accessibility role. Nothing else notices:
 * the type check and lint accept any class, and the screens cannot be mounted
 * in Node, so the code is read. The native app had ten green buttons and five
 * cards typed by hand, which a search by class name had not found.
 *
 * Two shapes count, read from the JSX itself:
 *
 * 1. A card: a white surface (`bg-card`) with a border and a card corner
 *    (`rounded-2xl` or larger, or an arbitrary 18px or more) that is not a
 *    `Card`.
 * 2. A filled action: a `Pressable`, a `Touchable*` or a `Link` whose fill is
 *    always on (not a selected state) and is an action colour, that is not a
 *    `Button`.
 *
 * Exempt by rule: a dashed box, which is a placeholder and stays flat, and the
 * primitives' own files under `components/ui/`. Anything else drawn by hand on
 * purpose is listed in KNOWN, with the reason. The list must match the code
 * exactly: an entry that stops matching fails as well, so it can only shrink.
 */

const ROOT = path.resolve(__dirname, '../..')
const SCAN_DIRS = ['app', 'components'].map((dir) => path.join(ROOT, dir))
const PRIMITIVES = path.join('components', 'ui') + path.sep

type Kind = 'card' | 'action'

const KNOWN: Record<string, Partial<Record<Kind, number>> & { why: string }> = {
  [path.join('components', 'transactions', 'MovementForm.tsx')]: {
    card: 1,
    why: 'the amount field is a field, not a card',
  },
  [path.join('components', 'accounts', 'PendingReimbursementsBlock.tsx')]: {
    card: 1,
    why: 'a notice with its own slate border',
  },
  [path.join('components', 'recurrences', 'RecurrenceSuggestionCard.tsx')]: {
    action: 1,
    why: '«Crear regla» is dark blue, and `Button` has no dark-blue fill',
  },
  [path.join('components', 'transactions', 'PendingReimbursementsList.tsx')]: {
    action: 1,
    why: '«Confirmar recepción» is dark blue, and `Button` has no dark-blue fill',
  },
}

const CARD_CORNER = /^rounded-(2xl|3xl|4xl|\[(1[89]|[2-9]\d)px\])$/
const ACTION_FILL = /^bg-(emerald|emerald-deep|primary|navy|text|positive|negative|terracotta|warning|red-\d+)$/
const ACTION_TAGS = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'Link',
])

function sourceFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '__tests__' || entry.startsWith('.')) continue
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) found.push(...sourceFiles(full))
    else if (entry.endsWith('.tsx')) found.push(full)
  }
  return found
}

type ClassToken = { cls: string; always: boolean }

/**
 * The classes a `className` can produce: string literals, template literals,
 * call arguments, and the string constants of the same file. A class behind a
 * condition (`a ? 'x' : 'y'`, `a && 'x'`) is not `always`.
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
  const name = path.relative(ROOT, file)
  if (name.startsWith(PRIMITIVES)) return []
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const consts = new Map<string, ts.Expression>()
  const hits: Hit[] = []
  const collect = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      consts.set(node.name.text, node.initializer)
    }
    ts.forEachChild(node, collect)
  }
  collect(source)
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
          !has((cls) => cls === 'border-dashed')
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
const HITS = new Map(FILES.map((file) => [path.relative(ROOT, file), hitsIn(file)]))

/** Hits beyond what KNOWN allows, per file and kind. */
function unlisted(kind: Kind): string[] {
  return [...HITS].flatMap(([name, hits]) => {
    const found = hits.filter((hit) => hit.kind === kind)
    return found.length > (KNOWN[name]?.[kind] ?? 0) ? found.map((hit) => hit.at) : []
  })
}

describe('cards compose Card and filled actions compose Button (spec ui-foundations)', () => {
  it('scans the native app', () => {
    // A path that stopped resolving would turn every check below into a silent pass.
    expect(FILES.length).toBeGreaterThan(100)
    expect(HITS.has(path.join('components', 'accounts', 'AccountSection.tsx'))).toBe(true)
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
