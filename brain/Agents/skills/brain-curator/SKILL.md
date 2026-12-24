---
name: brain-curator
description: Run the brain-curator agent on one area of the Rift Builder brain (the Obsidian vault in `brain/`) - debloat, split oversized notes, move history to `brain/Archive/`, normalize names, fix links. Moves and restructures, never deletes or changes meaning. Use when RJ types /brain-curator, or says clean up the brain, debloat, curate the archive, or restructure an area of the brain. Not for the end-of-run Current State trim (that is /brain-upkeep).
---

# /brain-curator: tidy one area of the brain

Args: `<area>`, a folder or note under `brain/` (for example `Archive`, `02-Specs`, `04-UI`,
`07-Loop/UI Sweep`). Optional `--dry-run`: report what would move and change nothing.
If no area is given, ask RJ which one. Do one area per run (CLAUDE.md).

## Step 1: snapshot (you, cheap)
1. `git status --short brain/`: list any files with uncommitted edits. The curator must skip them,
   so pass the list on.
2. Size up the area: file count, total size, and the 10 largest files (`find` + `du`/`wc -c`).
   Count the live notes outside the area that link into it (`grep -rl "<area>/" brain --include=*.md`).
   Record the numbers for the report.

## Step 2: dispatch (Agent tool, `subagent_type: "brain-curator"`)
The brief must include:
- The area, today's date, and "work on the current checkout; do NOT commit, push or branch".
- The snapshot numbers and the largest files from Step 1, plus the list of files to skip.
- The goal: make the area easy to navigate and cheap to open. Split oversized files into chunks
  that are reasonable to open (keep an index note at the old path, or update every inbound link),
  normalize names and date ranges, make sure archive notes have `archived: true`, keep a
  one-screen README or map where the area has one, and fix every broken link.
- "Flag true duplication for RJ; don't remove it."
- "Brain files are CRLF, so preserve that. For big splits, use a script and check that the pieces add
  up to the original."
- If `--dry-run`: "Report the plan only; change no files."
- Ask it to report: old → new moves, before/after file count and largest file, the links it
  updated, the duplicates it flagged, and what it skipped and why.

## Step 3: verify (you, with commands, without rereading the notes)
1. `git status --short brain/` and `git diff --stat brain/`: only expected files changed.
2. No broken links: for every renamed or removed path, `grep -rn "\[\[<old name>" brain` returns nothing.
3. Content kept: for each split, total lines of the pieces ≥ the original's lines
   (compare against `git show HEAD:<path> | wc -l`).
4. `file` on a few changed notes shows CRLF line endings were kept.
If a check fails, send the curator the failure (SendMessage) once. If it fails again, report it to
RJ instead of looping.

## Step 4: report to RJ
Give before and after numbers, what moved, the flagged duplicates and anything skipped. Don't commit
until RJ says so. Once he does, a brain-only change commits straight to `dev`, staging only
the curator's files (see memory: brain md commits to dev).
