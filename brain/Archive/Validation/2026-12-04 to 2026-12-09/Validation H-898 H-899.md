---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-898 H-899

2026-12-06 · H-898, H-899 · PASS · V-009, L-001, L-003, L-004, L-011, L-008, as-built check vs code · failures: none

## Checks
- As built (H-898): IMP-028 text matches `import-dialog.ts` (`pickHeading`, `pickNote`, `pickAll`, `bestMatch`, `leaveOut`, `more`, `nothingYet`), `collection-commit.ts` (`fuzzy` message, `pickAllPreselected` keeps picks, adds only unpicked), `fuzzy-match.ts` (OSA Damerau-Levenshtein, MIN_SIMILARITY 0.60, MAX_SUGGESTIONS 3, PRESELECT_LEAD 0.05, lead counted before the cap). `canPickAll` hides the button when none is left. PASS.
- Tagging (L-011): every item is *default, proposed*, "not RJ's words"; the Open question lists all 7 for RJ; no RJ label on them. PASS.
- H-899: IMP-067 has wording, place and the DECK-015 cross-reference; AC 32 line 3 updated; builder row H-930 filed. `VARIANT_UNMAPPED` text is not in `web/src/app` yet, which the spec and H-930 say (proposal, not built). PASS.
- L-001/L-004: SPEC-003 0.20 is in Spec Index and in the Depends-on pins of SPEC-010, SPEC-007, SPEC-015, SPEC-013, SPEC-019, SPEC-016; the remaining 0.19.x mentions are changelog history. PASS.
- V-009: spec has numbered requirements and ACs; changed wikilinks resolve; changelog dated. PASS.

## Notes
- Current State.md still says 0.19.4 (orchestrator updates at run end).
- H-930 is P3 and overlaps H-057 (blocked on H-020), as the row says.
