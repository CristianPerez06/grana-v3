import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// ═══════════════════════════════════════════════════════════════════════════
// Every create/edit form asks before discarding unsaved changes (spec
// `unsaved-changes`, «Un chequeo automático impide olvidar la regla»). Native
// screens cannot be rendered in Node — they are React Native — so this reads
// the code: a coarser net than rendering, and it catches exactly the omission
// that happened, a form nobody wired.
//
// Two shapes, read from the syntax tree so a comment does not count:
//
// 1. SCREENS. Every screen in `app/(app)/(forms)/` is a create/edit screen and
//    calls `useScreenDiscardGuard`, itself or in a form it renders (a JSX tag
//    imported from a relative path). One guard covers every way out: the
//    header's «Volver», Android's back button, the iOS swipe-down.
// 2. PANELS. Every file that renders a `Drawer` or a `BottomSheet` is a panel
//    host: it calls `useDiscardGuard` and closes every panel through it
//    (`onClose={guard.requestClose}`), which covers the scrim and Android's
//    back, not only the ✕. A panel that holds a short question and not a form —
//    picking an option, confirming an action, changing one value — is listed
//    in SHORT_QUESTIONS with its number of panels and the reason. The list must
//    match the code exactly, so it can only shrink. The primitives' own files
//    under `components/ui/` are not hosts: they are the panels themselves and
//    the pickers built on them, which live inside forms.
// ═══════════════════════════════════════════════════════════════════════════

const ROOT = path.resolve(__dirname, '../..')
const FORMS = path.join(ROOT, 'app', '(app)', '(forms)')
const PRIMITIVES = path.join('components', 'ui') + path.sep
const PANEL_TAGS = new Set(['Drawer', 'BottomSheet'])

const SHORT_QUESTIONS: Record<string, { panels: number; why: string }> = {
  [path.join('app', '(app)', '(tabs)', 'home', 'settings.tsx')]: {
    panels: 3,
    why: "the household's settings: its name and its default split, one value each, and confirming to leave it",
  },
  [path.join('components', 'accounts', 'BankSelector.tsx')]: {
    panels: 1,
    why: 'picks a bank',
  },
  [path.join('components', 'cards', 'EditDatesSheet.tsx')]: {
    panels: 1,
    why: "changes one statement's two dates",
  },
  [path.join('components', 'recurrences', 'PayAheadSheet.tsx')]: {
    panels: 1,
    why: 'confirms an action, paying an occurrence ahead',
  },
  [path.join('components', 'savings', 'SavingsDrawer.tsx')]: {
    panels: 1,
    why: 'confirms one action on savings, for one amount',
  },
}

function sourceFiles(dir: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '__tests__' || entry.startsWith('.')) continue
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) found.push(...sourceFiles(full))
    else if (/\.tsx?$/.test(entry)) found.push(full)
  }
  return found
}

type Facts = {
  panels: number
  /** Panels whose `onClose` is a guard's `requestClose`. */
  panelsGuarded: number
  callsPanelGuard: boolean
  callsScreenGuard: boolean
  /** JSX tags rendered, and where each relatively imported name comes from. */
  tags: Set<string>
  imports: Map<string, string>
}

function factsOf(file: string): Facts {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const facts: Facts = {
    panels: 0,
    panelsGuarded: 0,
    callsPanelGuard: false,
    callsScreenGuard: false,
    tags: new Set(),
    imports: new Map(),
  }
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const from = node.moduleSpecifier.text
      const clause = node.importClause
      if (from.startsWith('.') && clause) {
        if (clause.name) facts.imports.set(clause.name.text, from)
        const bindings = clause.namedBindings
        if (bindings && ts.isNamedImports(bindings)) {
          for (const element of bindings.elements) facts.imports.set(element.name.text, from)
        }
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source)
      facts.tags.add(tag)
      if (PANEL_TAGS.has(tag)) {
        facts.panels += 1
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
          facts.panelsGuarded += 1
        }
      }
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      if (node.expression.text === 'useDiscardGuard') facts.callsPanelGuard = true
      if (node.expression.text === 'useScreenDiscardGuard') facts.callsScreenGuard = true
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return facts
}

/** The file a relative import points at, if it is one of ours. */
function resolveImport(fromFile: string, specifier: string): string | null {
  const base = path.resolve(path.dirname(fromFile), specifier)
  for (const candidate of [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

const screens = sourceFiles(FORMS).filter((file) => path.basename(file) !== '_layout.tsx')
const hosts = [path.join(ROOT, 'app'), path.join(ROOT, 'components')]
  .flatMap(sourceFiles)
  .map((file) => ({ name: path.relative(ROOT, file), facts: factsOf(file) }))
  .filter(({ name, facts }) => !name.startsWith(PRIMITIVES) && facts.panels > 0)

describe('every create/edit screen asks before discarding unsaved changes', () => {
  it('finds the screens, or it is not looking at anything', () => {
    expect(screens.length).toBeGreaterThan(5)
  })

  for (const file of screens) {
    const name = path.relative(ROOT, file)
    it(`${name} guards its way out`, () => {
      const facts = factsOf(file)
      const guardedForms = [...facts.tags].filter((tag) => {
        const specifier = facts.imports.get(tag)
        const target = specifier ? resolveImport(file, specifier) : null
        return target != null && factsOf(target).callsScreenGuard
      })
      expect(
        facts.callsScreenGuard || guardedForms.length > 0,
        `${name}: neither the screen nor a form it renders calls useScreenDiscardGuard`,
      ).toBe(true)
    })
  }
})

describe('every create/edit panel asks before discarding unsaved changes', () => {
  it('finds the panels, or it is not looking at anything', () => {
    expect(hosts.length).toBeGreaterThan(3)
  })

  for (const { name, facts } of hosts) {
    if (name in SHORT_QUESTIONS) continue
    it(`${name} guards its panel`, () => {
      expect(facts.callsPanelGuard, `${name} renders a panel without useDiscardGuard`).toBe(true)
      expect(
        facts.panelsGuarded,
        `${name}: every panel closes through the guard (onClose={guard.requestClose})`,
      ).toBe(facts.panels)
    })
  }

  it('SHORT_QUESTIONS matches the code exactly', () => {
    const stale = Object.entries(SHORT_QUESTIONS).flatMap(([name, entry]) => {
      if (!existsSync(path.join(ROOT, name))) return [`${name}: the file is gone`]
      const facts = factsOf(path.join(ROOT, name))
      if (facts.callsPanelGuard) return [`${name}: it uses the guard now, drop the entry`]
      if (facts.panels !== entry.panels) {
        return [`${name}: ${facts.panels} panels, the entry says ${entry.panels}`]
      }
      return []
    })
    expect(stale).toEqual([])
  })
})
