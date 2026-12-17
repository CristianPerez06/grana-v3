#!/usr/bin/env node
/**
 * Decide whether a change touches documentation only, so CI and `pnpm verify`
 * can skip the code checks (lint, typecheck, tests, build, monorepo health).
 *
 * Exit code is the answer: 0 means "documentation only", anything else means
 * "run everything". That makes every failure mode the safe one — no base to
 * compare against, git erroring, an empty diff, a crash in this file: all of
 * them come out as "run everything". Normative in spec `toolchain`.
 *
 * WHY IT LISTS DOCUMENTATION AND NOT CODE
 *
 * The rule names what is documentation (any `.md`, anything under `docs/` or
 * `openspec/`) and treats every other path as code. The opposite — listing code
 * extensions — fails open: the first `.sql`, `.css` or `.yml` nobody thought of
 * slips through unchecked. Listed this way, a file nobody anticipated costs a
 * slower PR, never a skipped check.
 *
 * WHAT THIS RULE ASSUMES
 *
 * That no code check reads files from `docs/` or `openspec/`, nor any `.md`, as
 * its input. Today only the scripts of the `specs` job do, and that job always
 * runs. If a test or the build ever starts reading one of them, this rule has to
 * change in the same pull request.
 *
 * No dependencies on purpose: CI runs this before anything is installed.
 */
import { execFileSync } from 'node:child_process'

import { resolveBase } from './check-unarchived-change.mjs'

/** Folders whose whole content counts as documentation. */
const DOC_FOLDERS = ['docs/', 'openspec/']

/**
 * @param {string} path repository-relative, forward-slashed
 * @returns {boolean}
 */
export function isDocPath(path) {
  return path.endsWith('.md') || DOC_FOLDERS.some((folder) => path.startsWith(folder))
}

/**
 * True only when there is at least one path and every one is documentation.
 * An empty list is NOT documentation only: nothing to go on means run everything.
 *
 * @param {string[]} paths
 * @returns {boolean}
 */
export function isDocsOnly(paths) {
  return paths.length > 0 && paths.every(isDocPath)
}

/**
 * Every path the branch touches against `base`, committed or not.
 *
 * Not `changedPaths` from check-unarchived-change.mjs: that one lets git fold a
 * rename into its destination, so moving `apps/web/x.ts` to `docs/x.ts` would
 * read as a documentation-only change. Here a rename counts both of its ends.
 *
 * @param {string} base
 * @returns {string[]}
 */
export function touchedPaths(base) {
  const committed = execFileSync('git', ['diff', '--name-only', '--no-renames', `${base}...HEAD`], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean)

  const working = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => line.slice(3).split(' -> '))
    .map((path) => path.replace(/^"|"$/g, ''))

  return [...new Set([...committed, ...working])]
}

function main() {
  const base = resolveBase(process.env.GITHUB_BASE_REF || process.env.BASE_REF)
  if (base === null) {
    console.log('docs-only — no base branch to compare against: run everything.')
    process.exit(1)
  }

  const paths = touchedPaths(base)
  const code = paths.filter((path) => !isDocPath(path))

  if (isDocsOnly(paths)) {
    console.log(`docs-only — ${paths.length} file(s) against ${base}, all documentation.`)
    process.exit(0)
  }

  if (paths.length === 0) {
    console.log(`docs-only — no changes against ${base}: run everything.`)
  } else {
    console.log(`docs-only — ${code.length} non-documentation file(s) against ${base}, e.g. ${code[0]}: run everything.`)
  }
  process.exit(1)
}

/* Only when run directly, so the tests can import the pure functions above. */
if (process.argv[1] && process.argv[1].endsWith('docs-only.mjs')) {
  try {
    main()
  } catch (error) {
    console.log(`docs-only — could not classify the change (${error.message}): run everything.`)
    process.exit(1)
  }
}
