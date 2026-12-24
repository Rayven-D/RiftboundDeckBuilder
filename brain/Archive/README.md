---
tags: [archive]
archived: true
---
# Archive

**Low priority. Agents skip this folder** unless a task needs history ("why was X decided", a regression). Nothing here is current; live notes win. Moves are done with `git mv`; nothing is deleted. Each note has `archived: true` frontmatter (`archived_on`, `reason`, `superseded_by` where one exists). Search with `-tag:#archive` to hide it.

## Map

| Folder / note | Holds | Dates | Size |
|---|---|---|---|
| `Board/` [[Completed Items Handoff Board]] (index) | Finished Handoff Board items, split into 12 pieces `Completed Items 01..12 <dates>`, each 36 to ~100 KB (01 and 02 are the old early tables); `/board` appends new moves under "Newest moves" in the index. Search by H-ID | 2026-11-23 to 2026-12-13 | ~800 KB |
| `Sessions/` | Older Session Log entries, 6 notes named `Session Log <first> to <last>` (entries are not strictly in date order; `/brain-upkeep` appends to the newest file, so its end date can lag) | 2026-11-23 to 2026-12-11 | ~210 KB |
| `Spec-Changelogs/` | `<Spec> changelog` per spec (moved out of the live spec; the long Summaries replaced on 2026-12-24 are here in full) | 2026-11 to 2026-12 | ~480 KB |
| `Spec-Changelogs/` [[Spec Index history]] (index) | Original Spec Index rows from 2026-12-10, 3 parts by SPEC id | 2026-12-10 | 150 KB |
| `Validation/` | Old Validation Runs rounds (3 notes at the top), plus 252 finished `Validation H-...` notes (every H-ID `done`, nothing open cites them), moved from `07-Loop/` on 2026-12-13 under their own names, in 7 date folders: `2026-11-23 to 2026-11-24` (27), `2026-11-25` (49), `2026-11-26` (36), `2026-11-27 to 2026-11-30` (28), `2026-12-01 to 2026-12-03` (37), `2026-12-04 to 2026-12-09` (44), `2026-12-10` (34), `2026-12-11 to 2026-12-17` (22, moved 2026-12-24). Retired lessons: [[Validator Lessons retired]]. Folder = the note's date; find by H-ID with search. `/validate` writes new notes to `07-Loop/`; the curator moves them here once done | 2026-11-23 to 2026-12-10 | ~1.7 MB |
| [[Current State History]] | Sections moved out of Current State | 2026-12-01 to 2026-12-10 | 75 KB |
| `Research/` | [[Meta Overview]] (meta context only, not used by the app) | 2026-11-23 | 5 KB |
| `UI/` [[Archived UI notes]] (index) | 26 finished UI briefs, directions, build notes and reviews | 2026-11-24 to 2026-12-04 | ~410 KB |
| `UI Sweep/` | UI sweeps of 2026-12-09 (two), 12-11 and 12-12 | 2026-12-09 to 2026-12-12 | ~130 KB |
| `Services/` | 8 finished build notes and [[API Contracts changelog]] | 2026-11-25 to 2026-12-23 | ~100 KB |

Pieces stay under ~100 KB so a single open is cheap. Index notes keep their old names, so older links still resolve.

## Rules
- What goes here: old session entries, finished board items, old validation runs, spec changelogs, superseded research, finished UI briefs.
- Moving a note in: `git mv`, add the frontmatter above, then fix every live link to it.
- Shortened live lines keep their original under `### Original wording <date>` in the note's changelog.
