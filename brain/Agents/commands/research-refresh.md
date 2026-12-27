---
description: Manually trigger a Riftbound research refresh (bans, sets, rules errata, tournaments, meta) and feed changes into the loop
argument-hint: "[optional focus, e.g. 'bans' or 'Worlds results']"
---
Run a research refresh for Rift Builder. Focus: $ARGUMENTS (if empty, cover everything).

1. With no uncommitted changes to tracked files, fast-forward `dev` to `origin/dev`, then
   `git checkout -b research/refresh-<YYYY-MM-DD> dev`. Add one board row for the refresh (owner
   `researcher`, Accept: every changed fact has a source, tier, `as_of` and `status`).
2. Dispatch `riftbound-researcher` (Sonnet) in **refresh mode**. For each note in
   `brain/01-Research/Research Index.md`, it checks the sources for anything newer than the note's
   `as_of` date: ban or restriction changes, sets, rules or errata, tournament results and decklists,
   and meta shifts. It updates the notes and adds new Decklist notes.
3. Record each real change as a dated entry in `brain/01-Research/Change Feed.md`. If nothing changed, add
   one line there and no other board rows.
4. For each change that affects a spec, add a P1 board row for `spec-writer`, linking the change. A ban
   change also gets a P0 row for `validator` to re-run V-001 once the specs are updated.
5. Run `/validate <the refresh row's ID>`, fix what it finds, and commit.
6. Push the branch and open a PR into `dev`. If every path starts with `brain/`, merge it
   (`gh pr merge <n> --merge`, keep the branch) and fast-forward `dev`; otherwise leave it for RJ.
7. Report what changed and the board rows created, or "no changes since <date>". If rows were created and RJ is
   present, offer to run `/board`.
