---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-728 (Wishlist tab and page)

2026-12-01 · H-728 · **PASS** · lint, build, unit, e2e, AC-to-test mapping, lessons L-001 to L-003 · no failures

Branch `loop/board-2026-12-01-0906`, uncommitted working tree. Accept: SPEC-016 ACs 1-3, 14, 15, 19; SPEC-010 ACs 71, 81; lint, build, tests green.

## Runs (in `web/`)
- `npx ng lint`: all files pass.
- `npx ng build`: complete, no errors.
- `npx ng test --watch=false`: 133 files, 2014 tests passed. L-002: no `NG0` codes, no unhandled errors (only the jsdom "Window's scrollTo() not implemented" lines).
- `npx playwright test e2e/wishlist.e2e.ts e2e/motion.e2e.ts`: 22 passed (5 wishlist + 17 motion).

## AC map
| AC | Result | Covered by |
|---|---|---|
| SPEC-016 1 (tabs) | PASS | e2e `wishlist.e2e.ts` "AC 1" (widths 320/360/390, equal tabs, none truncated, 320 px allows for the 15 px classic scrollbar; Events opens Tournaments; desktop tabs); `app.spec.ts` "SYNC-150 (h) / AC 71 / AC 81 / WISH-001 AC 1", "SYNC-150 (g, h) / AC 81 / WISH-001 five equal columns" |
| SPEC-016 2 (gate) | PASS | `pages/gated-pages.spec.ts` "Wishlist (SPEC-016 WISH-003, AC 2)": signed out, no Firebase; guest test data shows the same panel |
| SPEC-016 3 (add cards) | PASS | e2e "AC 19 / AC 3" (Add -> Want 1 -> Want 2, Any entry); `wishlist-page-view.spec.ts` "WISH-004 (b) / AC 3" count line |
| SPEC-016 14 (containers) | PASS | e2e desktop 1440, tablet 768, phone 375 (selected first, aria-current, hint, Enter focus, dialog, H-698 sheet, Back keeps URL); `wishlist-page.spec.ts` "WISH-032 (b) / AC 14" |
| SPEC-016 15 (details) | PASS | e2e "AC 14 / AC 15 / AC 12" desktop (details order, Remove + Undo); `wishlist-page-view.spec.ts` "WISH-033 (a)" ban label, "(f) / AC 15" ownership rows |
| SPEC-016 19 (empty, unreadable) | PASS | `wishlist-page.spec.ts` "WISH-080 / AC 19", "WISH-083 / AC 19" (schemaVersion 2, nothing written); e2e empty state |
| SPEC-010 71 (header, 5 tabs) | PASS | `app.spec.ts` AC 71 tests; `gated-pages.spec.ts` "SYNC-150 / AC 71" |
| SPEC-010 81 (phone account tab, v0.23) | PASS | `app.spec.ts` "AC 81" tests (five equal columns, order Decks, Collection, Wishlist, Events, account) |

## Notes
- L-003: no AC/requirement disagreement found for these ACs.
- AC 15's exact "Banned since Nov 23, 2026" rendering relies on the e2e fixture plus the unit ban-label test; no gap found.
- ui-engineer review departure 2 goes to RJ (not a validation failure).
