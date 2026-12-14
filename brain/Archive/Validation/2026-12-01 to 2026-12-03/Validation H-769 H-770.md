---
archived: true
archived_on: 2026-12-13
---
# Validation H-769 H-770

2026-12-01 · H-769 H-770 · FAIL · checks run: V-009 doc check (OWN-153/154, ACs 70-75, Open question 28), pins/Spec Index (L-001), cross-spec pins (L-004), sizes vs `web/src/app/shared/dialog/dialog-sizes.ts` and open sites (`dialogConfig(...)`, 27 sites), `app-dialog.ts` behaviour (Back, Escape, phone sheet, NOT_A_SHEET), RJ quotes vs board rows, no stale 30rem in specs · failures: (1) Import deck dialog is 45rem on desktop in the build (`import-dialog.ts` `updateSize('45rem')` after `dialogConfig('large')`), specs say large 40rem -> H-771.

Passed: versions 0.28 / 0.25.1 / 0.21.4 / 0.24.1 / 0.3.5 / 0.2.2 match Spec Index and each spec's header; RJ quotes exact and match the board rows; all other sizes match the open sites (Sign in, Account Info, Delete account, Move, Rule check, Rename, Load test data, import-confirm medium; Sign out, Username, Finish signing in, folders, Delete copies small; Deck stats wide); lone-Close claim true (Rule check and Deck stats `matButton="filled"`); both exceptions present in code.

Notes: SPEC-015 "Depends on" still pins SPEC-005 v0.27, SPEC-006 v0.25, SPEC-007 v0.21.1, SPEC-010 v0.24; Test Data pins SPEC-005 0.25.1 (L-004 lag, not blocking). Brief H-707 still says 30rem (a design brief, not a spec). Board file diff is real edits, not only line endings.

## Retry 2 (H-769, H-770, H-771)

2026-12-01 · H-769 H-770 H-771 · FAIL · checks run: H-771 Accept in a real browser (temporary Playwright spec, deleted after: Import deck and Add to your collection at 1440 and 390 px), every dialog size in specs and [[Dialog Conventions]] vs `dialog-sizes.ts` and every `dialogConfig` / `updateSize` / `addPanelClass` / `panelClass` / styles.scss override in `web/src/app`, L-001 pins (Spec Index rows 16/17, SPEC-005 frontmatter pins, changelogs), L-004 cross-spec pins, V-009 (wikilinks in the 4 changed notes resolve; no requirement or AC changed), RJ quotes vs board rows, *default, proposed* marking · failures: (1) Collection import on phones: SPEC-007 0.21.4 Summary and Dialog Conventions say it is full screen with no swipe-to-close; the build exempts only the deck kind (`app-dialog.ts` `NOT_A_SHEET = ['import-deck-panel']`), so at 390 x 844 it is a 608 px bottom sheet with a handle and a 240 px title drag closes it -> H-772.

Passed: Import deck at 1440 px measures 720 px = 45rem, as SPEC-006 0.25.2, SPEC-005 0.28.1 OWN-154 (b)/(c) and Dialog Conventions now say; Collection import at 1440 px is 640 px = 40rem as they say; Import deck at 390 px is full screen with no handle (DECK-103, OWN-153 (f)); no spec lists 30rem or 40rem for Import deck any more; versions 0.28.1 / 0.25.2 match Spec Index and headers; SPEC-005 `pins:` has SPEC-006 0.25.2; the 45rem lines are marked *default, proposed*; RJ quotes unchanged and exact.

Notes: L-004 lags (not blocking): SPEC-005 "Depends on" text still says SPEC-006 0.24 (its frontmatter `pins:` says 0.25.2); SPEC-015 pins SPEC-005 v0.27, SPEC-006 v0.25; Test Data and Wishlist pin SPEC-005 0.25.1. SPEC-006 Summary bullet is still headed "v0.25.1" though it now holds the 0.25.2 text. SPEC-005 and SPEC-006 `board:` lists lack H-771. The H-771 board row has no Tries / Link cells.
