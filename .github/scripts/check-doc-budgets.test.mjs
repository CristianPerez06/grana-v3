#!/usr/bin/env node --test
/**
 * The repository's own tree only exercises whichever case it happens to be in,
 * so every case below builds the tree it asserts on.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { inspect, SPEC_BUDGET, AGENTS_BUDGET } from './check-doc-budgets.mjs'

/** @param {{specs?: Record<string, number>, agents?: number}} tree sizes in bytes */
function build(tree) {
  const root = mkdtempSync(join(tmpdir(), 'doc-budgets-'))
  for (const [name, size] of Object.entries(tree.specs ?? {})) {
    mkdirSync(join(root, 'openspec/specs', name), { recursive: true })
    writeFileSync(join(root, 'openspec/specs', name, 'spec.md'), 'x'.repeat(size))
  }
  if (tree.agents !== undefined) writeFileSync(join(root, 'AGENTS.md'), 'x'.repeat(tree.agents))
  return root
}

test('a spec at the budget passes', () => {
  const { checked, problems } = inspect(build({ specs: { activity: SPEC_BUDGET } }))
  assert.equal(checked, 1)
  assert.deepEqual(problems, [])
})

test('a spec over the budget fails, named', () => {
  const { problems } = inspect(build({ specs: { activity: SPEC_BUDGET + 1, auth: 10 } }))
  assert.equal(problems.length, 1)
  assert.equal(problems[0].path, 'openspec/specs/activity/spec.md')
  assert.equal(problems[0].budget, SPEC_BUDGET)
})

test('no spec has a ceiling of its own: cards over the budget fails like any other', () => {
  const { problems } = inspect(build({ specs: { cards: SPEC_BUDGET + 1 } }))
  assert.equal(problems.length, 1)
  assert.equal(problems[0].path, 'openspec/specs/cards/spec.md')
  assert.equal(problems[0].budget, SPEC_BUDGET)
})

test('AGENTS.md over its budget fails', () => {
  const { problems } = inspect(build({ agents: AGENTS_BUDGET + 1 }))
  assert.equal(problems.length, 1)
  assert.equal(problems[0].kind, 'agents')
})

test('AGENTS.md at its budget passes', () => {
  assert.deepEqual(inspect(build({ agents: AGENTS_BUDGET })).problems, [])
})
