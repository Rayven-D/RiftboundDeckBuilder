---
tags: [loop, validation]
updated: 2026-12-25
status: done
---
# Validation Board Run 2026-12-25-6

H-1853, H-1758, H-1844, H-1768 (steps 2 and 3), H-1920 · `claude/board-run-6-scanner-c45841` at 79ea1c29, base 693a428d. By reading and by GitHub's test results only: no test, build, lint or browser was run on the PC.

## Verdict
| Item | Verdict |
|---|---|
| H-1853 | **FAIL**: a late `a` read of an older frame can turn another card's row into the alt art (H-1911); one stale spec row (H-1912) |
| H-1758 | PASS |
| H-1844 | **FAIL (spec only)**: the 17 px cap is in no Open question (H-1913). Code and Accept pass |
| H-1768, steps 2 and 3 | PASS. Steps 1 and 4 not judged |
| H-1920 | PASS except the PC measurement |

## Checks
- **Test results, reused from the builder (4e783c0d).** 79ea1c29 changes `brain/` only (`git diff --stat`). GitHub run 51878490576 runs that commit plus workflow files only. Job logs read: types, lint and build green; unit 319 files, 5039 tests, and 2 speed tests; `camera-scan-lost-a-h1920` 12 of 12 (3 repeats); the rest of the camera set 521 passed, 8 skipped, 1 failed (H-1779, older). The new file on the app of a1635a67: 2 of 4 fail, both at normal speed (plain card on the list, a question open).
- The unit output's `NG0912` and `NG0955` warnings come from files this branch does not touch.
- Run 51878478570 (4e783c0d merged with 4fe488a4, plus workflow): `camera-scan-misread-h1607` 6 of 6.
- **AC 61 wrong-card batches: not run.** The camera set ran with `AC61_ALL=1`, so the 21 AC 61 tests passed once each. The two `--repeat-each=4` batches (168 runs) are not in it: SKIPPED.
- **SKIPPED, for the PC:** the lock checks of [[Validation Checks]] on real card pictures (wrong-printing count, swaps), H-1920's old order against new and reads until a card is added, false `a` reads.
- V-009, V-010, V-011 by reading the diff: no new dependency, host import or meta figure.
- L-007 by script: all 124 MUST IDs of SPEC-020 have a test title.
- Pre-check: PASS. Its WARN (API Contracts still 1.114, no changelog line) waits for the last merge of `dev`, on the Session Orchestrator's order, as SPEC-020 0.11.0 does.
- New text is marked *default, proposed*; nothing new is put down as RJ's decision.

## Failures
| Row | Item | Category | Check | Expected | Actual |
|---|---|---|---|---|---|
| H-1911 | H-1853 | runtime | L-027, SCAN-112 (h), SCAN-186 (b) | A read of a frame from before another card was laid never changes that card's row | Found by reading, not run. `ScanDecider.lateRead` has no frame time (`scan-loop.ts:499`), and `lock` calls `corrected` (`scan-decider.ts:1539`, `:1552`), which checks only the state now. X-a lies, its read is slow; plain X is laid on it, read first and added; then the X-a read ends, sure: X's copy moves to the X-a row. The list shows 1 card where 2 were laid. Before this branch it gave both rows. Needs two reads ending out of order |
| H-1912 | H-1853 | spec-drift | L-001 | No row of SPEC-020 states the old rule | The tuned-defaults row "Held card taken back" still says another print of the last card needs both filters or the app asks; SCAN-186 (b) now moves the row for an `a` print over an unmoved card |
| H-1913 | H-1844 | docs | L-011 | Every new *default, proposed* clause is named in an open Open question | SCAN-123 (b)'s number growing from 14 to 17 px (AC 242) is in none |

## Notes (no row)
- The H-1920 row's "150 lays, plain card added 134 times before, 0 after" has no saved script or output. "6 of 6 red before" is run 7's result and was not checked here.
- H-1920's Accept also says scanning is not slower (no more reads until a card is added): not measured; part of the PC measurement.
- Two reads by one filter, even at low confidence, now move a plain card's row to the alt art with no question and no sound. The rate of false `a` reads on real card pictures is still to be measured.
- SCAN-186 (c), by reading: a second card whose name is nearly the same as the last one's, its code read by one filter below confidence 60, may get neither an add nor a question, because the name read also stops SCAN-052 (e).
- AC 243's browser test at 1.4 s passes on the code before too; only the unit test proves H-1920 (as the row says).

## Retry 1
At 09452cfb. By reading, GitHub's results, and one small Node script outside the repo that calls the real `ScanDecider` with made-up reads and pictures. No build, test run or browser on the PC.

| Item | Verdict |
|---|---|
| H-1853 | **FAIL**: SCAN-186 (b), (d) broken in five cases (H-1915) |
| H-1911 | **FAIL**: the case with movement the scan acts on is fixed; the others are not (H-1915). API Contracts (H-1916), Open question 54 (f) (H-1917) |
| H-1912 | PASS: the row names the `a` print case and SCAN-186 |
| H-1913 | PASS: Open question 56 (a) |
| H-1844 | PASS |
| H-1920 | PASS |
| H-1758, H-1768 steps 2 and 3 | Unchanged since their PASS |

