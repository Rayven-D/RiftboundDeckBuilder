---
name: validate
description: Validate one or more finished Rift Builder board items with the validator agent, the standard way, and let the validator learn from its own results. Use whenever an item (or a group of items) is built and needs its Accept check run — from /board, an operator sub-session, or by hand ("/validate H-724", "validate H-727 H-749"). Writes the validation note, the ledger line, files failures as board rows, and updates the validator's lessons checklist.
---

# /validate — run the validator, and let it improve itself

Args: one or more board IDs (`H-724` or `H-728 H-729`). Optional `--model opus|sonnet`.
Items given together are validated **together** in one pass (usage-saving: bulk validation).

It edits only these files (plus board rows and the validation note):
- `brain/07-Loop/Validator Lessons.md` — the checklist the validator reads **before** every check.
- `brain/07-Loop/Validator Ledger.md` — one line per validation (the memory it learns from).
- this `SKILL.md`.
It never edits other agents' prompts, `board.md`, the Loop Protocol, specs or code.

## Step 1 — gather (in this context, keep it small)
1. For each ID, read its row in `brain/05-Handoffs/Handoff Board.md` (`## Open`): Owner, Request, **Accept**, Tries, Link.
2. `git diff dev...HEAD --stat` (or `git status --short` if nothing is committed yet) to see what changed.
3. Pick the model: **Sonnet** by default. **Opus** when the change touches shared engines
   (`web/src/app/core/copies/`, `core/decks/`, `core/sync/`, the legality engine), Firestore rules,
   a data migration, or the item already failed validation once. `--model` overrides. Say the choice in one line.

4. **Shorter check (the default, RJ 2026-12-15).** Find the builder's last full browser-test run:
   commit, command, pass and fail counts, and saved output. If it passed and no code, tests, config or
   packages changed since, put it in the brief so the validator reuses it instead of repeating it. If
   there is no such run, write "none" and the validator runs the full set. Both AC 61 wrong-card batches
   for camera scan changes always stay in the validator's own run.

## Step 2 — pre-check (always, before any validator run)
`node brain/Agents/scripts/precheck.js <IDs>` from the checkout under test (`--base <ref>` if the item branch does
not start from `origin/dev`). It checks version pins, Spec Index cells, links, bracket balance, test names, altered
quotes, rewritten changelog lines and rewritten pictures.
- **FAIL:** don't dispatch the validator. Outdated pins: rerun with `--fix-pins`. Anything else goes back to the
  author in one message with the FAIL lines, then rerun. After two rounds that still fail, dispatch anyway and say so.
  A pre-check failure is not a validation: no ledger line, no Tries +1.
- **WARN:** the author fixes it or gives a one-line reason. Put the open WARN lines and reasons in the brief.
- **CHECK:** a bumped spec has readers. Put the line in the brief; the validator rereads those claims.

## Step 3 — dispatch the `validator` agent
Use the Agent tool, `subagent_type: "validator"`, with the chosen `model`, and this brief (fill in the blanks, nothing else):

```
Validate <IDs> on branch <branch>. Rows (Accept is the definition of done):
<the rows' ID | Owner | Accept | Link, one per line>
Changed files: <the --stat lines, trimmed to paths>
Builder's full browser-test run: <commit | command | passed/failed | output path, or "none">.
Reuse it only under the conditions in step 3 of your procedure; otherwise run the full set yourself.
Pre-check: PASS. Open WARN and CHECK lines, with the author's reason: <lines, or "none">.
Don't redo what the pre-check covers. Spend the time on behaviour, meaning and the Accept check.

FIRST read brain/07-Loop/Validator Lessons.md and apply every active lesson whose scope matches
these changes, in addition to your normal procedure (.claude/agents/validator.md) and the active
checks in brain/07-Loop/Validation Checks.md that are in scope.

Write the result to brain/07-Loop/Validation <IDs>.md (append "## Retry N" if it exists).
File every failure as a board row as your procedure says.

Return at most 15 lines, in this exact shape:
VERDICT: PASS | FAIL
CHECKS: <checks run, with counts; mark any reused builder run "reused from the builder (<commit>)">
FAILURES: <one per line: category | check | expected vs actual>   (or "none")
NOTES: <non-failures worth knowing, one per line>   (or "none")
LESSONS-USED: <lesson IDs that caught something, or "none">
MISSED: <anything you think a lesson should have told you earlier, or "none">
ROWS: <new board row IDs, or "none">
```

