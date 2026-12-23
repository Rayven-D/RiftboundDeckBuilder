---
tags: [loop, validation]
updated: 2026-12-23
---
# Validation H-1607 H-1577

2026-12-23 · H-1607, H-1577 · FAIL · commit e1ceb2f6, base origin/dev 233ca29d · lint, `npx eslint` on the touched e2e files, build, unit (4049), full `npx playwright test` (766), AC 61 x 168, misread e2e 40 + 40, misread e2e on the base (10), reruns of 3 e2e failures on HEAD and base, L-001 pin scan, L-007 traceability grep, docs · 3 failures (traceability, pins, docs) + 1 pre-existing test failure on dev · RJ's try on the stand (H-1607 Accept) not checkable here

The diff since origin/dev is the 14 files of these items only (scan code, its tests, `fake-camera.ts`, SPEC-020 0.6.3, Spec Index, TCGplayer Prices pin, API Contracts v1.100 / v1.101, Session Log). The builder ran no full browser run, so nothing was reused: every run below is mine.

## Checks run
- **V-008 lint:** PASS (`npm run lint`: all files pass). `npx eslint` on `camera-scan-misread-h1607.e2e.ts`, `camera-scan-idle-heat-h1608.e2e.ts`, `fake-camera.ts`: clean. `camera-scan-strip-h1569.e2e.ts`: 2 errors (line 72 `no-useless-assignment`, line 191 `consistent-type-definitions`), both also on origin/dev's copy of the file and outside the added lines (1794 to 1868): pre-existing, see Notes.
- **V-008 build:** PASS (`npm run build`).
- **V-008 unit / L-002:** PASS. 242 files, 4049 of 4049; no `NG0` code and no unhandled error in the output.
- **Full browser run** (`E2E_PORT=4327 npx playwright test`, 1.9 h): 761 passed, 3 failed, 2 skipped. Every camera-scan file passed, including the H-1607 misread test (6 + 6), the stack e2e, AC 121 and the six H-1577 tests (strip-h1569 :1797 x3, :1824 x3); the known flakes strip-h1569 :741, :1048, :1657 and stack-h1600 :223 passed. The 3 failures are outside the diff (see L-020 below). Skipped: the H-1608 probe (inert without `H1608_SECONDS`, its `beforeAll` builds nothing) and one older skip.
- **L-020 reruns** (`--repeat-each=4`, alone): `shell-home-h1420.e2e.ts:106` failed 4 of 4 on HEAD and 4 of 4 on origin/dev (clean worktree, own `npm ci`): it expects "Last updated [set on release: date dev → main ships prices]" and gets "Last updated December 23, 2026" since the 0.0.9 release commit `9b23243a` dated the privacy notice. Pre-existing, deterministic: proposed row. `notice-dialog.e2e.ts:69` (SYNC-161 (c)): HEAD 1024x700 2 of 4, 1440x800 0 of 4; origin/dev 1024x700 4 of 4, 1440x800 1 of 4. Pre-existing, already H-1509 and H-1493.
- **AC 61 wrong-card batches (L-027 shaking runs):** PASS. `AC61_ALL=1 camera-scan-left -g "AC 61" --repeat-each=4`, twice: 84 of 84 and 84 of 84 (168 runs; three cards incl. OGN-265/298 at three spots, list open and closed, 1 % shake every 120 ms, real reader).
- **H-1607 Accept, misread at 40 tries each:** PASS. `H1607_TRIES=40 camera-scan-misread-h1607.e2e.ts`: normal speed 40 added, 0 asked before, **0 questions over the lying card**, 40 laid-on cards added, 0 missed, list exactly as added (no second copy, no wrong card); 1.4 s a read with confidence 20: the same, 40 / 0 / 0 / 40 / 0. The same test on origin/dev's scan code (test and `fake-camera.ts` copied into the base worktree, 10 tries, normal speed): **7 of 10 asked over the lying card**, 3 laid-on cards asked instead of added; it fails as it should, so the test is not empty (the builder reported 10 of 10).
- **H-1607 Accept, Skip and "a different card laid on top":** PASS. Unit `scan-stack.spec.ts` H-1607 block (6 tests: no question in and after the countdown, with its own name read now and then, a different card asked by partial code and added by a sure read, Skip over the unmoved card keeps it the last card, A-B-A with B's code in the band, Skip after a move keeps the old rule) passed in the unit run; the e2e above adds all 80 laid-on cards.
- **H-1607 Accept, stack e2e:** PASS in the full run (all `camera-scan-stack-h1600` tests, AC 157 included).
- **H-1607 Accept, RJ tries it on the stand:** SKIPPED (needs RJ and the stand). The item parks as `verify` for that try.
- **H-1577 Accept:** PASS. e2e strip-h1569 :1797 (best guess: list x99, live region "You can add up to 99 copies of one printing at once.", said again, no "Now 99."; Skip: x99; another card: Jinx x1, Viktor x99) and :1824 (Change printing 1 s into the countdown, three ways: (f3) with a running countdown); unit `scan-decider.spec.ts:737`. The string equals `ADD_LIST_TEXT.atMax` (`web/src/app/shared/import/add-list.ts:43`).
- **L-003 / L-007 traceability:** FAIL, see Failures 1. Scripted grep of every `| SCAN-nnn | MUST |` ID (96) and every AC number of SPEC-020 against `it(` / `test(` / `describe(` titles in `web/src` and `web/e2e`: every MUST ID is named; **unnamed ACs: 168, 169** (both new in 0.6.3). Numbers 131 and 137 to 149 are not ACs in the spec.
- **L-001 pins:** FAIL, see Failures 2. SPEC-021 `pins:` has SPEC-020 0.6.3; Spec Index SPEC-020 version cell 0.6.3; no board "Current pins" block and no other live spec Depends-on pins SPEC-020. The Spec Index SPEC-021 row's Depends-on cell still says SPEC-020 0.6.1 (also 0.6.1 on dev: stale since 0.6.2).
- **L-025 API Contracts:** header 1.101; v1.100 has a section note and a changelog line, v1.101 a changelog line; no earlier change uses either number. The "is unchanged" re-check (L-001 proposed) fails, see Failures 3.
- **L-011:** PASS. Every new clause is labelled *default, proposed*, no RJ words; Summary bullet, changelog line and Spec Index cell say so; the new defaults are in Open question 35 (r6) and (r7); (r6) keeps the best-guess text as RJ's to decide.
- **L-014 strings:** PASS. "Is this the right card?" and "You can add up to 99 copies of one printing at once." equal the code; no quoted string was changed.
- **L-019:** PASS (SPEC-021 `pins:` edited, no brackets; balanced as on dev).
- **L-030:** the full run rewrote 14 evidence PNGs in `brain/07-Loop/`; restored with `git checkout`. `git status --short` clean before this note.
- **CRLF:** PASS. The five edited brain files are CRLF on every line (662, 50, 283, 2277, 29).
- **L-027, real card images and wrong printings:** SKIPPED (no real-image harness in the repo: the fake camera draws text cards only, and the "stand profile" with real images is H-1603, not started). The change narrows when a partial code asks; the shaking batches, the misread e2e and the full scan e2e are the evidence instead.
- **Servers:** every run's `ng serve` stopped with its run; ports 4327 and 4328 free at the end; the base worktree was removed.

## Failures
1. **traceability (L-003, L-007), builder:** AC 168 and AC 169 (SPEC-020 0.6.3) are named in no test title. Expected: a test whose title names "AC 168" (the misread e2e and the `scan-stack.spec.ts` H-1607 tests the AC cites) and "AC 169" (strip-h1569 :1797, `scan-decider.spec.ts:737`). Actual: the misread e2e names AC 157, the x99 e2e names SCAN-053 (a) and Open question 35 (r6), its describe names AC 167.
2. **pins (L-001), spec-writer:** [[Spec Index]] SPEC-021 row, Depends-on cell: expected "SPEC-020 0.6.3" (as SPEC-021's `pins:`), actual "SPEC-020 0.6.1". Stale since 0.6.2 (H-1576's validation missed it).
3. **docs (L-001 "unchanged" re-check, L-025), builder:** [[API Contracts]] changelog v1.100 says "SPEC-020 0.6.1 unchanged", but this change moves the "Camera card scan" heading from 0.6.2 to 0.6.3 and SPEC-020 0.6.3 adds SCAN-028 (c) to (e); v1.101 cites "SPEC-020 0.6.2 Open question 35 (r6)", but the built text is recorded in 0.6.3. Expected: both lines name 0.6.3 and the heading's pin move. Actual: 0.6.1 / 0.6.2.

## Proposed rows (validator does not edit the board; IDs reserved H-1700 to H-1709)
- **H-1700** · P1 · builder · from validator · depends none · Test titles name SPEC-020 AC 168 (misread e2e, `scan-stack.spec.ts` H-1607 tests) and AC 169 (strip-h1569 x99 tests, `scan-decider.spec.ts` H-1577 test) · Accept: a scripted grep of test titles finds AC 168 and AC 169; those tests still pass.
- **H-1701** · P1 · spec-writer · from validator · depends none · [[Spec Index]] SPEC-021 Depends-on cell pins SPEC-020 0.6.1; SPEC-021 pins 0.6.3 · Accept: the cell says 0.6.3 and an L-001 scan of SPEC-020 pins is clean.
- **H-1702** · P1 · builder · from validator · depends none · [[API Contracts]] v1.100 says "SPEC-020 0.6.1 unchanged" and v1.101 cites 0.6.2 for (r6); both belong to 0.6.3, and neither says the "Camera card scan" heading moved 0.6.2 → 0.6.3 · Accept: both lines name 0.6.3 and the pin move; header and labels still 1.101 / 1.100.
- **H-1703** · P0 · builder · from validator · depends none · `shell-home-h1420.e2e.ts:106` fails 4 of 4 on origin/dev 233ca29d: it expects "Last updated [set on release: …]" on /privacy, and release 0.0.9 (`9b23243a`) dated it "Last updated December 23, 2026" · Accept: the test passes 4 of 4 with `--repeat-each=4` on dev and still checks the dates read like What's new.

## Notes
- `notice-dialog.e2e.ts:69` at 1024x700 now fails 4 of 4 on origin/dev (alone); H-1509 calls it flaky. Added evidence only; no new row.
- `camera-scan-strip-h1569.e2e.ts` has 2 ESLint errors (lines 72, 191) on dev too; `npm run lint` does not cover `e2e/`. Not filed.
- Behaviour to watch on the stand: while the last card lies unmoved, a partial code never asks, so a card swapped in with no movement the picture check sees (a same-art twin, a star print) and read only partly is not asked about. On a stand the hand moves the picture; the fake camera's instant swaps did not show it (80 of 80 laid-on cards added).
- The builder's claims hold: misread 40 / 40 with 0 questions and 0 second copies, unit 4049, build and lint. The base comparison gave 7 of 10 asked, not 10 of 10.
