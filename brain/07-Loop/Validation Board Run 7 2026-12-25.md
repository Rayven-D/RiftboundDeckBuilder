---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board Run 7 2026-12-25

**Summary (final state, round 2, b95e7944)**
- **PASS:** H-1779, H-1754, H-1756, H-1781.
- **PASS with one deviation:** H-1654, H-1657, H-1660 had one full round on the final code instead of two. Decided by the Session Orchestrator, not by RJ.
- **H-1742: not PASS yet, stays on `verify`.** One step is open: L-020's new sentence, added by the Setup session once this branch is in dev. Everything else in its Accept passes.
- No test was run for this note. All results are reused from GitHub and from one emulator run on the PC.

## Round 1 (reading)

**Summary**
- Branch `claude/board-run-7-tests-69e9d0` at e25ffae5, base 693a428d. By reading and from saved GitHub results. No test, build, lint or type check was run here.
- **H-1781: FAIL.** Lint and types were 0 at 4fe488a4. Two test files changed after that, and no camera test has run since the type fixes.
- **H-1742: FAIL.** The trial passes and two runs shared one server. L-020 is not changed yet (decided: another session gets the text). One memory figure in the proposal note is wrong. GitHub staying as it is is not a failure.
- **H-1779, H-1754, H-1756, H-1654, H-1657, H-1660: no PASS yet.** Repeats of 20 and the full run are open. Findings below.
- No app code changed (`web/src` and `shared/` have no diff).

### Failures
| Category | Check | Expected | Actual |
|---|---|---|---|
| accept-unmet | H-1781 Accept: lint and types 0, camera tests still pass | Shown on the final code | Lint and types: GitHub run 51876317429 (4fe488a4) only; `fake-camera.ts` and the misread test changed in ce328c4a. Camera tests last ran at 64e04a99, before the type fixes. That run had the misread file failing 6 of 6 |
| accept-unmet | H-1742 Accept: "L-020 is changed for those 13 files only" | New wording in Validator Lessons | L-020 still says never two Playwright runs at once in one checkout |
| wrong-claim | Proposal Splitting Browser Test Runs: "The server alone used 3.6 GB" | The server's own memory | 3,558 MB was the whole machine's used memory with the server up, system and runner included |
| unbacked-claim | H-1754 row: the lost "a" "is the scanner, H-1920 (board run 6), with a browser test of its own there" | An H-1920 row and test | Not found on any branch or worktree checked, on their boards or in `web/e2e`. Only "`next_id` goes on at H-1920" |
| unbacked-claim | Browser Tests note: Linux reads the default card "in both filters" | A statement for any card | Shown for one card (VEN-177/166). The misread test's header says GitHub's machines read a code "in one filter only". The two disagree |

### Did a test get looser?
- No wait, timeout or limit changed. The 2500 ms check is unchanged.
- Low confidence: stricter (checks that only `adapt` read the code). The fake card is now `pale`.
- Misread: new check that the alt art was added at least once. But the `missed` option puts the lost "a" back into every answer, so this test can no longer catch the plain print being added. It failed for that 6 of 6 at 64e04a99. The cards are now `light`, so a misread that only one filter reads is no longer tried here.
- `marks-compat-h1559.emu.ts`: two test records gain `deleted: false` (a type fix). No check changed. Not run.
- Other type and lint fixes: no change in what is checked.

### H-1756: can the tests fail?
Yes, by reading. Every change of the list is recorded every 10 ms and the whole sequence must equal the six expected steps. A gained copy, a wrong card or a second count adds a step. Not shown failing against broken code. The countdown variant does not check that the next card was laid inside the countdown.

### Numbers and causes
- Backed: 408 of 408; 340 s and 401 s; 6.0 and 4.6 GB (whole machine); H-1756 6 of 6; H-1654 10, 40 and 10; H-1657 10; H-1660 20 (10 per size); 6 lint and 45 type errors; the old picture 3 of 3 on both systems; the new picture 3 of 3 on both.
- H-1754 "failed 6 of 6, `adapt` loses the a": backed by the scan logs (Otsu lost it too, twice per run at 1.4 s a read).
- H-1754 "Farron locked about 15.2 s after it was laid": the log has no time for laying the card, so not verified. It fits: Farron is in the list and was counted as missed. A second saved failure (519ab938) looks the same.
- H-1779 row "opens 900 to 1470 ms": saved logs also show 836 and 1548 ms. The font cause is worded as likely in the code, which is right.
- "Passed on the laptop" figures and "dev 3 of 3, 2 of 2": not verified.

### Lint, types, workflow, E2E_BASE_URL
- `ng lint` takes `e2e/**/*.ts`; the e2e tsconfig includes every `.ts` there and both Playwright configs, and extends the project's paths. No other code files are in `web/e2e`.
- The workflow step has no `continue-on-error`, so a type error fails the job. Imports need only `web`'s packages. `data/cards.json` is read but `data/**` is not in the workflow's paths.
- `E2E_BASE_URL` unset: same server and address as before. Set but empty: the address becomes empty. The emulator config uses the same name, so a left-over value points a plain run at that server.

### Notes
- L-041: that a real card is read by `adapt` only is assumed from the AC's example; `pale` is a made-up picture.
- Not yet run since changed (known): whats-new, collection-price, misread. `marks-compat-h1559.emu.ts` runs on the PC later.

### Checks
- Read: the diff, the eight rows, the three notes, rows H-1712, H-1750, H-1753.
- From GitHub's saved results: runs 51875553293 (64e04a99), 51875830130 (68b96ecf), 51876317429 (4fe488a4), older logs and scan logs.
- Pre-check PASS, 0 warn (given). V-012 `RGAPI-` grep on the changed folders: nothing.
- Lessons applied: L-001, L-003, L-041. L-020: its rerun was not allowed.

