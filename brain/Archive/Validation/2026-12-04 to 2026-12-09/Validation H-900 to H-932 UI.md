---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-900 to H-932 UI

2026-12-06 · H-900 H-901 H-902 H-903 H-904 H-905 H-906 H-907 H-908 H-909 H-910 H-911 H-912 H-913 H-914 H-919 H-931 H-932 · FAIL (H-901 only; the other 17 PASS) · `ng test --watch=false` 173 files / 2670 tests passed, 0 `NG0` / unhandled (L-002); `ng lint` clean; `ng build` ok; `npm run e2e:emulators` 1/1 passed (Java 21); full `npx playwright test` 165 passed, 5 failed, 1 skipped, then the failing files rerun alone, and the same files run on a clean HEAD worktree (baseline); validator probes in a real browser on the emulators (H-902 Back/Forward, H-901 notice + card dialog) · failures:
- H-901 · runtime/test-fail · `e2e/deck-editor.e2e.ts` "H-711 desktop" and `e2e/dialog-reopen.e2e.ts` "OWN-113 (tablet)" fail on this tree (twice, also run alone) and pass on clean HEAD (7/7). Cause: while a dialog is open, `NoticeLayer` puts every notice at `--notice-dialog-top` + 8 px. For the centred Discard confirm (1440) that is 457 px, so the notice ("Couldn't sync. …") sits on the dialog's Keep editing / Discard buttons (elementFromPoint at Keep editing's centre is inside `mat-snack-bar-container`). For the card dialog (1440) the value is computed during the open animation and never updated (a ResizeObserver doesn't fire on a transform): `--notice-dialog-top` 427 px while `.head` ends at 111 px, so "Hidden from friends." sits in the middle of the dialog over "Where your copies are". Expected: no notice covers a dialog's controls; the header-only rule must not push notices onto the dialog body or its actions.
- docs · spec-drift (L-014) · [[Accounts and Sync]] SYNC-161 still says every notice opens just below the page header (and (c) above a full-screen dialog); it doesn't record the TRADE-110a banner (SPEC-019 0.1.11, not a snack bar) or the H-901 placement while a dialog is open. SPEC-019 0.1.11's Impacts list doesn't name SYNC-161.
- pre-existing (not this diff) · test-fail · `e2e/wishlist.e2e.ts` "AC 1 (WISH-001, 002; SYNC-150 h)" expects 4 sidebar links (`Decks, Collection, Wishlist, Tournaments`) and gets 5 (Friends, H-832). Fails on clean HEAD too. No board row existed.

## Per item (Accept)
- **H-900** PASS: unit `H-900 …` (View + 44 px Dismiss, focus back to origin, else `#main`); e2e at 1440 (mouse) and 390 (keyboard Enter) Dismiss closes it, focus not on `<body>`.
- **H-901** FAIL: the row's Accept itself passes (e2e: with the sign-in banner showing, Next card, Previous card and Close take real clicks), but the change breaks two e2e tests and covers dialog content and actions (above).
- **H-902** PASS: unit `H-902` (every rail href starts with `/friends/uB/collection`, click changes the URL). The jsdom harness uses a mock Location (Back can't be tested there), so the validator checked Back in Chromium on the emulators: Card Inbox → `?in=none`, Back → `/friends/<uid>/collection` with heading "Master collection", Forward → Card Inbox.
- **H-903** PASS: visible "Ask Zoë for this card", name starts with it (unit, friend-space and friend-view); e2e `Ask <B> for this card`.
- **H-904** PASS: tile and details panel named "Trade: offer …" (unit); emulator e2e finds the link by the new name.
- **H-905** PASS: e2e computed Decline colour = `--color-danger`, contrast ≥ 4.5:1, light and dark, 1440 screenshots.
- **H-906** PASS: unit (chevron last in the summary, none on a compacted round); e2e Enter opens, Space closes, transform flips.
- **H-907 / H-914** PASS: e2e at 390, both themes: name ≤ 2 lines, meta ≤ 2, stepper below text and left of ✕; bar ≤ 64 px, one row, Cancel hidden, last line not covered.
- **H-908** PASS: e2e scrollWidth ≤ clientWidth at 1440, 1024, 390.
- **H-909** PASS: e2e ratio ≥ 3 for all three controls in dark and light at 1440 and 390. L-008: the code comment's 3.26:1 dark and 3.02:1 light were recomputed by the validator from the tokens (`#6f7a86` on `#262b31`, `#7f8994` on `#e9edf1`): 3.26 and 3.02.
- **H-910** PASS: e2e icon/label centres within 1 px for every listed button (Trade with `<friend>` at 1440 only: its label is visually hidden below 40rem). Row Trade and wishlist tile Trade are `.button` links, not `matButton`, and already measured aligned.
- **H-911** PASS: unit "8:15 PM" (en-US).
- **H-912** PASS: unit and e2e (A "You give 1 · You get 1", B "You give 1 · You get 2"; "Waiting for you" once). Matches SPEC-019 TRADE-016.
- **H-913** PASS: unit (link in Receiving, `/collection?in=none`, inbox icon) and e2e `.receipt` check plus the new link check.
- **H-919** PASS: unit (no sub-nav, name, Trade, back link); e2e deck title y ≤ 300 at 1440, visible at 390.
- **H-931** PASS: unit `FRND-053 (b) / AC 11` (X = 3, 1, 0 on the helper); tile and detail show "Legality not shown: 2 cards hidden" and never "Not legal" / "Not fully checked" (component tests use the fixture's X = 2, not 3: same code path).
- **H-932** PASS: unit `TRADE-110a` (banner: role status, 44 px Dismiss, normal flow, no timer at 120 s, focus return) and `TRADE-113` (10 s with fake timers, View kept); e2e at 1440 and 390: `#main` and `h1` below the banner, page header and deck More actions clicked without `force`, still showing after 10.5 s, Dismiss closes it.

## Lessons applied
- L-002: no `NG0` or unhandled error in the unit output.
- L-003 / L-007: AC 11 and AC 25 have tests named for them; FRND-053, TRADE-110a and TRADE-113 are named. Scripted grep of every SPEC-018 MUST ID: none unnamed. SPEC-019: TRADE-002, TRADE-057, TRADE-058, TRADE-067 have no test naming them (not built or changed by these items; NOTE).
- L-001 / L-004: Spec Index shows SPEC-018 0.2.3 and SPEC-019 0.1.11; no spec changed in this diff.
- L-008: H-909 contrast numbers recomputed (above).
- L-011: builder defaults checked: the H-901 placement and the Dismiss focus return are marked *default, proposed* in code; "Taken from" under Sending is a builder choice not covered by H-913's text (unmarked; TRADE-114 doesn't place it), NOTE; the Ask text is SPEC-019 TRADE-004 (c) / AC 24 wording; the segment edge was the row's own example; "1 card hidden" and the separate "{X} cards hidden" line are SPEC-018 FRND-053 (b) *default, proposed*. None is labelled RJ's.
- L-013: not in scope (no handler added to a native-action element).
- L-014: SPEC-019 0.1.11 vs SPEC-010 SYNC-161: drift (above).

## Notes
- Shared notice engine: the H-901 CSS applies to every notice in the app while any dialog is open; that is what broke the deck editor and dialog-reopen tests (other screens).
- Full-suite run: `dialog-reopen.e2e.ts` "reload" and `redesign-h789.e2e.ts` "R-11" failed with ENOENT on trace files because the validator's emulator probe ran at the same time and cleared `test-results`; both pass when rerun alone. Environment, not code.
- `deck-detail-sections.scss`: the new `box-shadow:` line is indented 4 spaces instead of 6 (cosmetic).
- The trade banner sits outside `<main>` (between the header and `#main`), as TRADE-110a asks; no landmark wraps it.
- Probes were temporary files (`web/e2e/zz-validator*.ts`), deleted; the baseline worktree was removed.

## Retry 2

2026-12-06 · H-901 (retry 2) H-933 H-934 H-935 · FAIL (H-933, H-935; H-901 and H-934 PASS) · `ng test --watch=false` 173 files / 2675 tests passed, 0 `NG0` / unhandled (L-002; the first run had 1 failure in the untouched `shared/dialog-history.spec.ts` "AC 12" (`history.length` 2 vs 3), which passed alone and on a full rerun: flaky under load); `ng lint` clean; `ng build` ok; full `npx playwright test` 172 passed, 1 skipped, 0 failed (`deck-editor.e2e.ts` "H-711 desktop" and `dialog-reopen.e2e.ts` "OWN-113 (tablet)" pass, new `notice-dialog.e2e.ts` passes, `wishlist.e2e.ts` AC 1 passes); `npm run e2e:emulators` 1/1 passed (Java 21.0.13); validator probes run after the suite (temporary `web/e2e/zz-validator-h933*.e2e.ts`, deleted) · failures:
- H-933 · runtime / a11y · SYNC-161 (c) 0.28.3 "while a dialog is open, a notice must never cover the dialog's controls" and H-933's own request ("never cover a dialog's body or actions"). Input: 390 × 844, `/collection`, "Couldn't sync." showing (an error notice, stays until OK), first card tile's dialog (full-height sheet, no stepping). At rest the notice (y 86 to 156) sits over the card image only (no control under it; image is not interactive) and the head (12 to 78) is clear. But the sheet body scrolls under the notice: keyboard Tab / Shift+Tab through the dialog puts focus on **Move…** with 81% of its box under the notice (screenshot: focus ring hidden), and scrolling the body to put Move… at y 100 makes `elementFromPoint` at its centre land in `mat-snack-bar-container`. Expected: no dialog control (including a focused one) under the notice; actual: Move… (and any body control scrolled to the top) is covered. 1440 (notice 125 to 175 under head 77 to 117) and 768 (notice not moved, clear of the dialog) have no control under the notice.
- H-935 · spec-drift (L-001) · Accept "Spec Index and pins updated": [[Spec Index]] now says SPEC-013 pins SPEC-010 0.28.3 (H-935, pin-only), but [[Test Data]] (the spec itself) still pins `[[Accounts and Sync]] 0.28.2`. Same kind of lag, older: the index's SPEC-012 row says 0.28.3, [[Changelog]] itself pins 0.27.

## Retry 2 per item (Accept)
- **H-901** PASS: `notice-dialog.e2e.ts` at 1440 clicks Next card, Previous card and Close without `force` with "Couldn't sync." showing, and checks the notice box overlaps none of the head controls; the two tests the first try broke now pass.
- **H-933** FAIL (above). Its Accept items themselves pass: both e2e tests pass; at 1440 and 390 the notice overlaps no header control or action button after the open animation (e2e + probe); H-901 e2e passes; no new full-suite failure. The failure is the body-control cover the request and SYNC-161 (c) forbid.
- **H-934** PASS: `npx playwright test e2e/wishlist.e2e.ts` passes (nav `Decks, Collection, Wishlist, Friends, Tournaments`, from [[Wishlist]] WISH-001).
- **H-935** FAIL (Test Data pin, above). Otherwise met: SYNC-161 (c) and new (g) name the dialog rule and the banner exception with sources; SPEC-019 0.1.12 Impacts lists SYNC-161; Spec Index rows SPEC-010 0.28.3 and SPEC-019 0.1.12; pins in SPEC-005, 015, 016, 017, 018, 019 moved to 0.28.3; SPEC-010 pins [[Trades]] 0.1.12.

## Retry 2 lessons applied
- L-002: no `NG0` or unhandled error in either unit run.
- L-001 / L-004: Test Data pin lag found (above); Changelog lag noted.
- L-007 / L-003: SYNC-161 is named by no test (`grep -rl SYNC-161 web/src web/e2e` finds only `trade-notices.ts` and `fill-notices.ts`, not tests); the new e2e and unit tests name H-901 / H-933 only. Traceability gap folded into the H-933 follow-up row.
- L-008: the probe numbers above are from Playwright boxes, not estimates.
- L-011: H-189 attribution in SYNC-161 (c) is not an over-claim: [[Review H-189]] "Re-check round 3" reads "RJ decided finding 9: notices must show above an open dialog", and the spec says so and that it is the reviewer's note, not a verbatim quote. NOTE: "including a full-screen one … and stays readable there" sits inside the RJ-sourced sentence; a full-screen dialog is a case of "an open dialog" and "stays readable" carries over from 0.28.2 (c) unattributed, so it is not a new claim, but it isn't in the reviewer's words. The never-cover part is marked H-901 *default, proposed*.
- L-014: SPEC-019 0.1.12 Impacts → SPEC-010 SYNC-161 (g) says it; done.
- L-013: not in scope.

## Retry 2 notes
- The 390 limit the builder named ("may cover the top of a dialog's body when no clear place exists") does include controls once the body scrolls or a keyboard user tabs; see H-936.
- Servers: none left listening (4200, 8080, 9099, 4400, 5001 checked).

## Retry 3

2026-12-06 · H-933 (retry) H-935 (retry) H-936 H-937 · FAIL (H-936; H-933, H-935, H-937 PASS) · `ng test --watch=false` 173 files / 2672 tests passed, 0 `NG0` / unhandled (L-002); `ng lint` clean; `npm run build` ok; full `npx playwright test` 173 passed, 1 skipped, 0 failed (new `notice-dialog.e2e.ts` "SYNC-161 (c) (390)" Tab / scroll test passes); `npm run e2e:emulators` 1/1 passed (Java 21.0.13; TRADE-110a banner push assertions at 1440 and 390 pass); validator probes after the suite (temporary `web/e2e/zz-validator-h936*.e2e.ts`, deleted) · failures:
- H-936 · runtime / a11y · SYNC-161 (c) "never cover the dialog's controls" via H-936's own design ("the dialog starts below the notice and is that much shorter; its body scrolls inside"). Input: `/collection`, "Couldn't sync." showing, first card tile's (centred) dialog. Expected: the dialog fits below the notice and scrolls. Actual: only `.cdk-overlay-pane` is capped; `mat-dialog-container` / surface keep full height and lose their scroll container: 1024 × 700 surface 122 to 922, **Hide from friends** 780 to 824, off screen and unreachable (focusing it doesn't bring it into view; `elementFromPoint` misses it); 1440 × 800 surface ends 938, Hide from friends 788 to 832 cut at 800; 1440 × 900 surface ends 938 (only bottom padding cut, no control lost). Without the notice the same dialog scrolls inside (1440 × 800 scrollHeight 816, clientHeight 720). Filed H-938.

## Retry 3 per item (Accept)
- **H-933** PASS: "H-711 desktop" and "OWN-113 (tablet)" pass; at 1440 and 390 the notice overlaps no header control or action button after the open animation (e2e + probe: 1440 notice 64 to 114, head 154 to 194; 390 notice 64 to 134, sheet from 142); H-901 e2e passes; no new full-suite failure.
- **H-935** PASS: the retry-2 failure (Test Data pin) is fixed by H-937; the rest was met in retry 2.
- **H-936** FAIL (above). Its 390 × 844 Accept items pass: Tab / Shift+Tab (30 each way) put no focused control (plus 3 px ring) on the notice; Move… focused at 207 to 251, clear; scrolling the body to every 20 px leaves no visible control under the notice (Move… only reaches the notice's y once scrolled out of the body's clip, top 208); test named `SYNC-161 (c)`; full suite no new failure. "768 unchanged": 768 surface 152 to 994 in a 1024 viewport, fits. 1440 fails at shorter heights (above).
- **H-937** PASS: [[Test Data]] Depends on pins [[Accounts and Sync]] 0.28.3 and [[Your Decks Ownership View]] `pins:` and Depends on say SPEC-010 0.28.3, matching their Spec Index rows; [[Changelog]] (no Depends-on line; pins live in its history) records pin SPEC-010 0.28.3, matching the SPEC-012 row's deps.

## Retry 3 checks
- H-901: header controls clear and take real clicks at 1440 (e2e; probe clicked Next card with the notice showing).
- H-189: `elementFromPoint` at the notice's centre is the notice at 768 and 1440 (probe) and 390 (e2e).
- After OK on the notice the dialog returns to its normal place (1440: surface 45 to 855; 375 sheet: 12 to 812).
- `card-sheet.e2e.ts` `start()` hiding notices: isolates the measurement, hides no defect found. Probe at 375 × 812 with the notice showing: sheet at 142 to 812, a short slow head drag snaps back to 142, a quick flick closes it, OK on the notice moves the sheet back to 12. NOTE: a notice that arrives while a sheet is open moves the sheet down by the notice's height (by design of H-936, *default, proposed*); not covered by a test.

## Retry 3 lessons applied
- L-002: no `NG0` / unhandled error.
- L-001 / L-004: no spec version bumped; H-937 pins match the Spec Index (above). Remaining 0.28.2 mentions are history lines.
- L-007 / L-003: SYNC-161 is now named by `notice-layer.spec.ts` and `notice-dialog.e2e.ts` tests.
- L-008: every number above is from Playwright boxes in the probes.
- L-011: the H-936 placement is marked *default, proposed* in code; SYNC-161 (c) leaves placement to the builder.
- L-013, L-014: not in scope.

## Retry 3 notes
- Unit count 2672 (2675 in retry 2): H-933 tests replaced by the SYNC-161 (c) set.
- Servers: none left listening (4200, 4310, 8080, 9099, 4400, 5001 checked).

## Retry 4

2026-12-07 · H-936 (retry) H-938 · PASS · `ng test --watch=false` 173 files / 2672 tests passed, 0 `NG0` / unhandled (L-002); `ng lint` clean; `npm run build` ok; full `npx playwright test` 176 passed, 1 skipped, 0 failed (all six `notice-dialog.e2e.ts` tests pass, including the new `SYNC-161 (c) (1024x700)`, `(1440x800)` and the 390 "notice arrives while the sheet is open" test); `npm run e2e:emulators` 1/1 passed (Java 21.0.13; TRADE-110a banner assertions pass); validator probes after the suite (temporary `web/e2e/zz-validator-h938*.ts` / `.emu.ts`, deleted) · failures: none

## Retry 4 per item (Accept)
- **H-938** PASS. `/collection` card dialog with "Couldn't sync." showing (notice 64 to 114 at desktop sizes, 64 to 134 at 390). Pane, `mat-dialog-container` and surface now share one cap: 1024 × 700 max-height 562 px, surface 130 to 692, scrolls (800 / 562); 1440 × 800 cap 662, surface 130 to 792 (816 / 662); 1440 × 900 cap 762, surface 130 to 892 (816 / 762); 768 × 1024 surface 152 to 994, fits without scrolling; 390 × 844 sheet 142 to 844, `.sheet-body` scrolls (1190 / 636). At every size, Tab through every dialog control: each focused control fully inside the viewport, clear of the notice, and `elementFromPoint` at its centre hits itself (last control **Hide from friends** at 550 at 1024 × 700, 642 at 1440 × 800, 796 at 1440 × 900). A 20 px scroll sweep of every scroll container leaves no visible control's centre under the notice (controls scrolled past the surface's clip are hidden, not covered). Test named `SYNC-161 (c)`; 390 e2e passes; full suite: no new failure.
- **H-936** PASS. Its 390 × 844 Accept passes (e2e and probe above); 768 unchanged (fits); the 1440 short-height overflow from retry 3 is fixed (H-938).

## Retry 4 checks
- L-015, dialogs WITHOUT a notice (no `notice-clear` class on the wrapper, so no cap): card dialog 1024 × 700 (35 to 665, cap 630 as before) and 390 (12 to 844); deck editor discard confirm 1024 × 700 (284 to 417) and 390 (343 to 501, centred: opened during a navigation, so not a sheet); the dialog the Collection FAB opens with test data loaded ("Remove test data" / Cancel) 1024 × 700 and 390; on the emulators, friend card dialog 1024 × 700 (57 to 643) and 390 (sheet 12 to 844), trade picker (Add your cards, Add `<friend>`'s cards) 1024 × 700 (32 to 668, content scrolls) and 390 (150 to 844). Every focused control on screen, its centre hitting itself.
- With the notice showing, the discard confirm and the FAB dialog at 1024 × 700 and 390 sit clear of it (no `notice-clear` needed), no control under it.
- H-901: Next card, Previous card and Close take real clicks (no `force`) at 1024 × 700, 1440 × 800 and 1440 × 900 with the notice showing.
- H-189: `elementFromPoint` at the notice's centre is the notice at all five sizes.
- TRADE-110a banner: emulator suite passes (banner push and no-timer assertions).

## Retry 4 lessons applied
- L-015: probed at 1024 × 700 and 1440 × 800 (plus 1440 × 900, 768 × 1024, 390 × 844), Tab to the last control, `elementFromPoint`; also dialogs without a notice.
- L-002: no `NG0` / unhandled error.
- L-007 / L-003: SYNC-161 (c) is named by the new e2e tests at 1024 × 700, 1440 × 800 and 390.
- L-008: every number above is from Playwright boxes in the probes.
- L-011: the `--space-4` bottom margin for centred dialogs and none for sheets are not labelled RJ's anywhere (the brief to the validator calls them *default, proposed*); NOTE: the `styles.scss` comment states them without the words "default, proposed".
- L-001, L-004, L-013, L-014: not in scope (only `styles.scss` and an e2e changed since retry 3).

## Retry 4 notes
- The FAB probe opened the "Remove test data" prompt (the seed has test data), not the import wizard; the wizard itself wasn't probed.
- Servers: none left listening (4200, 4310, 4320, 8080, 9099, 4400, 5001 checked).
