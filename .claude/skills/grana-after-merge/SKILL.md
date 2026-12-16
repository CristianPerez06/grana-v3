---
name: grana-after-merge
description: Clean up after a pull request was merged — switch to the default branch, pull it, and delete the work branch that was merged. Use when the user says the PR was merged ("PR mergeado", "ya mergeé", "limpiá la rama") or asks to go back to the default branch and delete the work branch.
user_invocable: true
allowed-tools: Bash
---

# After merge

The user merged the current branch's pull request. Bring the local clone back to the default branch, up to date, and delete the branch that was merged — locally, and on the remote if GitHub did not already do it.

Do not ask for confirmation between steps — the user invoked this to stop being asked. **The checks below are what make that safe**: every one of them has to pass before anything is deleted. If one fails, stop and say why; never work around it.

## 1. Snapshot (run in parallel)

```bash
git rev-parse --abbrev-ref HEAD
git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null
git status --short
```

**Default branch** = the `symbolic-ref` output with `origin/` stripped. If that fails, use `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`. Never assume `main` without checking.

**Work branch** = the current branch. If the current branch already *is* the default branch, there is no branch to delete from context: pull the default branch (step 3), say that, and stop. Do not guess which other branch was meant.

**Stop and tell the user** — do nothing else — if:
- `HEAD` is detached, or a rebase, merge or cherry-pick is in progress.
- There are uncommitted changes (`git status --short` is not empty). Switching would carry them onto the default branch, and deleting the branch could be the last place they make sense. List them and let the user decide.

## 2. Confirm the merge actually happened

```bash
gh pr list --head <work-branch> --state all --json number,state,mergedAt,url
```

- Exactly one PR in state `MERGED` → continue. Keep its number and URL for the report.
- Open, closed without merge, or no PR at all → **stop**. Report what was found. The user's word that it was merged is not enough to delete a branch: a branch whose PR was closed unmerged is the only copy of that work.

## 3. Switch and pull

```bash
git switch <default>
git pull --ff-only
```

If the pull is not a fast-forward, stop and report — the local default branch has commits of its own. Do not rebase, reset or merge on your own.

## 4. Check the branch's content is on the default branch

This repo squash-merges pull requests, so the branch's commits are never ancestors of the default branch and `git branch -d` always refuses. Check the **content** instead: every file the branch changed must read the same on the default branch.

```bash
FILES=$(git diff --name-only <default>...<work-branch>)   # files the branch changed since it forked
git diff --quiet <work-branch> <default> -- $FILES && echo same
```

The three-dot form compares against the fork point (`git merge-base`), which the squash merge does not move, so it lists only what the branch itself changed.

- `same` → safe to delete.
- Anything else → **stop**. List the files that differ. Usually it means commits were pushed to the branch after the merge, and they would be lost. Let the user decide.

A file deleted on the branch and also absent on the default branch counts as the same.

## 5. Delete the branch

```bash
git branch -D <work-branch>     # -D because squash merge makes -d refuse; step 4 is the real check
git ls-remote --heads origin <work-branch>
```

If the remote branch still exists, delete it with `git push origin --delete <work-branch>`. Then `git fetch --prune` so stale remote refs go away.

Never delete the default branch, and never touch any branch other than the work branch — other local branches stay as they are, even if they look old.

## 6. Report

In Spanish (AGENTS.md § Talking to the user), a few lines:

```
Rama actual:  <rama por defecto>, al día con el remoto (último commit: feat(accounts): … (#259))
Borrada:      feature/256-… (local; en el remoto ya la había borrado GitHub)
PR:           #259, mergeado
```

Write "salteado — <motivo>" for any step that did not run. If the PR closed an issue, do not check or move the board — `ticket-to-done` does that on merge.
