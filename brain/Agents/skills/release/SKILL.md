---
name: release
description: Take Rift Builder from `dev` to production safely. Use when RJ says release, ship to production, go live, dev to main, or "is dev ready to release?". Three phases - `check` (read-only readiness report), `prep` (date the changelog and privacy notice on a release branch, open the dev → main PR for RJ), `after` (post-merge checks - origin/dev still there, deploy succeeded, Firestore rules). Never merges into main; only RJ does.
---

# /release — `dev` → `main`, the checklist that keeps biting us

Args: `check` (default), `prep`, or `after`. Run them in that order across a release.
RJ merges every PR this skill opens. The skill **never** merges into `main`, never pushes `dev`
or `main`, never force-pushes, never enables auto-merge.

Why this skill exists (each line is a past incident, keep the list current):
- PR #44 went to `main` by GitHub's default base and deployed production early → every PR here
  passes `--base` explicitly, and `baseRefName` is checked after creation.
- After release PR #122, GitHub deleted `origin/dev` → `after` checks it.
- Firestore rules are **not** deployed by the Actions workflow → `check` compares them, `after` offers the deploy.
- The Actions deploy fails on an undated changelog entry or "[set on release" in the privacy notice → `prep` dates them first.

## Phase `check` (read-only, safe anytime)
Run these and report a table: item | state | what to do.
1. `git fetch origin` then `git ls-remote --heads origin dev main`: both exist.
2. What would ship: `git log --oneline origin/main..origin/dev | wc -l` and
   `git diff --stat origin/main...origin/dev` trimmed to top-level areas (web/, services/, firestore.rules, brain/).
3. Open PRs into `dev`: `gh pr list --base dev --state open`. List them; anything RJ expects in this release must merge first.
4. Gates: in `brain/05-Handoffs/Handoff Board.md` `## Open`, every row with status `needs-RJ` or
   tagged gate (e.g. H-745, H-687) and every P1 row. Read only `## Open`.
   Also read the "Waiting on RJ" section of `brain/Current State.md` for anything marked "before the next release".
5. Release text, on `origin/dev`:
   `git show origin/dev:web/src/app/core/changelog/changelog.json` → any `"date": null`?
   Run `npm --prefix web run check:privacy-release` on a checkout of `origin/dev` (or grep the notice for `[set on release`).
   Either one undated = `prep` is needed (expected; `dev` keeps them undated on purpose).
6. Firestore rules: `git diff origin/main origin/dev -- firestore.rules firestore.indexes.json`.
   Non-empty = the rules must be deployed **before or right with** the hosting deploy (the new build may
   read/write paths the live rules deny). Say which.
7. Tests on `origin/dev` (in a temp worktree, `git worktree add <scratch>/rel origin/dev`, `npm ci` in `web/`):
   `npm run lint`, `npm test -- --watch=false`, `npm run build`. Rules tests (`npm run test:rules`) only
   if step 6 is non-empty; needs JDK 21 first on PATH. Remove the worktree after.
8. Verdict line: **READY**, **READY after prep**, or **NOT READY** (list the blockers).

## Phase `prep` (needs a READY or READY-after-prep `check` from this session)
1. Ask RJ once, in one message: the release date to write (default today), the changelog version
   label if the undated entry has none, and whether the open gates from `check` are cleared.
   Wait for his answer. His words are the decision; don't fill gates from inference.
2. Dispatch the `builder` agent (model `sonnet`) with this brief, nothing more:
   ```
   Release prep on a new branch loop/release-<YYYY-MM-DD> from origin/dev.
   Set the date of every changelog entry with "date": null in web/src/app/core/changelog/changelog.json
   to <date>, and replace the "[set on release" placeholders in the privacy notice (NOTICE_PATH in
   web/scripts/privacy-notice-checks.mjs) with <date> as SYNC-101 describes. Nothing else.
   Run npm run check:changelog-release, check:privacy-release, the release-state tests, lint and build.
   Commit, push, and open the PR with: gh pr create --base dev --title "Release <date>: date changelog and privacy notice".
   Then run gh pr view --json baseRefName and confirm it is dev. Return the PR link and the check results in 5 lines.
   ```
3. Tell RJ to merge that PR into `dev`. When he says it's merged, open the release PR:
   `gh pr create --base main --head dev --title "Release <date>" --body <body>`. Body: the `check` table,
   the commit count, the rules note from step 6, and this line in bold:
   **"Do not tick 'Delete branch' when merging — dev must stay."**
   Confirm `baseRefName` is `main` and `headRefName` is `dev`.
4. If step 6 found rule changes, say: rules deploy first. Ask RJ whether to run
   `firebase deploy --only firestore --project riftbound-deckbuilder` from the `dev` checkout now (it's
   additive only if the diff only adds; say which). Run it only on his yes.
5. Stop. RJ merges the release PR.

## Phase `after` (after RJ merged the release PR)
1. `git ls-remote --heads origin dev`. Missing → tell RJ and offer to restore it at its last sha
   (`git push origin <sha>:refs/heads/dev`, where `<sha>` is the PR's head sha, an ancestor of `main`).
   Push only on his yes.
2. Deploy: `gh run list --workflow firebase-hosting-deploy.yml --limit 1` → success? If it failed, show the failing step's log tail.
3. Live check (built-in browser or curl): https://riftbound-deckbuilder.web.app loads, `/changelog`
   shows the new date, `/privacy` shows the date, and the footer/app version is `web-prod-<7 hex of the merge>`.
4. Rules: if `check` step 6 had changes and they weren't deployed in `prep`, offer the deploy now (RJ's yes).
5. Record: append a short entry to `brain/06-Sessions/Session Log.md` (date, release PR link, merge sha,
   what shipped in one line, the checks above), update the "Released" line in `brain/Current State.md`,
   and commit on `dev` (brain-only changes may go straight to `dev`, RJ 2026-11-24). Brain files are
   CRLF and other sessions may have edits in them: stage only this skill's hunks. Don't push unless RJ asks.
6. Report to RJ in ≤8 lines: live version, dev branch state, rules, anything left.

## Rules
- Every outward step (deploys, pushes other than the skill's own `loop/release-*` branches, PRs into `main`) is
  named to RJ first and run only on his yes in this session.
- If an incident happens that this file doesn't cover, add it to the "Why this skill exists" list in the same release.
