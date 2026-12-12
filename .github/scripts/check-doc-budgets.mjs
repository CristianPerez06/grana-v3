#!/usr/bin/env node
/**
 * Fail if a master spec or AGENTS.md grew past its size budget.
 *
 * Why this exists: every agent session loads AGENTS.md whole, and a spec is read
 * to work on it. `transactions` reached 486 KB — about 120k tokens — one change
 * at a time, without any single diff looking wrong. A budget no one measures is
 * a budget no one keeps, so it is measured here. Normative in the
 * `project-conventions` spec.
 *
 * Bytes, not characters or lines: it is what `wc -c` shows, and what tracks the
 * token cost closest.
 *
 * No dependencies on purpose: this must run before anything is installed.
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Every master spec must stay at or under this. */
export const SPEC_BUDGET = 120_000

/** AGENTS.md is loaded in every session; lower this when it shrinks, never raise it. */
export const AGENTS_BUDGET = 75_000

/**
 * Specs that were already over SPEC_BUDGET when the budget was introduced. Each
 * keeps its size of that day as its own ceiling: it may shrink, not grow. Remove
 * an entry once its spec is under SPEC_BUDGET (ticket #249); never add one to let
 * a spec that grew pass.
 */
export const EXCEPTIONS = {
  cards: 186_000,
  dashboard: 128_000,
}

/**
 * @param {string} root repository root
 * @returns {{checked: number, problems: {path: string, size: number, budget: number, kind: 'spec'|'agents'}[]}}
 */
export function inspect(root) {
  const problems = []
  let checked = 0

  const specsDir = join(root, 'openspec/specs')
  if (existsSync(specsDir)) {
    for (const entry of readdirSync(specsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const path = join(specsDir, entry.name, 'spec.md')
      if (!existsSync(path)) continue
      checked++
      const size = statSync(path).size
      const budget = EXCEPTIONS[entry.name] ?? SPEC_BUDGET
      if (size > budget) {
        problems.push({ path: `openspec/specs/${entry.name}/spec.md`, size, budget, kind: 'spec' })
      }
    }
  }

  const agents = join(root, 'AGENTS.md')
  if (existsSync(agents)) {
    checked++
    const size = statSync(agents).size
    if (size > AGENTS_BUDGET) problems.push({ path: 'AGENTS.md', size, budget: AGENTS_BUDGET, kind: 'agents' })
  }

  return { checked, problems }
}

const ADVICE = {
  spec:
    'Split the capability by topic: move whole requirements, scenarios included, into a new capability without rewriting them, and check the requirement and scenario counts add up. Do not raise the budget.',
  agents:
    'Move the detail into the spec it belongs to and leave a one-line pointer here. A module row in the Modules table is one line. Do not raise the budget.',
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const { checked, problems } = inspect(root)
  if (problems.length === 0) {
    console.log(`check:doc-budgets OK — ${checked} files within budget`)
    return
  }
  for (const p of problems) {
    console.error(`ERROR: ${p.path} is ${p.size} bytes; its budget is ${p.budget}.\n  ${ADVICE[p.kind]}`)
  }
  process.exit(1)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
