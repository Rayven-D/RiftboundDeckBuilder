---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1274 H-1284

2026-12-13 · H-1274, H-1284 ([[Camera Card Scan]] SPEC-020 0.2.12: SCAN-053, SCAN-091, SCAN-092, SCAN-096, SCAN-097, SCAN-101, ACs 62 to 65, AC 52) on `loop/H-1274-scan-polish` (tip 77058bb, spec c449317) · **PASS** · checks: V-008 (lint, build, unit), V-009, V-010, V-011, V-012 (diff), lessons L-001, L-002, L-003, L-007, L-011, L-019, L-023, L-024, L-025, the Accept of both rows, own looks · rows filed: none.

**Runs**
- `npm run lint`: all files pass. `npm run build`: complete. Unit: 220 files, 3551 tests passed; no `NG0` code, no unhandled error (L-002).
- Full e2e (471 tests): 465 passed, 1 skipped, 5 failed. All 5 failed with `ENOENT` on Playwright's own `test-results` trace files, because my second Playwright run (the looks, same `test-results` folder) was running at the same time (harness collision of mine, not the app). Rerun alone: `camera-scan-left` (AC 57 to 61, AC 59 skipped card, AC 61 shaking), `collection-places`, `deck-detail-section-bar`: 45 of 45 passed. The two new-file and old-file AC 52 tests: `-g "AC 52" --repeat-each=10`, 90 of 90 passed (both viewports, H-1284's new test and `camera-scan-h1229` AC 52, plus the other AC 52 titles).
- Own looks (Playwright, fake camera, real reader, kept list `OGN-301*/298 x1`, `OGN-030/298 x3`, `OGN-030a/298 x2`) at 320x568, 390x844, 1440x900, light and dark, and 844x390 light and dark: start, same-card, Add another, tray rows, Remove and Undo, Change printing, None of these, Back, camera-blocked error.
  - #4 pill after Skip: AC 62 tests (both cards) pass; no "Already added" seen in 9 s of sampling; "Skipped. Show the next card." after the countdown; no Add another; picker not reopened.
  - #7 320 px: the 99 pill sits under Close (box.y >= Close bottom), inside the screen; rows at 320: the code of `OGN-301*/298 Overnumber, Signature` whole (`scrollWidth <= clientWidth`), the name shortens first (`nameCut` true on the Jinx and Loose Cannon rows only where it must), row heights 64 to 90 px, steps >= 44 px.
  - #8 Undo: live region says "Put back Loose Cannon, OGN-301*/298. Now 1." at all four sizes (Remove says "Removed ...").
  - #9 error focus: camera blocked before opening at 320: focus on `.error-message` after 1.5 s; Tab goes to "Search for a card" (not trapped, not on the body).
  - #10 Back arrow: icon centre equals button centre (back: 148/148 at 320, 330/330 at 390, 214/214 at 1440, height 44), light and dark.
  - #11 sideways: 844x390 hint reads "Turn your phone upright to scan." and nothing else of SCAN-012/104; at 390x844 and 1440x900 the usual hint; scanning runs (camera live 1).
  - H-1284: Add another button x, width and y unchanged when the pill goes from "Already added..." to "Added, now xN" at 320, 390, 1440 (shift 0, 0, 0), light and dark.
  - Nothing else moved: pill row, tray, rows, picker, Change printing, Remove/Undo and errors look as before (screenshots checked, "Couldn't sync" snackbar is only the blocked-Firebase harness).

**Judged against SPEC-020**
- Skip state clears only when a card is added: matches SCAN-053 ("while the card stays in view"). A card that left and comes back is asked about again (AC 59), so a stale "Skipped" cannot show for the same card; a lock or a pick clears the flag. Fine.
- SCAN-096 (b) rule below 360 px (`max-width: 22.5rem`): 320 measured (whole), 390 measured (whole). Within spec ("At 320 x 640 and up").
- New strings ("Skipped. Show the next card.", "Put back `<name>`, `<code>`. Now `<n>`.", "Turn your phone upright to scan.") are written *default, proposed* in SCAN-053, SCAN-091, SCAN-097, SCAN-101, ACs 62 to 65, Open question 32, the changelog line and the Spec Index cell; none is labelled RJ's (L-011).
- H-1284 cause (button shifted 63.5 px when the pill text changed width; the pill keeps the same-card width with `data-sizer`) is consistent with my 0-shift measurement and with the 90 of 90 passes.

**Traceability (L-003, L-007):** SCAN-053, 091, 092, 096, 097 and ACs 62 to 65 each have a test title (`camera-scan-polish-h1274.e2e.ts`, `scan-parts.spec.ts`). Scripted grep of all 63 `| SCAN-nnn | MUST |` IDs in test titles: unnamed SCAN-083 and SCAN-084 (privacy-notice process requirements, not touched by this change, not new).

**Pins (L-001, L-019, L-025):** SPEC-020 0.2.12 is in the spec frontmatter, the Spec Index cell, the Brief H-1229 source line, the UI Index row and the API Contracts heading, the v1.78 changelog line and the H-1274 note (header version 1.78, no earlier use). Scan of every live note for `SPEC-020 0.2.x` / `[[Camera Card Scan]] 0.2.x`: the remaining older versions are changelog and history lines and done board rows (not live pins). H-1284's own Links pin moved to 0.2.12 by me. No `Depends on` line was edited.

**Notes**
- SPEC-020's Summary line "Everything else is default, proposed (Open questions 1 to 31; ...)" still says 31 while 0.2.12 adds Open question 32 (the same line names 32 at its end). Cosmetic; not filed.
- 844x390 with the fake card: the card never locks in 12 s (pill goes "Hold the card steady" then "Looking for a card"). It is the same with `sideways()` forced off, so it is not this change (the fake's guide box at 390 px high); not filed.
- L-027 did not apply (no change to `scan-decider.ts`, `scan-loop.ts` or lock counting; the new `skipped` flag changes only the pill text), so no 9 shaking runs were done for this item.
- The e2e rewrote 14 tracked `brain/07-Loop/*.png` screenshots; restored with `git checkout`. My temporary look spec was removed; its source is in the scratchpad only.
