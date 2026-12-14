---
archived: true
archived_on: 2026-12-13
---
# Validation H-1043 H-1044

2026-12-09 · H-1043 H-1044 · FAIL · checks run: count-badge + wishlist-add-dialog unit (2 files, 16 passed, 0 NG0); Playwright wishlist-overlay + count-badge-h1200 (11 tests: 10 passed, 1 hit a test-results ENOENT clash with the caller's parallel full run, reran alone x2: 2 passed); WISH-024 quotes RJ verbatim (Wishlist, Spec Index, changelog); AC 30 present; SPEC-016 pins scan (L-001) with paren balance (L-019: Wishlist 60/60 equal to dev, Home Page and Your Decks 0/0); L-003 AC 30 has a named e2e test, WISH-024 has a named unit test; L-007 WISH-024 named in tests; L-017 skipped (the badge is not an empty-state element; n = 0 hidden is covered by the unit test) · failures: Friends and Visibility and Trades still pin SPEC-016 0.2.2 (row H-1045).

- PASS: Wishlist 0.2.3, Spec Index 0.2.3, Home Page and Your Decks Ownership View pins (`pins:` and Depends-on) at 0.2.3.
- FAIL (L-001): `02-Specs/Friends and Visibility.md` line 55 and `02-Specs/Trades.md` line 36 Depends-on still read SPEC-016 0.2.2 (v0.2.2 in Trades); expected 0.2.3.
- NOTE: AC 30 says a tap on the badge's upper half adds and lower half removes; WISH-024 says it takes no tap and the tap lands on the half beneath. Consistent.

## Retry 1

2026-12-09 · H-1043 H-1044 H-1045 · PASS (retry 1) · checks run: L-001 scripted scan of every live spec's joined Depends-on and pins lines for SPEC-016 (Friends and Visibility, Home Page, Trades, Your Decks Ownership View, all 0.2.3; no older pin left); L-019 paren balance on the edited Depends-on lines (Friends and Visibility 17/17, Trades 19/19, balanced); count-badge + wishlist-add-dialog unit rerun (2 files, 16 passed, 0 NG0); L-003 / L-007 names (WISH-024 unit test, AC 30 e2e test) still present; record-only check: H-1029 row records RJ's verbatim Gate 2 approval, the Current State "Open for RJ ... Gate 2" line is in Archive/Current State History.md (lines 164, 174), H-1030 to H-1032, H-997, H-042, H-203 still listed open on the board and in Current State. Playwright not rerun (caller's full e2e holds the port; first pass passed). · failures: none.

## H-1046 / H-1047

2026-12-09 · H-1046 H-1047 · FAIL · checks run: L-011 label audit of Wishlist 0.2.4 (WISH-025, AC 31, Summary, Open line, Spec Index cell, Note H-977 §1 / AC 2); L-001 scripted scan of every live spec's joined Depends-on and pins lines for SPEC-016 (Friends and Visibility, Home Page, Trades, Your Decks Ownership View all 0.2.4; Spec Index 0.2.4); L-019 paren balance on edited Depends-on lines (Friends and Visibility 17/17, Trades 19/19); L-003 AC 31 and WISH-025 test names present (unit and e2e); L-007 WISH-025 named in unit and e2e titles; wishlist-add-dialog.spec.ts unit run (11 passed, 0 NG0); code review for accessibility (SCSS and TS diff; Playwright left to the caller's full run, wishlist-overlay + count-badge-h1200 12 passed). Lint, build, full unit and full e2e are the caller's gate. · failures: Open questions and Summary **Open:** line do not list the 0.2.4 *default, proposed* clauses (row H-1048).

- FAIL (L-011): `02-Specs/Wishlist.md` WISH-025 marks (a) to (e) and badge-at-rest *default, proposed*, but the Open questions (1 to 20) have none for them and the Summary **Open:** line says "Otherwise none for RJ"; AC 31's header says "(a) to (d)" while WISH-025 says (a) to (e) plus the badge at rest. Expected each default clause listed in an Open question and the labels equal.
- PASS: RJ's three quotes in WISH-025, AC 31, Spec Index and the changelog match the row verbatim; no default clause is labelled RJ; Spec Index and all four SPEC-016 pins at 0.2.4; Note H-977 §1 and AC 2 follow.
- PASS (a11y code review): under `(hover: none)` the overlay is `opacity: 0` with `pointer-events: none` only while hidden; `.result:focus-within` and `.result--revealed` set opacity 1 and `pointer-events: auto`; no `display: none`, `visibility: hidden` or `aria-hidden`, so Tab and screen readers still reach Add 1 / Remove 1 (unit test asserts tabIndex 0 and no aria-hidden or inert ancestor). The `(hover: hover)` block is unchanged in the diff.
- NOTE: the `revealed` state is also set on desktop mouse clicks but CSS never reads it under `(hover: hover)`, so desktop is unchanged.
- NOTE: row H-1047 meets its Accept; it stays `verify` with H-1046 until H-1048 passes.

## H-1046 / H-1047 retry 1

2026-12-09 · H-1046 H-1047 H-1048 (retry 1) · PASS · L-011 re-read across WISH-025, AC 22, AC 31, Open question 21, Summary Open line, changelog and Spec Index; first-pass pins, parens, test titles, unit and a11y results stand (the fix touched only `02-Specs/Wishlist.md`) · failures: none.

- PASS (L-011): Open question 21 lists WISH-025 (a) to (e) and the badge at rest as *default, proposed*, with RJ's three quotes verbatim; the Summary **Open:** line names it; AC 31's header and the WISH-025 source cell agree on "(a) to (e) and the badge at rest", and the keyboard sentence is labelled (*default, proposed*, WISH-025 (e)); the changelog and the Spec Index SPEC-016 cell label only RJ's three quotes as his and the rest *default, proposed*; no default clause is under an RJ label.
- NOTE: Open question 18 (answered, historical) still says "the overlay shows always on touch" for WISH-025; stale since 0.2.4. Suggest a spec-writer tidy, not a failure.
- NOTE: WISH-025's desktop clause ("on hover and on keyboard focus", "hover-capable pointer") sits inside the RJ-labelled desktop sentence; RJ's words cover only "keep it hover", and keyboard focus is carried over from 0.2 (itself *default, proposed*, Open question 18). Not listed in Open question 21.
- SKIPPED: Playwright (the caller's e2e run holds the port); unit not rerun, the fix is docs only.
