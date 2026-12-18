import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// ═══════════════════════════════════════════════════════════════════════════
// Every create/edit panel asks before discarding unsaved changes (spec
// `unsaved-changes`, «Un chequeo automático impide olvidar la regla»). The bug
// behind the rule: the ✕ of «Nueva tarjeta» asked, but the scrim and Esc went
// straight to the panel's `onClose` and lost the card; «Nueva recurrencia»
// never asked at all. Nothing else notices a panel that forgets — lint, the
// type check and the build all accept it.
//
// So every file that renders the `Drawer` primitive is the host of a panel, and
// the host owns the decision. It must:
//
// 1. call `useDiscardGuard`;
// 2. close every `Drawer` through the guard (`onClose={guard.requestClose}`),
//    which is what covers the scrim and Esc, not only the ✕;
// 3. render `DiscardChangesDialog`, or the question has nowhere to appear.
//
// A panel that holds a short question and not a form — picking an option,
// confirming an action, changing one value — is listed in SHORT_QUESTIONS with
// its number of panels and the reason. The list must match the code exactly:
// an entry whose file is gone, holds another number of panels, or now uses the
// guard fails as well, so the list can only shrink. The primitives' own files
// under `components/ui/` are not hosts.
// ═══════════════════════════════════════════════════════════════════════════

const WEB_ROOT = resolve(__dirname, '../..')
const SCAN_DIRS = ['app', 'components', 'lib'].map((dir) => join(WEB_ROOT, dir))
const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__'])
const PRIMITIVES = join('components', 'ui') + sep

const SHORT_QUESTIONS: Record<string, { panels: number; why: string }> = {
  [join('app', '(app)', 'dashboard', '_components', 'month-sheet.tsx')]: {
    panels: 1,
    why: 'picks the month the dashboard shows',
  },
  [join('lib', 'recurrences', 'components', 'link-candidates-drawer.tsx')]: {
    panels: 1,
    why: 'picks the recurrence a movement belongs to',
  },
  [join('app', '(app)', 'shared', 'settings', '_components', 'name-edit-drawer.tsx')]: {
    panels: 1,
    why: "changes one value, the household's name",
  },
  [join('app', '(app)', 'shared', 'settings', '_components', 'default-split-edit-drawer.tsx')]: {
    panels: 1,
    why: "changes one value, the household's default split",
  },
  [join('app', '(app)', 'shared', 'settle', '_components', 'settle-drawer.tsx')]: {
    panels: 1,
    why: 'confirms an action, settling the household debt',
  },
  [join('lib', 'savings', 'components', 'savings-drawer.tsx')]: {
    panels: 1,
    why: 'confirms one action on savings, for one amount',
  },
}

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.tsx?$/.test(entry) && !entry.endsWith('.stories.tsx')) out.push(full)
  }
  return out
}

type Facts = {
  /** `<Drawer>` elements, and how many close through a guard's `requestClose`. */
  drawers: number
  drawersGuarded: number
  callsGuard: boolean
  rendersQuestion: boolean
}

/** Read from the syntax tree, so a `<Drawer>` in a comment does not count. */
function factsOf(file: string): Facts {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const facts: Facts = { drawers: 0, drawersGuarded: 0, callsGuard: false, rendersQuestion: false }
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source)
      if (tag === 'Drawer') {
        facts.drawers += 1
        const onClose = node.attributes.properties.find(
          (attr): attr is ts.JsxAttribute =>
            ts.isJsxAttribute(attr) && attr.name.getText(source) === 'onClose',
        )
        const value = onClose?.initializer
        if (
          value &&
          ts.isJsxExpression(value) &&
          value.expression &&
          ts.isPropertyAccessExpression(value.expression) &&
          value.expression.name.text === 'requestClose'
        ) {
          facts.drawersGuarded += 1
        }
      }
      if (tag === 'DiscardChangesDialog') facts.rendersQuestion = true
    }
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'useDiscardGuard'
    ) {
      facts.callsGuard = true
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return facts
}

const files = SCAN_DIRS.flatMap(sourceFiles)
  .map((file) => ({ name: relative(WEB_ROOT, file), facts: factsOf(file) }))
  .filter(({ name }) => !name.startsWith(PRIMITIVES))
const hosts = files.filter(({ facts }) => facts.drawers > 0)

