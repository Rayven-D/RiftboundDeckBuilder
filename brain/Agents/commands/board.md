---
description: Run the closed development loop over the Handoff Board until it runs out of actionable items or hits the round cap
argument-hint: "[max rounds, default 5]"
---
Run the Rift Builder dev loop. Max rounds: $ARGUMENTS (default 5 if empty). To let Claude keep coming
back to the board on its own, run `/loop /board`.

This file is the procedure. `brain/07-Loop/Loop Protocol.md` holds the shared rules it uses: item
statuses, picking order, owners, gates and the git policy. If the two ever disagree, stop and tell RJ.

## Standing rules (RJ, to save usage)
- **One session, in order.** One group at a time, built and validated before the next. No parallel
  sessions, no orchestrator, no parallel subagents in separate worktrees.
- **One branch, one PR per run.** All work and bookkeeping goes on `loop/board-<YYYY-MM-DD-HHMM>`.
- **Group items** in the same area or dependency chain: one dispatch per owner, one `/validate <IDs>`.
  A round is one group.
- **Read light.** `brain/Current State.md`, the `## Open` section of the board, and a spec's Summary
  first. The full requirement only when the item needs it. Skip `brain/Archive/`.
- **Short briefs, short reports.** Give a subagent the item rows, links and Accept checks; it reads the
  files itself. Ask for at most 15 lines back: verdict, files changed, follow-ups filed.
- **`ui-engineer` only when needed:** new screens and big layout changes. Skip its brief and critique for
  small additions to screens it has already reviewed.
- Keep this context under about 600k tokens; compact there.

## Models
Pass `model` on every dispatch and say it in one line. Effort comes from each agent's own file.

| Model | Use for |
|---|---|
| Opus | Work on shared engines (`core/copies/`, `core/decks/`, `core/sync/`, legality), camera scan locking, Firestore rules, data migrations, behaviour that spans three or more specs, and any item that already failed validation once |
| Sonnet | Every other build, including mid-sized features with a clear spec; spec and research work |
| Haiku | Mechanical steps |

**Trial since 2026-12-24:** mid-sized builds on Sonnet, and `spec-writer` at high effort. After about 30
validations run `node brain/Agents/scripts/ledger-stats.js 2026-12-24` and tell RJ whether first-try passes
went up or down.

## 1. Preflight
1. Tracked files must have no uncommitted changes; if they do, stop and report (someone is working here).
   Leave untracked files alone and never stage them.
2. `git fetch origin`, switch to `dev`, `git merge --ff-only origin/dev`. If it can't fast-forward, stop and report.
3. `node brain/Agents/scripts/sync-agents.js --check`. If it reports differences, name them in the final
   report and carry on. Never overwrite either side by yourself.
4. Read Current State, the board's `## Open` section and `brain/07-Loop/Validation Checks.md`.
5. `git checkout -b loop/board-<YYYY-MM-DD-HHMM> dev`. If the board has `done` rows, trim them first
   (`node .claude/scripts/trim-board.js <repo root> "<date label>"`) and commit.

## 2. Each round
1. **Pick** the next group by the Loop Protocol's picking order. Items RJ named come first. Skip an item that
   already has an open PR (`gh pr list --base dev --state open`). A dependency is met when it is `done` on `dev`
   or passed earlier in this run. Mark the items `doing`.
2. **Dispatch** the owning agent. Only `builder` changes code; if a spec, research or design item turns out to
   need code, file a `builder` item. `spec-writer` has no shell, so when it returns run
   `node brain/Agents/scripts/precheck.js --fix-pins` yourself.
3. **Validate** with `/validate <IDs>`. It runs the pre-check first and sends its failures back to the author
   without using up a validator run. Never dispatch `validator` directly.
4. **PASS:** mark the items `done` with a link to the validation note and commit `"<IDs>: <summary>"`.
5. **FAIL:** put the group's work on a local branch `loop/<ID>-<slug>` as `"<ID>: WIP (validation failed)"`
   (no push, no PR) and take it off the run branch. On the run branch keep only the bookkeeping: attempts +1,
   status `todo` (`needs-RJ` after 3 attempts), and the validator's new rows. A retry starts from the WIP branch.
6. **Gates** park the item and the run carries on. Gate 5 ends the run at once (Loop Protocol, "Gates").

Stop when nothing is actionable, gate 5 is hit, or the round cap is reached.

## 3. Finish
1. Add a Session Log entry, update `brain/Current State.md`, run `trim-board.js`, and commit.
2. Run `/brain-upkeep` (it commits on this branch).
3. `git push -u origin <run branch>`, then `gh pr create --base dev --title "<all IDs>: <summary>"`. The body lists
   each item with what changed, its validation result and the follow-ups filed. Check `baseRefName` is `dev`.
4. If every path in `gh pr diff <n> --name-only` starts with `brain/`, merge it: `gh pr merge <n> --merge`, keep the
   branch, then fast-forward `dev`. Any other path: leave the PR for RJ. Never force a merge that fails.
5. Tell RJ: the PR link and whether it was merged, what got done, the gates parked (with links), and what's next.

If a push or a `gh` call fails, add a `needs-RJ` item with the error and carry on.

## Never
Commit to `dev`; push `dev` or `main`; merge into `main`; merge a PR that touches anything outside `brain/`;
enable auto-merge; force-push; rebase shared branches; delete unmerged branches; edit `.obsidian/`.
