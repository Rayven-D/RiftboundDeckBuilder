---
tags: [loop, validation]
---
# Validation H-1506 H-1507

2026-12-14 · H-1506 (spec-writer: [[Changelog]] SPEC-012 0.3.0 section H, [[Accounts and Sync]] SPEC-010 0.39.0 SYNC-188), H-1507 (builder: the What's new dialog) on `loop/H-1506-whats-new-dialog` at 5a90dbf6, base `origin/dev` 6f5bd806 · **H-1506 FAIL, H-1507 FAIL** · checks: both Accepts, V-008 (web), V-009, V-010, V-011, V-012 (`RGAPI-` grep), L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020, L-023, L-024 (part), L-025, L-029, L-030 · 3 failures

**Failures**
- spec-drift (H-1580, H-1506): LOG-003 and LOG-093 read as "never on `/changelog`"; LOG-084 lists no such exception. Input: signed in, cached release one older, load `/changelog` at 1440 x 900. Expected by LOG-003 and LOG-093: no dialog. Actual: the dialog opens (2 of 2 runs).
- traceability (H-1581, H-1506, L-011): the Summary and the Spec Index row say the defaults are in Open questions 8 to 16. LOG-081, LOG-082, LOG-084 (d) to (f), LOG-085, LOG-089, parts of LOG-086, LOG-087 and LOG-091, and SYNC-188 (c) and (d) are in none.
- traceability (H-1582, H-1507, L-003 and L-007): LOG-094 (MUST) and the Accept ask for e2e tests for ACs 14 to 23 by number. AC 22 has none. LOG-087, 088, 090, 091 and 093 are in no test title.

**Passed**
- lint clean; `ng test` 3743/3743, no `NG0` code or unhandled error; `npm run build` exit 0; `npm run test:rules` 122/122 (Java 21), with the AC 129 cases.
- Emulator e2e (`FUNCTIONS_DISCOVERY_TIMEOUT=60`): the repo's 29/29.
- Temporary emulator probe, restored session on `/tournaments`: `Oh, cool!`, Escape, backdrop and Back each made 1 request carrying the field and changed only `lastSeenRelease`, `updatedAt` and `syncedAt`; the path stayed; a reload showed no dialog. Offline: the log held the new value, pending; back online the cloud got it. A second device at 390 showed no dialog. A swipe on the handle recorded the release. `0.0.99` was kept.
- AC 22 by hand in the emulators: Set a password, then What's new, at most 1 dialog open. The probe's last step failed because it pressed Enter before focus had reached the button; with a wait for focus (plain e2e probe) Enter closes the dialog and focus goes to `<main>`.
- Plain e2e, 9 files with my probe (`whats-new-h1507`, `shell-home-h1420`, `page-bound-notice-h1081`, `notice-dialog`, `dialog-reopen`, `sheet-height`, `redesign-h788`, `fade-click`): 102 passed, 1 skipped, 1 failed (`notice-dialog.e2e.ts:69` at 1440x800, H-1509).
- L-020, that test with `--repeat-each=4` at both sizes: 3 of 8 failed on the branch, 4 of 8 with dev's `styles.scss` and `changelog-page.ts` put back (the rest of the branch kept). The builder's "flaky before too" holds.
- LOG-088 at 390: a touch swipe on the title, and on the content at its top, closes the sheet; on scrolled content it scrolls; Back, backdrop and Escape close it.
- `/changelog` (ACs 1 to 13): screenshots at 1440, 390 and 320, dark and light, are byte-identical with dev's page component and styles; the HTML differs only in a class and an attribute.
- `styles.scss`: under a notice at 1440x900, 1440x800 and 1024x700, the Add deck, Sign out, Account Information, Add cards and card dialogs (the card dialog on the branch only) sit within the window, and the first four have the same boxes as with dev's styles. Only What's new moved: with dev's styles at 1440x800 its surface ended at 829 px, past the window; now 792 px.
- L-023: Chrome's tree gives `dialog` "What's new", `region` "What's new entries" and `button` "Oh, cool!" at 1440 and 390; no name matches `/\s,/`.
- H-1506: RJ's message is verbatim in both places, and every quote in the LOG-080 to LOG-091 Source cells is in it. ACs 14 to 23 and 129 are Given/When/Then. No live pin of SPEC-010 0.38.3 or SPEC-012 0.2.1 is left; older versions are dated history. Spec Index versions match; the paren counts that are off are off on dev too; new wikilinks resolve. [[API Contracts]] 1.81 is used once.
- V-010, V-011: no hits. No untracked file before the build. No evidence PNG rewritten; temporary files deleted; nothing left on 8080, 9099, 5001, 4321 or 4377.

**Not run:** the full plain e2e suite (told not to repeat it). The builder's 529 passed, 1 skipped, 1 failed is not confirmed here.

**Notes (not failures)**
- H-1508 stands: AC 22's first Given can't be reached.
- The `users/{uid}` table in [[Firestore Data Shape]] lists neither `lastSeenRelease` nor the older `username`.
- In the screenshots the entry titles (`<h3>`) look as large as the dialog title (`<h2>`) or larger. A taste call for RJ.
- The privacy notice line and the rules-first deploy order still gate production (SPEC-010 Open question 37 (c), SYNC-188 (f)).

## Retry 1

2026-12-15 · H-1506, H-1507, H-1508, H-1580, H-1581, H-1582 at 01edf85e · **PASS (all six)** · checks: the three earlier failures, the diff from 55019bfc, L-003, L-007, L-011, L-001 and L-019 (scripts), tsc, lint, the 3 What's new unit specs, the What's new e2e file, the emulator suite · 0 failures, 1 follow-up row (H-1583, P3)

- Scope: `git diff 55019bfc HEAD` touches `brain/` and two e2e files only; no app code, unit test or rules change, so the first run's full unit, build and rules results stand.
- H-1580: LOG-003, LOG-084 ("Any route"), LOG-093, the Summary and AC 24 agree: for a signed-in user the dialog opens on any page, `/changelog` included. Open question 17 calls it the orchestrator's choice, not RJ's. AC 24 passes at 1440 and 390.
- H-1581 (L-011): each default clause of LOG-080 to LOG-094 is in Open questions 8 to 25, and SYNC-188 (a) to (g) in SPEC-010 Open question 37. RJ's message is still verbatim in both places, the Source-cell quotes match it, and no new clause is attributed to him.
- H-1508: AC 22's three Givens can be reached under SYNC-154 and LOG-085, and LOG-084 (d) says why Choose a username is never due with What's new.
- H-1582: three emulator tests titled AC 22 pass (older release, no release, a dialog the user opened first with Firestore held); each checks that at most one dialog was open. LOG-080 to LOG-093 are each in a test title, and I read the newly titled tests: each asserts what its ID says, for the part its title names.
- The released-name Given has a unit test only. Judged enough: H-1582 asked for the other two cases, AC 22 has e2e tests by number, and the unit test drives the real `SyncService`. The e2e is in H-1583.
- Runs: tsc (app, spec) and lint clean; unit 43/43, no `NG0`; `whats-new-h1507.e2e.ts` 21/21; emulator suite 32/32 (`FUNCTIONS_DISCOVERY_TIMEOUT=60`).
- Versions stay 0.3.0 and 0.39.0 by the orchestrator's decision (unmerged), so "version bump, pins" in the rows was not checked as a failure. No stale live pin.
- H-1583 also holds: AC 24's second Given (nothing recorded while the dialog is open) is not asserted, and one changelog phrase is out of date.