describe('every create/edit panel asks before discarding unsaved changes', () => {
  it('finds the panels, or it is not looking at anything', () => {
    // Without this, moving the folders would turn the test green by finding none.
    expect(hosts.length).toBeGreaterThan(10)
  })

  for (const { name, facts } of hosts) {
    if (name in SHORT_QUESTIONS) continue
    it(`${name} guards its panel`, () => {
      expect(facts.callsGuard, `${name} renders a Drawer without useDiscardGuard`).toBe(true)
      expect(
        facts.drawersGuarded,
        `${name}: every Drawer closes through the guard (onClose={guard.requestClose})`,
      ).toBe(facts.drawers)
      expect(facts.rendersQuestion, `${name} never renders DiscardChangesDialog`).toBe(true)
    })
  }

  it('every guarded form renders the question', () => {
    // A form that calls the guard itself still needs somewhere to ask.
    const silent = files
      .filter(({ facts }) => facts.callsGuard && !facts.rendersQuestion)
      .map(({ name }) => name)
    expect(silent).toEqual([])
  })

  it('SHORT_QUESTIONS matches the code exactly', () => {
    const stale = Object.entries(SHORT_QUESTIONS).flatMap(([name, entry]) => {
      if (!existsSync(join(WEB_ROOT, name))) return [`${name}: the file is gone`]
      const facts = factsOf(join(WEB_ROOT, name))
      if (facts.callsGuard) return [`${name}: it uses the guard now, drop the entry`]
      if (facts.drawers !== entry.panels) {
        return [`${name}: ${facts.drawers} panels, the entry says ${entry.panels}`]
      }
      return []
    })
    expect(stale).toEqual([])
  })
})

// ═══════════════════════════════════════════════════════════════════════════
// A form in a panel changes screen only after saving, or through its host.
//
// A shortcut inside a form that goes to another screen («Agregar nueva cuenta»
// in the movement form) is one more way out of the panel. It used to close and
// navigate in the same tap: with something typed, the question came up after
// the app had already moved, and the new screen opened its own panel on top —
// two panels open. So in a form shown in a panel (one that declares an
// `onDirtyChange` prop), every `router.push` / `router.replace` must either sit
// inside the callback handed to `onLeave(...)` — the host runs it once the
// panel may close (`useDiscardGuard().requestLeave`) — or come after
// `onSuccess()` in the same block, when there is nothing left to lose.
// ═══════════════════════════════════════════════════════════════════════════

type Navigation = { line: number; waits: boolean }

const isCallTo = (node: ts.Node, name: string): boolean =>
  ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name

/** `null` when the file is not a panel form. */
function navigationsOf(file: string): Navigation[] | null {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let isPanelForm = false
  const found: Navigation[] = []

  const insideOnLeave = (node: ts.Node): boolean => {
    for (let up = node.parent; up; up = up.parent) if (isCallTo(up, 'onLeave')) return true
    return false
  }
  const afterSuccess = (node: ts.Node): boolean => {
    // Climb to the statement that sits directly in a block, then look for an
    // `onSuccess()` before it in that same block.
    let statement: ts.Node = node
    while (statement.parent && !ts.isBlock(statement.parent)) statement = statement.parent
    const block = statement.parent
    if (!block || !ts.isBlock(block)) return false
    const before = block.statements.slice(0, block.statements.indexOf(statement as ts.Statement))
    return before.some((s) => ts.isExpressionStatement(s) && isCallTo(s.expression, 'onSuccess'))
  }

  const visit = (node: ts.Node) => {
    if (ts.isPropertySignature(node) && node.name.getText(source) === 'onDirtyChange') {
      isPanelForm = true
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      (node.expression.name.text === 'push' || node.expression.name.text === 'replace') &&
      node.expression.expression.getText(source) === 'router'
    ) {
      found.push({
        line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        waits: insideOnLeave(node) || afterSuccess(node),
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return isPanelForm ? found : null
}

const panelForms = files.flatMap(({ name }) => {
  const navigations = navigationsOf(join(WEB_ROOT, name))
  return navigations ? [{ name, navigations }] : []
})

describe('a form in a panel changes screen only after saving, or through its host', () => {
  it('finds the panel forms, or it is not looking at anything', () => {
    expect(panelForms.length).toBeGreaterThan(5)
  })

  it('no navigation leaves before the discard question is answered', () => {
    const early = panelForms.flatMap(({ name, navigations }) =>
      navigations.filter((n) => !n.waits).map((n) => `${name}:${n.line}`),
    )
    expect(early).toEqual([])
  })
})
