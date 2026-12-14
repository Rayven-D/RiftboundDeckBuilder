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
| `Spec-Changelogs/` | `<Spec> changelog` per spec (moved out of the live spec) | 2026-11 to 2026-12 | ~480 KB |
| `Spec-Changelogs/` [[Spec Index history]] (index) | Original Spec Index rows from 2026-12-10, 3 parts by SPEC id | 2026-12-10 | 150 KB |
| `Validation/` | Old Validation Runs rounds (3 notes) | 2026-11-23 to 2026-11-30 | ~90 KB |
| [[Current State History]] | Sections moved out of Current State | 2026-12-01 to 2026-12-10 | 75 KB |
| `Research/` | [[Meta Overview]] (meta context only, not used by the app) | 2026-11-23 | 5 KB |

Pieces stay under ~100 KB so a single open is cheap. Index notes keep their old names, so older links still resolve.

## Rules
- What goes here: old session entries, finished board items, old validation runs, spec changelogs, superseded research, finished UI briefs.
- Moving a note in: `git mv`, add the frontmatter above, then fix every live link to it.
- Shortened live lines keep their original under `### Original wording <date>` in the note's changelog.
