---
tags: [validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1108 H-1109

2026-12-09 · H-1108 + H-1109 · **FAIL** (one flaky e2e outside the change; both rows' own checks pass) · branch `loop/H-1100-add-cards-research`, `dc354a1..96029f6`

## Checks run
- Lessons applied: L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020 (L-016 and L-017 out of scope: no live-data Accept; the badge moved, its screenshots are in the e2e).
- `npm run lint`: all files pass.
- `npm run build` (prod): complete, no warnings.
- Unit `npm test -- --watch=false`: 191 files, 3016 tests passed; no `NG0` codes, no unhandled errors (L-002). Builder's unidentified first-run failure did not recur.
- Full e2e (E2E_PORT=4337): 244 passed, 1 skipped, 1 failed (`tag-editor.e2e.ts:199`, see below). `add-menu-h1106.e2e.ts` (SEARCH-065 ACs 23a to 23j at 1440 and 390) all passed; `wishlist-overlay.e2e.ts` (Wishlist AC 22, 27, 30, 31) and `wishlist-add-dialog.spec.ts` (AC 31) passed: no regression from the TapReveal extraction.
- Flaky failure (L-020): `tag-editor.e2e.ts:199` failed at line 242 (`aria-activedescendant` null after ArrowDown) in the full run and 1 of 4 with `--repeat-each=4`. The file is untouched by this change; base commit not run. Filed as H-1110.
- H-1108 spec checks: SEARCH-065 (a), (d), source column, Summary, Open question 16 (h) and AC 23d / 23j follow WISH-024 0.2.3 and WISH-025 0.2.4. RJ quotes "Put it on the middle right", "On the phone, it only shows the overlay when that card is in focus (the user taps the card). It goes away once focus is lost", "Desktop looks fine, keep it hover", "Stay hidden until a card is tapped and just how I describe" appear verbatim in Wishlist.md (L-011); the clauses that are not his are labelled as following from his "same dialog" words, the rest *default, proposed*.
- Pins (L-001, scripted over every spec's joined Depends-on): Collection Import, My Collection, Trades, Wishlist and Physical Copies and Folders pin SPEC-014 0.5.1; Spec Index row 0.5.1; SPEC-014 pins SPEC-016 0.2.4. Other `SPEC-014 0.4.x` hits are history text. Parentheses balanced and equal to `dc354a1` on all five Depends-on lines (L-019).
- Traceability (L-003, L-007): AC 23a to 23j each have a named unit and/or e2e test (23i in `card-search.spec.ts`, 23d and 23j in the dialog spec and the e2e).

## Failures
- H-1110 test-fail: flaky `tag-editor.e2e.ts:199`.

## Not run
Base-commit rerun of the flaky test (L-020 asks for it; needs a clean worktree and `npm ci`).
