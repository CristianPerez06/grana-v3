import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join, relative, resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// ═══════════════════════════════════════════════════════════════════════════
// On the web, creating and editing happen in a panel over the screen the
// person is on, never on a page of their own (spec `web-app-shell`, «En la web,
// crear y editar se hace en un panel, nunca en una página»). The pages used to
// stay around as fallbacks, and some buttons kept leading to them: «Cargar
// límite» opened `/cards/[id]/edit` instead of the panel, and «+ Agregar
// moneda» opened a page that could not add a currency at all. Nothing else
// notices a new one — lint, the type check and the build all accept a
// `new/page.tsx` or a link to it.
//
// So this fails on:
//
// 1. a route folder named `new` or `edit` under `app/`;
// 2. a string or template literal in the web's code that starts with `/` and
//    whose path ends in `/new` or `/edit`, with or without a query string. That
//    catches the destination of a link, a `router.push`, a `redirect` and a
//    `revalidatePath` alike. Comments are not literals, so they do not count.
// ═══════════════════════════════════════════════════════════════════════════

const WEB_ROOT = resolve(__dirname, '../..')
const APP_DIR = join(WEB_ROOT, 'app')
const SCAN_DIRS = ['app', 'components', 'lib'].map((dir) => join(WEB_ROOT, dir))
const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__'])
const FORM_ROUTE_DIRS = new Set(['new', 'edit'])

/**
 * A path whose last segment is `new` or `edit`: `/cards/new`,
 * `/accounts/${…}/edit`, `/activity/${…}/edit?from=…` or `…/edit${query}`.
 * A bare `/new` (a suffix check, not an address) does not match.
 */
const FORM_PATH = /^\/.*\/(new|edit)(\?.*|\$\{\})?$/

function formRouteDirs(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    if (!statSync(full).isDirectory()) continue
    if (FORM_ROUTE_DIRS.has(basename(full))) out.push(full)
    out.push(...formRouteDirs(full))
  }
  return out
}

function sourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full))
    else if (/\.tsx?$/.test(entry) && !/\.(test|stories)\.tsx?$/.test(entry)) out.push(full)
  }
  return out
}

/** Read from the syntax tree, so an address in a comment does not count. */
function formPathLiterals(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const found: string[] = []
  const visit = (node: ts.Node) => {
    let text: string | null = null
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) text = node.text
    else if (ts.isTemplateExpression(node)) {
      text = node.head.text + node.templateSpans.map((span) => '${}' + span.literal.text).join('')
    }
    if (text !== null && FORM_PATH.test(text)) found.push(text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const files = SCAN_DIRS.flatMap(sourceFiles)
// Parsed while the file loads, not inside the test: every source file goes
// through the TypeScript parser, and inside a test that work counts against
// vitest's 5-second limit, which the whole suite running at once pushed it past.
const offenders = files.flatMap((file) =>
  formPathLiterals(file).map((literal) => `${relative(WEB_ROOT, file)}: ${literal}`),
)

describe('the web has no create or edit pages', () => {
  it('scans the web code, or it is not looking at anything', () => {
    // Without this, moving the folders would turn the test green by finding none.
    expect(files.length).toBeGreaterThan(100)
  })

  it('has no route folder named new or edit', () => {
    const dirs = formRouteDirs(APP_DIR).map((dir) => relative(WEB_ROOT, dir))
    expect(dirs, 'create or edit happens in a panel, not on its own page').toEqual([])
  })

  it('has no code that leads to a …/new or …/edit address', () => {
    expect(offenders, 'open the panel instead of navigating to a page').toEqual([])
  })
})
