---
tags: [loop, validation]
updated: 2026-12-25
status: open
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
