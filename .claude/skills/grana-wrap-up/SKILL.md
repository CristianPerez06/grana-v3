---
name: grana-wrap-up
description: Wrap up finished work end to end — create a work branch, commit, push, open a pull request, wait for its CI to go green, squash-merge it, then return to the default branch, pull, and delete the work branch. Use when the user ends a task with "then use /grana-wrap-up", or asks to ship, land, merge, or "branch, commit, push, PR, merge and clean up" once the work is ready.
user_invocable: true
allowed-tools: Bash
---

# Wrap up

Take the work in the current checkout all the way to the default branch: branch → commit → push → pull request → green CI → squash merge → back on the default branch, up to date, with the work branch deleted.

This skill is repo-agnostic. It never hard-codes a branch name (`main`, `master`, `develop`…) and never assumes a convention: it discovers the default branch, and it reads the repo's own rules for naming, commits and PRs.

**Invoking this skill is the user's explicit request to merge into the default branch.** That authorization covers this invocation only, and only the pull request this run opens or finds for the current branch. It overrides any standing repo or memory rule that says the agent must not merge ("the user does the merge"). It does NOT override branch protection: never use `gh pr merge --admin`, never force-push, never skip hooks (`--no-verify`), never push straight to the default branch.

Do not ask for confirmation between steps — the user invoked this to stop being asked. The checks below are what make that safe: when one fails, stop and report; never work around it.

## 0. Read the repo's rules

Before the first git action, read whatever the repo gives agents: `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, and `.github/PULL_REQUEST_TEMPLATE.md` (or `.github/pull_request_template.md`, `docs/pull_request_template.md`) if they exist. From them take:

- **Branch naming** — allowed prefixes and the format of the name.
- **Commit format** — e.g. conventional commits, language, whether a body or trailers are allowed, whether attribution lines are wanted.
- **PR body** — template sections and the language to write it in.
- **Squash commit message** — whether the merged commit must be title-only.
- **Language for talking to the user.**

When the repo says nothing, defaults: branch `<feature|bugfix|hotfix|chore>/<descriptive-kebab-case>` in English with no random suffixes; conventional commits in English (`type(scope): subject`); the PR body summarizes what changed and how to test it; talk to the user in the language they wrote in.

## 1. Snapshot (run in parallel)

```bash
git rev-parse --abbrev-ref HEAD
git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null
git status --short
git rev-parse --abbrev-ref --symbolic-full-name @{u} 2>/dev/null
gh auth status
```

**Default branch** = the `symbolic-ref` output with `origin/` stripped. If that fails, `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`. If that fails too, `git remote set-head origin --auto` and retry. Never guess. Below, `<default>` means this value.

**Stop and report** — do nothing else — if:
- `gh` is missing or not authenticated (tell the user to run `gh auth login`).
- `HEAD` is detached, or a rebase, merge or cherry-pick is in progress, or there are unresolved conflicts.
- There is nothing to land: no pending changes, no commits ahead of `origin/<default>`, and no open PR for the current branch.

## 2. Branch

- **On `<default>`** (or on a branch that only tracks it) → read the diff to understand the change, pick one name following the repo's convention, and `git switch -c <name>`; uncommitted changes come along. Do not reset the local `<default>`; if it had local commits ahead of origin, they are now on the work branch too — mention it in the report.
- **On a work branch** → keep it, but validate its name against the convention. If it does not validate **and has no upstream yet**, rename it with `git branch -m <new-name>`. If it is already pushed, keep it and flag it in the report.

## 3. Commit — only if there are pending changes

1. Stage by explicit path, never `git add -A` / `git add .`. Leave out and report anything that should not be committed: `.env` files (other than examples), credentials or keys, large binaries, build output.
2. Message per the repo's commit rules (§0). One commit for the whole change, unless the diff clearly holds unrelated units of work.
3. If a hook fails: fix it when the cause is trivial and inside the change (formatting, lint autofix), re-stage and commit again. Otherwise stop and report the hook output.

## 4. Push

- No upstream → `git push -u origin <branch>`.
- Commits ahead of upstream → `git push`.
- Rejected (non-fast-forward) → stop and report. Never pull, rebase or force on your own.

## 5. Pull request

```bash
gh pr list --head <branch> --state open --json number,url,title
```

- **One open PR exists** → reuse it (the push above already updated it).
- **None** → create it against `<default>`:
  - **Title** — if the branch has one commit, its subject; otherwise one title in the same format that covers the dominant change. Under 70 characters. It becomes the squash commit's title, so write it as one.
  - **Body** — follow the repo's PR template section by section, in the language the repo asks for, dropping sections that do not apply. Never tick a checklist box for something that was not actually run and passed in this session. Without a template: what changed and why (1–3 sentences), then how to test it.
  - If the branch name carries an issue number the repo links PRs to, reference it the way the template asks (e.g. `Closes #<n>`) after confirming with `gh issue view <n>` that the issue exists.

  ```bash
  gh pr create --base <default> --title "<title>" --body "$(cat <<'EOF'
  <body>
  EOF
  )"
  ```

