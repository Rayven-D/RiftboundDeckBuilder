# Validation H-769 H-770

2026-12-01 · H-769 H-770 · FAIL · checks run: V-009 doc check (OWN-153/154, ACs 70-75, Open question 28), pins/Spec Index (L-001), cross-spec pins (L-004), sizes vs `web/src/app/shared/dialog/dialog-sizes.ts` and open sites (`dialogConfig(...)`, 27 sites), `app-dialog.ts` behaviour (Back, Escape, phone sheet, NOT_A_SHEET), RJ quotes vs board rows, no stale 30rem in specs · failures: (1) Import deck dialog is 45rem on desktop in the build (`import-dialog.ts` `updateSize('45rem')` after `dialogConfig('large')`), specs say large 40rem -> H-771.

Passed: versions 0.28 / 0.25.1 / 0.21.4 / 0.24.1 / 0.3.5 / 0.2.2 match Spec Index and each spec's header; RJ quotes exact and match the board rows; all other sizes match the open sites (Sign in, Account Info, Delete account, Move, Rule check, Rename, Load test data, import-confirm medium; Sign out, Username, Finish signing in, folders, Delete copies small; Deck stats wide); lone-Close claim true (Rule check and Deck stats `matButton="filled"`); both exceptions present in code.

Notes: SPEC-015 "Depends on" still pins SPEC-005 v0.27, SPEC-006 v0.25, SPEC-007 v0.21.1, SPEC-010 v0.24; Test Data pins SPEC-005 0.25.1 (L-004 lag, not blocking). Brief H-707 still says 30rem (a design brief, not a spec). Board file diff is real edits, not only line endings.
