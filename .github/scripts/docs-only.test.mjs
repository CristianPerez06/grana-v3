#!/usr/bin/env node --test
/**
 * The documentation-only rule, one case per scenario of spec `toolchain`, plus
 * the edges that would make the rule fail open: an empty change, and code that
 * merely sits next to documentation.
 */

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { isDocPath, isDocsOnly } from './docs-only.mjs'

test('specs plus AGENTS.md are documentation only', () => {
  assert.equal(isDocsOnly(['openspec/specs/cards/spec.md', 'AGENTS.md']), true)
})

test('an HTML mock under docs/design is documentation', () => {
  assert.equal(isDocsOnly(['docs/design/shared/redesign/index.html']), true)
})

test('anything under openspec/ is documentation, whatever its extension', () => {
  assert.equal(isDocsOnly(['openspec/changes/archive/2026-05-28-x/design-refs/mock.png']), true)
})

test('a .md anywhere is documentation, a skill included', () => {
  assert.equal(isDocsOnly(['.claude/skills/grana-create-pr/SKILL.md', 'apps/mobile/EAS_SETUP.md']), true)
})

test('a spec next to a .tsx runs everything', () => {
  assert.equal(isDocsOnly(['openspec/specs/cards/spec.md', 'apps/web/app/cards/page.tsx']), false)
})

test('CI, the lockfile and package.json are code', () => {
  assert.equal(isDocsOnly(['README.md', '.github/workflows/ci.yml']), false)
  assert.equal(isDocsOnly(['README.md', 'pnpm-lock.yaml']), false)
  assert.equal(isDocsOnly(['README.md', 'package.json']), false)
})

test('the app copy is code, even though it is text', () => {
  assert.equal(isDocsOnly(['packages/i18n-messages/src/es.json']), false)
})

test('an .mdx is not a .md', () => {
  assert.equal(isDocPath('apps/web/stories/intro.mdx'), false)
})

test('a folder merely named like docs/ is not docs/', () => {
  assert.equal(isDocPath('apps/web/docs/helper.ts'), false)
})

test('an empty change is not documentation only', () => {
  assert.equal(isDocsOnly([]), false)
})
