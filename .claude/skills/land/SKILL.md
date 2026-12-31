---
name: land
description: "Land a PR end to end: merge, then clean up everything that is safe to remove. Asks once, on the plan."
argument-hint: "[PR numbers; default: the current branch's PR]"
disable-model-invocation: true
---

Land the PRs: **merged** and **clean**, and say plainly what is not **live**. Run from the main checkout.

The user's yes to the plan in step 1 covers every merge and removal the plan names. Ask again only for something it does not name: a conflict, a force-push, a failed step, a new thing to delete.

## 1. Plan

Read only. Run `git fetch --prune`, then work out:

- **Merge**: each PR, its merge state, and the order (stacks bottom-up).
- **Migrate**: new files under `packages/db` migrations in the PRs. Applying one to a real database needs the owner's approval (`docs/standards/database.md` 1.7), so name each.
- **Deploy**: which apps the PRs change. The repo has no deploy script and records no live commit: ask the user how and whether to deploy, and never guess a command. For a contracts change, take the order from `docs/standards/contracts.md` section 4.
- **Clean**: every candidate from step 3, by name.

Show the plan with what will stay undone and why, then wait for the yes.

Done when every PR, migration, app and cleanup candidate is marked do or skip.

## 2. Merge

A PR already `MERGED` is done: `gh pr view <n> --json state -q .state`.

Squash only. `main` requires the `check` job. Read `gh pr view <n> --json mergeStateStatus,baseRefName`, then branch on it:

- `CLEAN`: `gh pr merge <n> --squash --delete-branch`. Its failure to delete the local branch is expected while a worktree holds it.
- `BLOCKED` or `UNSTABLE`: `gh pr checks <n> --watch`, then read the state again. A failed check stops the run.
- `BEHIND`: `gh pr update-branch <n>`, `sleep 20` (a fresh push has no run yet), `gh pr checks <n> --watch`, then merge.
- `DIRTY`: a conflict, or a stacked PR whose base was squash-merged. Show the files and ask the user before resolving or force-pushing.
- `UNKNOWN`: GitHub is still calculating. Wait a few seconds and read it again.

Never `--admin`.

Done when every planned PR reads `MERGED`. Otherwise report which check or conflict stopped it and stop.

## 3. Clean

Take each landed PR through the first two headings, then sweep once.

### Its worktree

A dev server started inside the worktree keeps recreating `node_modules/.vite` there after the removal. Find it first: `lsof -nP -iTCP -sTCP:LISTEN` and `lsof -p <pid> | grep cwd`. A process whose `cwd` is inside the worktree may be the user's, so ask before `kill <pid>`.

`git worktree remove .claude/worktrees/<name>`. Git refuses a worktree with uncommitted edits: report them and leave it.

Done when `git worktree list` no longer shows it.

### Its local branch

Another session may work in the main checkout. Run `git branch --show-current` and `git status --short` there first:

- `main`, and no edit to a file the PR touched: `git pull --ff-only`.
- `main`, with an edit to such a file: list the files and ask the user before restoring any.
- Another branch: leave it checked out, run `git fetch` only, and report that local `main` is behind.

Then `git branch -D <branch>`. A squash merge leaves the branch commits outside `main`, so `-d` always refuses; the `MERGED` state is the safety check.

Done when `git branch --list <branch>` prints nothing, and uncommitted edits in the main checkout are as they were.

### Sweep

- **Worktrees**: remove the clean ones under `.claude/worktrees/` whose PR is merged.
- **Local branches**: delete one whose tip is in `origin/main`, or equals the `headRefOid` of a merged PR. Any other tip may hold unpushed work: list it.
- **Issues**: close the ones the PRs resolved.
- **Memory**: drop what is no longer true.

Keep a worktree that is dirty, detached, outside `.claude/worktrees/` or in use by a running process, and untracked files in the main checkout.

Done when every candidate is removed or listed with the reason it stayed.

## Report

**Merged**, **Clean**, then **Left for you**: each thing not deployed, not migrated or kept, with its reason.