### Checks
- **Results, reused from the builder (ff22a4a7).** GitHub run 51884569164 ran on c9564676, which is ff22a4a7 plus workflow files only. Read in its logs: unit 319 files, 5041 tests, and 2 speed tests; AC 61 twice, 8 jobs of 21, 168 of 168; `camera-scan-lost-a-h1920` 4 of 4. The job with H-1779 shows green but has 1 failed test, marked as known. Later commits change `brain/` only.
- Since 79ea1c29 only `scan-decider.ts`, `scan-loop.ts` and `scan-one-row.spec.ts` changed in `web/`.
- **The two new unit tests prove the fix for a seen movement.** Without the frame time the script moves the row, so both would fail on the code before.
- **Clock:** the frame time, the picture check and the late read all use the loop's `now()`.
- **Late corrections with no movement are kept** (AC 235): a card's reads start only after its picture stands still, so their frames are never older than `laidAt`. A pause drops the reads before it (`forgetReads`). Skip, a choice and an extra copy clear `justRead`.
- **H-1920's Accept:** unit test, browser test at both speeds and camera files met. Reads per add with Riot's pictures: 4.58 to 4.06 and 4.88 to 4.72. In the simulation 3 of 48 cases needed 1 to 2 % more; the note and Open question 56 (b) say so.
- The known limit is marked *default, proposed* in SCAN-186, AC 244 and Open question 54, and never put down as RJ's.
- H-1914 is right: `lateRead` checks the last card, the pile and the `a` and `*` twins, not codes one character off. The script adds RAD-078 after RAD-028.

### Failures
| Row | Item | Category | Expected | Actual (script) |
|---|---|---|---|---|
| H-1915 | H-1853, H-1911 | runtime | X and X-a both on the list | `UNL-113 > UNL-113a`, one card: X laid after `guideMoved`, after `interrupted`, or as the fifth movement in 6 s, then a late X-a read; and X-a laid on X while a movement waits, or within 1.5 s of `guideMoved`, with no late read |
| H-1916 | H-1911 | docs | API Contracts gives `lateRead`'s frame time and rule | `lateRead(read, now)` |
| H-1917 | H-1911 | docs | Open question 54 (f) covers both orders | Only the order where the `a` print is added first |

### Notes (no row)
- "The new order does no harm" rests on 84 pairs. The median time to add at 1.4 s a read was 3 % longer (3392 to 3506 ms), the mean shorter; the note shows both. Its raw results and the simulation script are not saved, so the figures were checked only for adding up.
- With the new order OGN-151a was first added as the plain OGN-151. The note says the fault H-1920 fixes did not occur; the reads behind that lay are not saved.
- SCAN-151 and SCAN-158 still say a code like the last card's, read by one filter, only leads to a question. SCAN-153 and SCAN-186 (b) carry the exception for the `a`.
- API Contracts' version, pins and changelog line wait for the last merge of `dev`, on order.

## Retry 2
At da594b28 (dev 8707147b merged). By reading, GitHub's results, and small Node scripts outside the repo on the real `ScanDecider` with made-up reads and pictures. No build, test run or browser on the PC.

| Item | Verdict |
|---|---|
| H-1915 | PASS: all five cases give two cards |
| H-1911 | PASS |
| H-1853 | PASS |
| H-1916, H-1917 | PASS |
| H-1768 step 1 | PASS as a measurement that claims no more than its numbers. Its Accept is not fully met: no result for blur, 74 of 100 different ordinary cards. The row stays open and names both gaps |
| H-1758, H-1768 steps 2 and 3, H-1844, H-1912, H-1913, H-1920 | Intact after the merges |

**A further case, not one of the five, is still open: H-1918 (P3).** On the order of the session that runs this board run, it does not fail H-1853, H-1911 or H-1915.

### Checks
- **Results, reused from GitHub.** The commits tested differ from the branch by workflow files only. Read in the logs: run 51889312458 (17eee1bb) 323 files, 5161 tests, and 2 speed tests; run 51889346742 (17eee1bb) 693 passed (AC 61 168, others 525), 8 skipped, 1 failed (H-1779, its job shows green). Run 51891920926 (ee2e783b, the merged code) has ended, green: types, lint, build, 330 files, 5271 tests, and 47 browser tests in the two files of H-1844 and H-1920 and three of other runs. The full camera set was not run again on the merged code; `web/src/app/shared/scan` is the same there as at 17eee1bb.
- **The five cases:** in a script the inputs of the new unit tests gave one card in all ten tries on the code of 09452cfb and two in all ten on this code, so the tests fail before the fix. The unit tests themselves were not run on the old code.
- **`stirredAt`** never goes back. It lies ahead only after a move of the guide box, by at most 1.5 s. Kept in the script: the late correction with nothing moved (AC 235), after an ordinary movement, just after the 1.5 s, and when the waiting movement came before the add.
- **The guide box after the first add:** the card list no longer moves it (SCAN-157), only a turned or resized window or another camera does.
- **Price beyond Open question 54 (f)'s example:** an `a` print added right, then a movement that waits, then two reads without the `a` now add the plain print too; before, only once that movement was acted on. SCAN-186 (d) says so. H-1607's guard (`unmoved`) ends as early too, as after any movement.
- The extra row is *default, proposed* in SCAN-186 and Open question 54, and nowhere put down as RJ's.
- **The shake count** (runs 51890694831 and 51890736981): 0 extra rows, 101 right, 27 with no card, on both. All 27 are at the strong shake with slow reads. It does not show whether an `a` was lost.
- **H-1768's sums add up:** 248 lays, 107 and 64 cards added, 53 marks. The 107 are the lays in which a card was added, of 137 without a mark.
- **Merges:** SPEC-020 0.11.0, its seven pins, the Spec Index and API Contracts 1.117 agree; dev's rows are all on the board, no ID twice. Pre-check: PASS, no warning.
- The unit output's many `NG0956` warnings come from `set-checklist-dialog.spec.ts` and `guided-deck-page.spec.ts`, not from this branch.

### New row
| Row | Category | Expected | Actual (script) |
|---|---|---|---|
| H-1918 | runtime | X and X-a both on the list | `UNL-113 > UNL-113a`, one card: X lies there, a hand starts to move, X's slow read ends and adds it, X-a is laid in that same movement |