Failure **categories** (use exactly one per failure; add a new one only if none fits, and say so):
`spec-drift` (code/spec/AC disagree) · `pins` (Spec Index / Depends-on / version pins stale) ·
`traceability` (an AC or requirement ID has no test named for it) · `test-fail` (lint, build, unit,
rules or e2e red) · `runtime` (console error, NG0xxx, unhandled rejection) · `strings` (user-facing
text differs from the spec) · `a11y` · `docs` (V-009 hygiene, links, frontmatter, changelog) ·
`over-claim` (a default written as RJ's decision, or research claimed without a source) ·
`scope` (work outside the item, or a required part missing) · `env` (tool/env problem, e.g. Java 17 on PATH).

## Step 4 — record (the ledger)
**Runs side by side (an orchestrator is running):** don't write the Ledger or Lessons files yourself. Send the lines of steps 4 and 5 to the
bookkeeper session, which is their only writer then.

Append one line per item to `brain/07-Loop/Validator Ledger.md` (CRLF file; keep its table):
`| <date> | <ID> | <owner> | <validator model>, by <author model> | PASS/FAIL | try <n> | <categories, comma-separated or —> | <lessons that caught something or —> |`

## Step 5 — learn (the lessons checklist)
Read the ledger's **last 30 lines** (not the whole file) and the current Lessons file, then:
1. **New lesson:** a failure category that appears in **2 or more items** in those lines, *with the
   same concrete cause*, and no active lesson covers it → add a lesson (`L-NNN`, next free number):
   one imperative sentence the validator can act on ("Check the Spec Index pins for every spec
   whose version the diff bumps"), its scope (which changes it applies to), `added <date>`,
   `evidence: <IDs>`. Also take any `MISSED:` line that names a concrete check and add it as a
   lesson straight away (evidence: that item).
   **A check a script can make is not a lesson:** file a P2 `builder` row to add it to
   `brain/Agents/scripts/precheck.js`, with the failing example as its Accept.
2. **Reinforce:** each lesson in `LESSONS-USED` gets `last-hit <date>` and `hits +1`.
3. **Retire:** an active lesson with no hit in its last **15 ledger items** since it was added
   is retired (rule 5). Keep at most **15 active lessons**; past
   that, retire the one with the oldest `last-hit` first.
4. **Upstream proposal:** a category with **3 or more** failures in the last 30 lines that a
   lesson only *catches* (builders keep making it) → the real fix is upstream. File one
   `needs-RJ` row on the Handoff Board (owner `RJ`, from `validator (/validate)`): what keeps
   failing, the evidence IDs, and the exact sentence proposed for `.claude/agents/<agent>.md` or
   `board.md`. Note it in the lesson as `proposed: H-NNN` and don't file it again.
   Never edit those files yourself.
5. Keep it short: one lesson is at most 600 characters, evidence is IDs only, and a new case rewrites the sentence
   instead of adding another. Retired lessons go to `brain/Archive/Validation/Validator Lessons retired.md`, one line each.

## Step 6 — report
Return to the caller in ≤10 lines: verdict per item, validation note link, new board rows,
lessons added / retired / proposed. Then the caller (board / operator sub-session) commits as it
normally does — include the Ledger and Lessons files in that commit; stage only those and its own files.

## Rules
- The validator still runs checks for real; a lesson adds checks, never skips one. The only result it may
  reuse is the builder's full browser-test run on unchanged code (Step 1.4).
- A lesson is a check, not an opinion: if it can't be verified by a command or a precise read, don't add it.
- On FAIL the skill does not fix anything; the caller fixes and calls `/validate` again (Tries +1).
