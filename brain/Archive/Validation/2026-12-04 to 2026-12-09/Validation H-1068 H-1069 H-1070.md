---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1068 H-1069 H-1070

2026-12-09 · H-1068, H-1069, H-1070 · **FAIL** (1 failure, a pin-only spec row) · branch `loop/board-f-followups`, base `loop/board-2026-12-09-2138` · checks below · failure: SPEC-010 and Spec Index pins of SPEC-005 left at 0.37 / 0.36.3 (row H-1071)

## Accept results
- **H-1068 PASS.** [[Wishlist]] 0.2.7 AC 32b: Given "the user owns at least 1 of Ion Arc and of Lightning Rush (SEARCH-034) and Owned = Not owned is on, no text". Checked against code: `card-search.ts` always offers the Owned group's "Not owned" option (count may be 0), while the Type options come from the entries' items, so the old Given could not be set and the new one can. Then still follows WISH-081 (a) (a filter is on, no text: "No wishlist cards match these filters." + Clear all) and (c) (Clear all brings both back, focus to the search field). L-018: the AC list's shared example data (Ion Arc printings only) is unaffected; 32c and 32d Givens unchanged.
- **H-1069 PASS.** [[Home Page]] 0.1.3 HOME-022 and AC 5, [[Your Decks Ownership View]] 0.37.1 AC 68 and [[Brief H-786 Home and Redesign]] band 5 row all say the chip reads "2 decks" on a tile under 12rem (Home), "Needed for 2 decks" from 12rem and "2 decks" under (OWN), with the full text in the tooltip and accessible name. This matches WISH-060 0.2.6 and the H-1067 probe (160 px at 1440, 153 px at 390). L-014: the Impacts of 0.2.6 named these three; all three now say it.
- **H-1070 PASS.** `ng test --include=src/app/pages/wishlist/wishlist-page.spec.ts`: 10 of 10 runs, 25 of 25 tests each. `--filter=WISH-042`: 10 of 10 runs, 4 passed each. The diff only wraps the reads in `until(h, () => { ... })` (WISH-040 (a), WISH-042 (a), (b) and the phone twin), no assertion removed or weakened. `eslint` on the spec file: clean.

## Checks run
- L-001 (scripted scan of every live spec's Depends-on, `pins:` and Spec Index Depends-on cells for SPEC-005 0.37.1, SPEC-016 0.2.7, SPEC-017 0.1.3, wrapped lines joined): Friends and Visibility, Physical Copies and Folders, Test Data, Trades, Wishlist, Home Page, Your Decks Ownership View, Spec Index version column all current. **Failures:** [[Accounts and Sync]] Depends-on pins SPEC-005 at `v0.37`; Spec Index Depends-on cells of SPEC-010, 013, 015, 016, 017, 018 read SPEC-005 `0.36.3`. Row **H-1071**. (SPEC-008 is superseded and ignored.)
- L-019: "(" minus ")" on every Depends-on and `pins:` line, compared with the base for every changed spec: no change in balance. The unbalanced Your Decks Ownership View changelog lines predate this change (as the caller said).
- L-003: every AC changed (32b; Home 5; OWN 68) has its requirement text and tests: WISH-081 / WISH-060 unchanged; no AC and requirement disagree. NOTE: AC 5 and AC 68 say the accessible name reads "Needed for 2 decks" while WISH-005 builds the name as "..., needed for 2 decks" inside a longer string (lower case, part of the whole name); not new, not filed.
- L-007: no requirement IDs added or changed (text-only spec edits; the one code change is a test), so no new MUST ID to trace.
- L-011: the new text is marked *default, proposed*, no RJ label added; Open questions 22 and 23 unchanged and still say default.
- L-020: the item is the flake fix; whole-file 10 of 10 and filter 10 of 10 on the branch. The base was not rerun (already shown flaky in the H-1080 validation).
- L-002: unit output for the 20 runs showed no `NG0` and no unhandled error lines (greps for `failed|NG0` came back empty). Full `ng test` suite not run (web change is a test file only; the file's own run is the Accept).
- L-016, L-017, L-021: SKIPPED (no UI behaviour, visual element or focus change shipped; the test change only waits longer).
- V-009: changed notes have frontmatter, versions bumped and a changelog line; wikilinks in the changed lines resolve ([[Wishlist]], [[Home Page]], [[Your Decks Ownership View]], [[Brief H-786 Home and Redesign]]).
- V-008: `ng lint` not run in full; eslint on the changed spec only. V-010 and V-011: not in scope (no data, API or SDK change).

## Housekeeping
- The validator's temporary scripts live in the session scratchpad, nothing outside the worktree was written to the repo.

## Retry 1 (H-1068, H-1069, H-1070, H-1071)

2026-12-09 · H-1068, H-1069, H-1070, H-1071 · **PASS** · branch `loop/board-f-followups` at 0a36cd2 · checks below · failures: none

- **H-1071 PASS.** L-001 scripted scan (every live spec's Depends-on, wrapped lines joined, `pins:` and "pinned at" prose; plus the Spec Index cells) for SPEC-005 0.37.1, SPEC-016 0.2.7, SPEC-017 0.1.3, SPEC-006 0.29, SPEC-007 0.30: [[Accounts and Sync]] now pins `v0.37.1`; Friends and Visibility, Home Page, Physical Copies and Folders, Trades, Wishlist, Test Data, Your Decks Ownership View all current; no stale live pin printed. Spec Index version column current; the Spec Index cells of SPEC-010, 013, 015, 016, 017, 018 now read SPEC-005 0.37.1 (7 hits; the 0.36.3 left is in the SPEC-005 and SPEC-010 history text only); SPEC-017 cell pins SPEC-005 0.37.1, SPEC-016 0.2.7 and matches Home Page's `pins:`. The "pinned at 0.36.3 above" prose is gone.
- **H-1068, H-1069 PASS (no regression).** The diff since try 1 touches only [[Accounts and Sync]] (1 pin) and [[Spec Index]] (6 cell lines); the AC 32b, HOME-022, AC 5 and AC 68 text is unchanged.
- **H-1070 PASS.** One full run of `wishlist-page.spec.ts`: 25 of 25 passed; eslint on the file clean.
- L-019: Depends-on line of Accounts and Sync balanced 28/28, the same as before the change.
- L-002: output shows no `NG0` or unhandled error. L-003, L-007, L-011, L-014, L-016, L-017, L-018, L-020, L-021: unchanged from try 1 or not in scope (docs-only delta).
- NOTES (not filed, pre-existing, not live pins): the SPEC-015 Spec Index cell's 0.4.5 entry says "pins SPEC-007 0.28" while its body pins 0.30; Test Data pins SPEC-015 at 0.4.4 (current 0.4.5, outside the scanned set); the Accounts and Sync 0.37.1 pin text is credited to H-1300 not H-1069 (pin-only).
