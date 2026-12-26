---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board Run 7 2026-12-25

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
