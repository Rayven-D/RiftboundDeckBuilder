# Validation H-1043 H-1044

2026-12-09 · H-1043 H-1044 · FAIL · checks run: count-badge + wishlist-add-dialog unit (2 files, 16 passed, 0 NG0); Playwright wishlist-overlay + count-badge-h1200 (11 tests: 10 passed, 1 hit a test-results ENOENT clash with the caller's parallel full run, reran alone x2: 2 passed); WISH-024 quotes RJ verbatim (Wishlist, Spec Index, changelog); AC 30 present; SPEC-016 pins scan (L-001) with paren balance (L-019: Wishlist 60/60 equal to dev, Home Page and Your Decks 0/0); L-003 AC 30 has a named e2e test, WISH-024 has a named unit test; L-007 WISH-024 named in tests; L-017 skipped (the badge is not an empty-state element; n = 0 hidden is covered by the unit test) · failures: Friends and Visibility and Trades still pin SPEC-016 0.2.2 (row H-1045).

- PASS: Wishlist 0.2.3, Spec Index 0.2.3, Home Page and Your Decks Ownership View pins (`pins:` and Depends-on) at 0.2.3.
- FAIL (L-001): `02-Specs/Friends and Visibility.md` line 55 and `02-Specs/Trades.md` line 36 Depends-on still read SPEC-016 0.2.2 (v0.2.2 in Trades); expected 0.2.3.
- NOTE: AC 30 says a tap on the badge's upper half adds and lower half removes; WISH-024 says it takes no tap and the tap lands on the half beneath. Consistent.

## Retry 1

2026-12-09 · H-1043 H-1044 H-1045 · PASS (retry 1) · checks run: L-001 scripted scan of every live spec's joined Depends-on and pins lines for SPEC-016 (Friends and Visibility, Home Page, Trades, Your Decks Ownership View, all 0.2.3; no older pin left); L-019 paren balance on the edited Depends-on lines (Friends and Visibility 17/17, Trades 19/19, balanced); count-badge + wishlist-add-dialog unit rerun (2 files, 16 passed, 0 NG0); L-003 / L-007 names (WISH-024 unit test, AC 30 e2e test) still present; record-only check: H-1029 row records RJ's verbatim Gate 2 approval, the Current State "Open for RJ ... Gate 2" line is in Archive/Current State History.md (lines 164, 174), H-1030 to H-1032, H-997, H-042, H-203 still listed open on the board and in Current State. Playwright not rerun (caller's full e2e holds the port; first pass passed). · failures: none.