### Skipped (memory limit on this PC)
V-008 (lint, build, unit), types, every browser, emulator and rules test, the L-020 rerun, and L-027 (scan logic did not change).

## Round 2 (reading, final)

Branch at b95e7944, base origin/dev 228bb5a2. Counts are taken from the saved logs, not from the rows.

### Is the code tested the code on the branch?
- The runs were made on commits that add only workflow files and scripts on top of b80faf01 and 2bb518f8.
- b80faf01 to HEAD, outside `brain/`: three lines of element types in two browser tests, and `camera-scan-shake-a-h1915.e2e.ts` removed by the merge of dev. No app code. The full round can be reused.
- 2bb518f8 to HEAD, outside `brain/`: only that removed file. Lint and types still count.

### Repeats (run 51892806897, b80faf01): 230 passed, 0 failed, 0 skipped, retries off
| Item | Result |
|---|---|
| H-1779 | 20 of 20 for each of two tests. The full-code test checks that only `adapt` read the card, and the 2500 ms check is unchanged |
| H-1754 | 20 of 20 at each speed. All 40 logs: alt art added 6 of 6, other card added 6 of 6, no question, no plain card on the list at the end |
| H-1756 | 20 of 20 for each of two tests |
| H-1654 | (1) 10 of 10, and 20 of 20 for the two other AC 61 swap tests; (2) 10 of 10 for each of four tests; (3) 10 of 10 |
| H-1657 | 10 of 10, alone |
| H-1660 | 10 of 10 for the test that failed ("a press with no card"), 10 of 10 for the double tap test, alone |

### Full round (run 51892843555, b80faf01)
- 37 jobs green, 1159 passed, 13 skipped, 0 failed. All tests of these items ran in it once and passed.
- The 13 skipped: 6 measurements (AC 189), 4 shake counts (H-1915), and one each of the idle heat time, the star count and the page header pictures. None belongs to these items.
- One of the 1159 is an expected failure: AC 161 at 3 s a read, marked as a known limit by H-1600. The same on dev.
- Not in the round: `camera-scan-shots-h1777` (pictures only, off by default) and five emulator files: `marks-compat-h1559`, `camera-scan-signout`, `displayed-cards-h1892`, `new-deck-draft-h1829`, `password-sign-in`.

### Lint, types, build, units (run 51893376971, 2bb518f8)
- Types 0 errors, lint "All files pass", build done, 5271 unit tests and 2 speed tests passed, the two changed files 21 of 21.
- The unit log has NG0956, NG0955 and NG0912 warnings and no unhandled error. This branch changes no app code.

### Emulators on the PC
`marks-compat-h1559`: 9 of 9 on 91840109, as given. A try before it failed 9 of 9 because the browser could not start; no test ran in it. The run is from before the merge of dev, which changed `functions/src/trades.ts`. It proves this branch's type fix, not the merged code.

### Round 1 failures
| Round 1 | Now |
|---|---|
| H-1781: not shown on the final code | Fixed: lint and types 0 on 2bb518f8, camera tests green on b80faf01 |
| H-1742: L-020 not changed | Open, as agreed. Not a new failure |
| Proposal note: "the server alone used 3.6 GB" | Fixed: it now says the whole machine |
| H-1754 row: H-1920 not found | Fixed: H-1920 and `camera-scan-lost-a-h1920.e2e.ts` came with board run 6 and are in dev |
| Browser Tests note: "in both filters" for any card | Fixed: it names the card of H-1779, and the misread test says "some codes" |

The H-1756 countdown test now also checks that the next card was laid inside the countdown.

### Did a test get looser than on dev?
- No check, limit or wait was removed or widened.
- Misread: the workaround of ce328c4a is gone, so the plain print on the list fails the test again. One check is new (alt art added at least once). The cards are now `light`, so a dark print read by one filter is no longer tried here.
- The misread test looks at the list at the end. In the lost "a" test of the same round the plain print was added first and put right at normal speed. The misread test would not see that.
- Low confidence: stricter. `fake-camera.ts`: the new `pale` card and types only. `camera-scan-extra-h1780`: two tests added. `marks-compat-h1559.emu`: `deleted: false` in two records, no check changed.
- `redesign-h788`: one listener is removed by name instead of all; the same effect.

### Rows and notes
- The numbers in the eight rows match the logs. The decisions are named as the Session Orchestrator's.
- "Several full rounds on 2026-12-25" (H-1654) is right: the saved logs hold many, on earlier code. In those logs the AC 109 and AC 17 tests also failed now and then, before their fixes; AC 61, AC 54 and AC 116 did not.
- Correction to round 1: H-1660's 20 runs are 10 for each of two tests, not 10 for each size.
- Proposal note, two old lines: "Shared state" still says the config always starts its own server and that sharing needs an option, and the Summary says the run time was not measured. The option exists and the trial measured it.
- H-1742, "separate outputs": the trial log shows a different `--output` for each run and one address for both (116 and 88 passed, twice).

### Board after the merge
Against dev, only the eight rows differ. No row is missing or added, and the order is the same.

### Lessons and skipped
- Applied: L-001, L-002 (log only), L-003, L-020 (the repeats), L-037, L-041.
- Skipped because of the limits: my own lint, build, unit, types, browser, emulator and rules runs, and the L-020 rerun on the base. L-027 does not apply: this branch changes no scan code.
