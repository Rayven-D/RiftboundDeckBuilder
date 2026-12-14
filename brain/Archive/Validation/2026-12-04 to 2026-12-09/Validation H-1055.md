---
tags: [loop, validation]
updated: 2026-12-09
archived: true
archived_on: 2026-12-13
---
# Validation H-1055

2026-12-09 · H-1055 · PASS · lint, build, unit, full e2e, base-versus-new browser probe at 1440 and 390, V-010, V-011, V-012 · no failures

## Checks run (branch claude/board-c-tab-scroll-431092, commit d4727c4, base origin/loop/board-2026-12-09-2138)
- V-008 (web): lint pass; build pass; unit 3029/3029 in 192 files, no NG0 codes (L-002). Services unchanged, not run.
- e2e on E2E_PORT 4343, in two runs because the first hit my 590 s limit: 166 passed and no failure before the cut; then motion onward, 109 passed and 1 skipped (screenshot test). No failures. The three H-1055 tests passed.
- Browser probe on port 4353: every pair of Decks, Collection, Wishlist, Tournaments at 1440 and 390 opens the new page at 0. Back restores Decks, Collection and Deck detail to the old position (600 to 600).
- Same probe with the `scrollTopOnNewPage()` call switched off (base behaviour; restored afterwards): Decks to Collection kept 200 at 1440 and 251 at 390, Wishlist to Collection kept 200 at 1440. At 1440 these are the only differences in the values compared, so 1440 changes only where the old position was carried over (the bug itself).
- V-010, V-011, V-012: clean. V-005, V-007: planned. V-009: no spec change.

## Notes (not failures)
- Back to `/wishlist` does not restore its position (0 at 1440 with and without the change; 481 or 0 at 390 with it). The Wishlist has no list restore and neither SPEC-005 nor SPEC-007 asks for one.
- Tapping the tab of the page already shown (same path, query only) keeps the scroll, as before.
