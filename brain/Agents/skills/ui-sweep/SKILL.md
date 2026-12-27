---
name: ui-sweep
description: Full hands-on UI test of Rift Builder at desktop and phone sizes. Walks every page, every element and every scenario (states, keyboard, empty, error, offline, long content, signed out, both themes) against the specs, the UI briefs and Design Direction, and judges styling and UX. Runs the `ui-tester` agent area by area on the Firebase emulators with throwaway accounts, writes a dated sweep report in `brain/07-Loop/UI Sweep/`, keeps the element inventory current, and files board rows for what it finds. Use when RJ says ui sweep, test the whole UI, run through the UI, check every page, or after a major UI change. Manual only; never from /board.
---

# /ui-sweep: test the whole UI, mobile and desktop

Args (all optional, any order):
- area keys (`home collection decks editor wishlist friends shell`) → only those areas. None → all.
- `changed` → only the areas whose files changed since the last sweep's commit (Coverage.md `last swept` per area).
- `--full` → also 1024 and 768 wide.
- `--model sonnet` → run `ui-tester` on Sonnet (default **Opus**: the UX judgement is the point; RJ runs this rarely).
- `--no-board` → write the report, file no board rows.

Say the plan in one line (areas, sizes, model) and start. **Never run this from `/board`.**

Files this skill owns: this folder (`SKILL.md`, `checks.md`, `setup.md`),
`.claude/agents/ui-tester.md`, and `brain/07-Loop/UI Sweep/` (`Coverage.md`, the reports).
Brain notes are **CRLF**: match `\r?\n`, write `\r\n`, and check edits landed.

## Areas (run in this order; `shell` is last because it deletes account C)
| Key | Area | Routes and surfaces | Accounts |
|---|---|---|---|
| `home` | Home and public pages | `/`, `/tournaments`, `/changelog`, `/privacy`, unknown route → `/` | signed out, A |
| `collection` | Collection | `/collection`: tiles, search and filters, folders, tags, card dialog and sheet, Add to your collection (import), Load test data, export, Card Inbox | A, C |
| `decks` | Decks | `/decks`, `/decks/:id`, `/decks/:id/history`: ownership view, stats, locks, Card / List, Missing, Add to wishlist | A, C |
| `editor` | Deck editor and import | `/decks/new`, `/decks/:id/edit`, Import deck, unsaved-changes guard | A |
| `wishlist` | Wishlist | `/wishlist` | A, C |
| `friends` | Friends and trades | `/friends`, `/friends/trades`, `/friends/trades/new`, `…/:tradeId`, `…/:tradeId/counter`, `/friends/:uid/collection`, `/decks`, `/decks/:deckId`, `/wishlist` | A, B |
| `shell` | App shell and account | sidebar, breadcrumbs, phone bottom tab bar, account menu (Change username, Theme, Sign out, Delete account and data), sign-in dialog and banner, notices over dialogs, footer | A, B, C, signed out |

`/styleguide` is dev-only and not swept.