Keep the PR number and URL for the rest of the run.

## 6. Wait for CI

Right after a push, checks can take a moment to register. Poll `gh pr checks <n>` every ~20 s for up to 3 minutes until at least one check shows up.

- **No checks ever appear** → the repo has no CI on PRs. Stop and report: the instruction was to merge once CI is green, and there is nothing to be green. Leave the PR open.
- **Checks exist** → wait for them to finish. Run `gh pr checks <n> --watch --interval 30` in the background and wait for it to exit instead of polling by hand; CI can take longer than one foreground command is allowed to run.

Then read the final state with `gh pr checks <n>`:

- **All passed** (skipped checks count as passed) → continue.
- **Any failed or was cancelled** → **stop. Do not fix anything, do not re-run, do not merge.** Report which checks failed, with the relevant part of the log (`gh run view <run-id> --log-failed`, trimmed to the lines that show the error), and leave the PR open for the user to decide.

## 7. Merge

```bash
gh pr view <n> --json state,mergeable,mergeStateStatus,reviewDecision,headRefOid
```

- `headRefOid` must equal the local `git rev-parse HEAD`. If it differs, someone pushed to the branch while CI ran — stop and report.
- `mergeStateStatus` is `CLEAN` or `UNSTABLE` (only non-required checks unhappy) → merge.
- `BEHIND` → the branch must be brought up to date first: `gh pr update-branch <n>`, then go back to §6 **once**. If it is still `BEHIND` after that, stop and report.
- `BLOCKED` (a required review or other protection is missing), `DIRTY` (conflicts) or anything else → stop and report the URL and the reason. Never `--admin`.

Merge with squash, the head pinned to the commit CI validated:

```bash
gh pr merge <n> --squash --match-head-commit <headRefOid> --subject "<PR title> (#<n>)" --body "<body or empty>"
```

Pass `--body ""` when the repo wants title-only squash commits; otherwise leave `--body` out so GitHub's default applies. Do not pass `--delete-branch`: §8 does the cleanup with its own checks.

If the merge is refused, stop and report GitHub's message. Do not retry with other flags.

## 8. Clean up

1. Confirm the merge: `gh pr view <n> --json state,mergedAt` must say `MERGED`. If not, stop — never delete a branch whose work has not landed.
2. Go back to the default branch and update it:

   ```bash
   git switch <default> && git pull --ff-only
   ```

   - In a **git worktree** where `<default>` is already checked out by another worktree, `git switch` refuses. Then run `git fetch origin && git switch --detach origin/<default>` and say so in the report.
   - If the pull is not a fast-forward, stop and report. Never rebase, reset or merge on your own.
3. Delete the work branch: `git branch -D <branch>` (`-D` because a squash merge makes `-d` refuse; the `MERGED` check above is the real safeguard). Then `git ls-remote --heads origin <branch>`; if it still exists, `git push origin --delete <branch>`. Finish with `git fetch --prune`.

Touch no branch other than this run's work branch, and never delete `<default>`.

## 9. Report

A few lines, in the language the repo asks for (§0). Write "skipped — <reason>" for any step that did not run, and on a stop say exactly where it stopped and what the user needs to decide.

```
Branch:  feature/savings-goal-progress (created from main, deleted after merge)
Commit:  feat(savings): show progress toward each goal
PR:      #271 — https://github.com/<owner>/<repo>/pull/271
CI:      7/7 checks passed
Merge:   squashed into main as "feat(savings): show progress toward each goal (#271)"
Now on:  main, up to date with origin
```
