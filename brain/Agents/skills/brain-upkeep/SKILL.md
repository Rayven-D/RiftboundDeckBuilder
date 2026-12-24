---
name: brain-upkeep
description: Keep the Rift Builder brain light - shrink `brain/Current State.md` back to one screen and move history out of it, keep only the latest 2 Session Log entries, and move old Validation Runs lines to the archive. Moves text, never deletes it. Runs on Haiku with a verification step. Use at the end of every /board run, or when RJ says tidy the brain, trim Current State, brain upkeep, or the brain is getting long.
---

# /brain-upkeep — move history out, keep the live notes short

Why: every agent reads `brain/Current State.md` first, every session. It is meant to be one screen
(Loop Protocol, "Keeping the brain light") and had grown to ~120 lines with 3,000+ character rows.
Every extra line costs tokens in every session.

The work is mechanical (cut, paste into the archive, write a one-line pointer), so it runs on
**Haiku**, and the caller checks it afterward with commands, not by rereading. Use **Sonnet** instead
(`--model sonnet`) only for the first pass on a note that has never been trimmed, or if Haiku failed the check once.

Args: optional `--model sonnet`. Optional `--dry-run` (report what would move, change nothing).

## Step 1 — snapshot (caller, cheap)
1. `git status --short brain/` — if `Current State.md`, `06-Sessions/Session Log.md` or
   `07-Loop/Validation Runs.md` have uncommitted edits from another session, stop and say so
   (don't mix someone else's hunks into this one).
2. `wc -l -c` on those three files. Record the numbers for the report.
3. `cp` each one to the scratchpad as `<name>.before.md`.

## Step 2 — dispatch (Agent tool, `subagent_type: "general-purpose"`, `model: "haiku"`)
Send this brief, filling in the path and the date only:

```
Brain upkeep for <absolute path of the repo root>, date <YYYY-MM-DD>. You MOVE text, you never delete it,
and you never change the meaning of a line you keep. Keep each file's line endings (brain files may be CRLF).

A. brain/Current State.md → target: at most ~60 lines, no line over ~400 characters.
   Keep these sections in this order: frontmatter (set updated: <date>), the "Read this first" quote,
   Product, Built, Specs, Waiting on RJ, Next for the loop, Biggest unknowns, Where things live.
   - Product: keep every current decision as one or two sentences each. Build-history detail (which H-item
     built it, which PR) moves out.
   - Built table: one row per area, the current state in ≤2 sentences. Past deploy history moves out.
   - Specs table: one row per spec: number, name link, CURRENT version and status, one short note.
     Version history (every "· 0.x (H-…)" chunk after the current one) moves out; the Spec Index has it.
   - Waiting on RJ: keep every item that is still open. MOVE OUT items that are struck through (~~…~~),
     marked resolved / answered / merged / released / done, or that point only to a finished run.
     If an item has both a finished part and an open part, keep only the open part, with its H-ID.
   - Next for the loop: keep only the newest run's paragraph (the first one under the heading). Older ones move out.
   - Biggest unknowns and Where things live: leave as they are.
   Everything you remove goes VERBATIM (whole original lines, unchanged) into
   brain/Archive/Current State History.md under a new heading "## Moved <date>" appended at the end.
   If that file does not exist, create it with frontmatter:
     ---
     tags: [archive]
     archived: true
     archived_on: <date>
     reason: history moved out of Current State by /brain-upkeep
     superseded_by: "[[Current State]]"
     ---
     # Current State History
   When you shorten a line, the ORIGINAL full line goes to the archive and the short version stays.
   Add one line at the end of "Where things live": History: [[Current State History]] (only if missing).

B. brain/06-Sessions/Session Log.md → keep the newest 2 run entries; move older entries verbatim to
   brain/Archive/Sessions/ (append to the newest existing file there, or follow the folder's naming).

C. brain/07-Loop/Validation Runs.md (if it exists) → keep the latest round; move older lines verbatim
   to brain/Archive/Validation/ the same way.

Do not touch any other file. Do not commit. Reply in ≤6 lines: lines before/after per file, and anything you were unsure about
(an item you could not tell was open or closed: you KEPT it).
```

With `--dry-run`, add to the brief: "Change nothing; list what you would move, one line each."

## Step 3 — verify (caller; every check is a command)
1. **Nothing lost:** every line removed from each note exists verbatim in an archive file:
   ```bash
   # grep -v '^--- ' (not '^-[^-]'): bullet lines show as "-- …" in the diff and must be checked too
   git diff -U0 -- "brain/Current State.md" | grep -v '^--- ' | grep '^-' | sed 's/^-//' | while IFS= read -r l; do
     [ -z "${l// }" ] && continue
     grep -qxF -- "$l" "brain/Archive/Current State History.md" || echo "MISSING: ${l:0:100}"
   done
   ```
   Same for the Session Log against `brain/Archive/Sessions/`, and Validation Runs against `brain/Archive/Validation/` (`grep -rqxF`).
2. **Open items kept:** every `H-NNN` in the old "Waiting on RJ" section whose board row in
   `## Open` is not `done` still appears in the new Current State:
   ```bash
   sed -n '/^## Waiting on RJ/,/^## /p' <scratchpad>/Current State.before.md | grep -o 'H-[0-9]\+' | sort -u | while read id; do
     grep -q "^| $id |" "brain/05-Handoffs/Handoff Board.md" && ! grep -q "^| $id |[^|]*|[^|]*| *done" "brain/05-Handoffs/Handoff Board.md" \
       && ! grep -q "$id" "brain/Current State.md" && echo "DROPPED OPEN: $id"
   done
   ```
3. **Shape:** `wc -l` of Current State ≤ ~70; `awk 'length > 600' "brain/Current State.md"` prints nothing;
   the section headings are all still there (`grep -c '^## '`).
   A MISSING line that is only a header the agent extended with a new archive link (e.g. "Older entries: …") is fine.
4. **Merged PRs:** for each "merge PR #N" left in Waiting on RJ, `gh pr view N --json state`; MERGED → move the
   item out (archive the original line), keeping any still-open part (a gate, a deploy) as its own short line.
5. Any MISSING or DROPPED OPEN → put those lines/items back yourself (copy from the `.before` file),
   rerun the checks, and note it. If more than ~5 fail, restore all three files from the `.before`
   copies and rerun Step 2 once with `model: "sonnet"`.

## Step 4 — commit and report
- Stage only the files this skill touched (the three notes and the archive files). Brain-only changes may be
  committed on the branch the caller is on (`/board`: the run's bookkeeping branch; by hand: `dev`, RJ 2026-11-24).
  Message: `Brain upkeep <date>: Current State <before>→<after> lines`. Don't push unless the caller's flow pushes.
- Report in ≤5 lines: lines/bytes before → after per file, what moved, any fix-ups from Step 3, model used.

## Rules
- Move, never delete. The archive keeps the original wording.
- Never rewrite a decision's meaning, a quote of RJ, or an H-ID while shortening.
- Unsure whether an item is closed → keep it.
- Never touches specs, the Handoff Board (that's `trim-board.js`), code, or `.obsidian/`.