## Step 1: prepare (main context, keep it small)
1. **Sweep the latest `origin/dev`, in its own worktree** (lesson of 2026-12-09: the main checkout's
   `dev` was 153 commits behind and another session switched its branch mid-run, so the first
   sweep tested stale code). `git fetch origin dev`, then make or reset the sweep worktree:
   `git worktree add -b loop/ui-sweep-<date> .claude/worktrees/ui-sweep origin/dev` (exists already →
   `git -C .claude/worktrees/ui-sweep checkout -B loop/ui-sweep-<date> origin/dev`), then `npm ci` in its `web/`
   and `functions/` when `package-lock.json` changed or `node_modules` is missing. The
   `ui-sweep-*` servers in `.claude/launch.json` run from that worktree. Sha under test =
   `git -C .claude/worktrees/ui-sweep rev-parse --short HEAD`. Only if RJ names a branch (e.g. a
   PR's `loop/…` branch with unmerged UI work) check that out in the worktree instead.
   **All brain output (report, area notes, Coverage, board rows, Session Log, evidence
   screenshots) is written in the worktree too**, so it starts from the current board and
   `next_id`. Brief `ui-tester` to read and write only inside the worktree. Board IDs: check
   `git grep "H-<n>\b" origin/dev` is empty for each ID you take (some ranges are reserved).
2. Date = today (`YYYY-MM-DD`). Run folder for screenshots: `.claude/screenshots/ui-sweep-<date>/`
   (git-ignored). Report: `brain/07-Loop/UI Sweep/Sweep <date>.md`; area notes:
   `brain/07-Loop/UI Sweep/<date>/<Area>.md`. If today's report exists, suffix `-2`.
3. Read `brain/07-Loop/UI Sweep/Coverage.md` **headers and status lines only** (grep `^## \|^status:\|^last`).
   For `changed`: `git diff --stat <area's last-swept sha>..HEAD -- web/src` and map paths to areas
   (the Files line of each Coverage section).

## Step 2: inventory (only areas marked `inventory: not built`, or whose files changed since `inventoried`)
For each such area, dispatch `general-purpose` on **Sonnet** (read-only, so up to 3 may run at once) with:

```
Build the UI inventory for the Rift Builder area "<Area>" (routes: <routes>). Read-only.
Read: the area's section in brain/07-Loop/UI Sweep/Coverage.md (specs, briefs, files listed there);
the Summary + requirement lines of those specs; the Angular templates and component .ts files of the
area under web/src/app (and the shared components they use); the briefs only for states and copy.
Return ONLY a markdown section body (no heading), max ~120 lines, in this shape:
Files: <folders / components>
### <route or surface>
| Element | Scenarios to test | Requirements / source |
|---|---|---|
One row per user-facing element (button, link, input, menu, tab, toggle, chip, tile, dialog, sheet,
notice, empty / error / loading block, scroll region). Scenarios from: default, hover, focus, keyboard,
pressed/selected, disabled, loading, empty, error, offline, undo, cancel/escape, long text, many items,
signed out, deep link, phone-only, desktop-only. Requirements: IDs (e.g. OWN-110) and exact strings
the spec fixes. Mark anything the spec leaves open "(open)".
```

Write each returned body into its Coverage section, set `inventory: built <date> @ <sha>`.

## Step 3: servers and accounts
Follow `.claude/skills/ui-sweep/setup.md`: start `ui-sweep-emulators`, then `ui-sweep-web`;
make accounts C, B, A with the Playwright tools (load them with ToolSearch
`select:mcp__plugin_playwright_playwright__browser_run_code_unsafe,…_navigate,…_snapshot,…_resize`).
Write the accounts (emails, usernames, uids), the sha and the servers into the report's
**Run** section now, so a crash still leaves a record.

## Step 4: sweep each area, one at a time (they share one browser)
For each area in order, dispatch `ui-tester` (model per args) with this brief, nothing more:

```
Sweep area "<Area>" (key <key>) of Rift Builder.
Base URL: http://localhost:4330 (emulators build). The browser is signed in as A.
Accounts: <table from the report: A, B, C with email, username, uid; signed out>. Sign-in snippet and
account rules: .claude/skills/ui-sweep/setup.md. <only for shell:> Delete account C last; you may
change B's username to a 20-character one.
Sizes: 1440x900 and 390x844<, plus 1024x768 and 768x1024 (--full)>; the other theme; reduced motion.
Inventory: brain/07-Loop/UI Sweep/Coverage.md, section "<Area>". Method: .claude/skills/ui-sweep/checks.md.
Write your note to: brain/07-Loop/UI Sweep/<date>/<Area>.md
Screenshots to: .claude/screenshots/ui-sweep-<date>/
Commit under test: <sha> on <branch>.
Leave the browser signed in as A at 1440x900 in the default theme when you finish.
```

Read only its ≤20-line return, not the note. If it was blocked (server down, sign-in changed),
fix the environment and re-run that area once; otherwise go on to the next area.

## Step 5: compile the report
1. For each area note: read its **Findings** table, **Inventory additions** and **Could not test**.
2. Merge Inventory additions into Coverage.md (dedupe), set the section's `last swept <date> @ <sha>`.
3. Copy only the screenshots named by **P1 and P2** findings into
   `brain/04-UI/screenshots/sweep-<date>/` (committed evidence); the rest stay in `.claude/`.
4. Write `Sweep <date>.md`:

```
---
tags: [loop, ui-sweep]
date: <date>
commit: <sha>
---
# UI Sweep <date>
## Run
<branch, sha, areas, sizes, themes, model, accounts (emails/uids), servers, duration>
## Result
| Area | P1 | P2 | P3 | Elements | Scenarios | Note |
## P1 findings
<one line each: area · route · viewport · what · board row>
## Patterns
<the same problem in 2+ areas, e.g. one control style that fails contrast everywhere: one root cause, one row>
## Could not test
## Board rows filed
```

## Step 6: file board rows (skip with `--no-board`)
Board: `brain/05-Handoffs/Handoff Board.md`, `## Open`, columns
`| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |`.
1. **Dedupe:** for each finding, grep the Open section for the route / element / string. An open row
   that covers it → add "seen again in UI Sweep <date>" to that row's Link instead of a new row.
2. **Group:** a Pattern is one row. P3 findings: one row per area ("UI Sweep <date> polish: <Area>",
   listing them).
3. **Owner:** `builder` for broken, runtime, layout, a11y, style, strings, spec-drift; `spec-writer`
   for spec-gap; `ui-engineer` for `ux` findings that need a design decision (spec and UX disagree,
   or no brief covers it); `RJ` only to choose between options the finding lists.
4. **Pri:** P1 → P1, P2 → P2, P3 → P3. From: `ui-sweep <date>`. Status `todo`. Link: the area note.
   Request: what, where, why (user impact). Accept: how a validator sees it fixed
   ("at 390×844 `/decks` has no horizontal scroll; probe horizontalOverflow = 0").
5. **IDs:** read `next_id`, re-check `origin/dev`'s board for higher IDs, take the range, bump `next_id`.
6. **More than 30 new rows?** File the P1 rows and the Patterns, then stop and ask RJ before filing the rest
   (give the counts per area); the report already lists them.

## Step 7: clean up and record
1. `preview_stop` the servers you started (not another session's emulators); close the Playwright browser.
   The emulators hold no exported data, so the accounts vanish with them.
2. Add a short entry to `brain/06-Sessions/Session Log.md` (newest first, under the intro; what was
   swept, counts, report link).
3. Commit in the worktree on `loop/ui-sweep-<date>` (brain-only). Don't push without RJ's OK; with
   it, push and open a PR into **`dev`** (never `main`). A brain-only PR may be merged by `/board`.
4. Report to RJ in ≤12 lines: areas and sizes swept, P1 / P2 / P3 counts, the P1s one line each, the
   patterns, rows filed (ID range) or waiting for his OK, what could not be tested, the report link.

## Rules
- `ui-tester` writes no code and no board rows; this skill files the rows; `builder` fixes them through
  the normal loop (`/board`, then `/validate`).
- Emulators and `@example.test` accounts only. Never point the sweep at production or a real account.
- A finding without a screenshot or exact steps is dropped from the board (it stays in the note).
- When the setup snippets stop matching the UI, update `setup.md` in the same run and say so.
