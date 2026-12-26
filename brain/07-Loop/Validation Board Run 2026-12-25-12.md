---
tags: [loop, validation]
updated: 2026-12-26
status: open
---
# Validation Board Run 2026-12-25-12

H-1914, H-1918, H-1919, H-1846 (part 1) · `claude/board-run-12-scanner-7386a3` at 7cca9a45, base 0d668820. No test, build, lint, type check or browser was run on the PC: results come from GitHub, plus small simulations on the real `ScanDecider`, before (0d668820) and after (7cca9a45), with made-up reads and drawn cards.

## Verdict
| Item | Verdict |
|---|---|
| H-1914 | **PASS on tests and rules**; its last clause (no card lost in the camera files) is PENDING on the camera set |
| H-1918 | **FAIL**: its Accept test passes, but a card that nothing covered can now get a second row (H-2031) |
| H-1919 | **FAIL**: 3 % shake is fixed, but at 5 % and more fewer cards are added than before (H-2032) |
| H-1846 (1) | PASS |

## Checks
- **Reused from the builder (3cefa136), logs read.** GitHub run 51903571562: types, lint, build green; 331 test files, 5346 unit tests, and 2 speed tests in 2 files. Later commits change `brain/` only. The test commits add workflow files and scripts only (compared on GitHub).
- **Reused from the builder (4e378a2c).** Run 51902769402: `camera-scan-shake-h1919` 6 of 6 jobs, 36 of 36 lays, only UNL-113a on the lists. The type and unit jobs of that run are red for one type error in `scan-shake.spec.ts`, fixed in 3cefa136 (one line).
- **Before the fix (6e9daca0).** Run 51900823987: 2 of 12 lays, 118 movements, red as expected.
- **PENDING: the camera set with both AC 61 batches**, run 51904110830, not ended when this note was written. Not counted as passed.
- H-1846 (1): the test expects five pills and its title says five; without a camera there are four and the comment says four.
- The tests of H-1754, H-1756 and H-1915 are unchanged: the only older unit test file touched is `scan-loop-drop.spec.ts`, with one new test, a helper and imports.
- L-002: the unit log has NG0955 and NG0956, none from a scan test. NG0955 is H-1846 (2).
- L-001, L-011: pins, counts (6105 pairs, 888 shaken) and labels agree; the new rules are marked *default, proposed* and are in Open question 57. TCGplayer Prices names nothing that changed. The four old changelog lines are in the archive.
- L-036: every condition of the shake guard is in SCAN-150 (i).
- V-010, V-011: no new dependency, host import or meta figure.
- **SKIPPED:** a real phone and real cards; the lock checks of [[Validation Checks]] in a browser on the PC.

## Failures
| Row | Item | Category | Check | Expected | Actual |
|---|---|---|---|---|---|
| H-2031 | H-1918 | runtime | L-027, SCAN-186 | One card that lies still gives one row | UNL-113a laid as the fifth movement in 6 s: it waits its turn, and reads go on. A sure read of it (frame 5500, its `a` missed) ends just after that movement is acted on (6400), so UNL-113 is added. Nothing moves any more; both filters then read UNL-113a. **Before: put right, one row. Now: UNL-113 and UNL-113a, x1 each.** The end picture is compared with the one from before the wait (`movedFrom`), which shows the card below. The same when a pause, a menu, "Scan anyway" or a guide box move comes while the movement waits: then there is no picture to compare with. In simulated piles at 2 % shake, all inside the shake limits, the app took the card for covered in 3 of 3 cases where it still lay there (306 lays); at 3 % in 4 of 5, where some shakes go past the limits, once with a missed `a` |
| H-2032 | H-1919 | runtime | Accept ("adds or asks more often"), no card lost | No fewer cards added than before at any shake | One UNL-113a, 1.4 s a read, confidence 20, 14 s, 100 lays, added before and after: 3 % 89, 100; 4 % 82, 91; **5 % 69, 25; 7 % 46, 30**. Piles (see below) show the same |

Piles for H-2032 (`pile1.mjs` of the builder's simulation, confidence 20, cards added before and after): 4 % 87, 190 of 313; **5 % 66, 29 of 313; 7 % 37, 24 of 313; 5 % by number with a hand between 31, 16 of 200**. Wrong cards 0 and 0, at 4 % 0 and 2.

Likely cause, not proven: before, the first 4 movements were used up at once and the next one waited up to 6 s, in which reads ran undisturbed. Now the small shakes are no movements, so the larger ones are spread out and each drops the reads (7.4 movements a lay instead of 6.0 at 5 %). The measurements in the note of this run stop at 3 %.

With sure reads (confidence 90) of alt arts whose `a` is missed at random in 10 % of reads there is no loss (301 and 301 of 306 at 5 %, 303 and 302 at 3 %). When the adaptive filter **always** misses the `a`, an extreme assumption, 5 % shake gives 113 and 55 of 192, 4 % 103 and 81, 3 % 92 and 96.

## What was tried and holds
- A late `RAD 078/167` after RAD-028: nothing; after a movement: added; `OGN 265/298`: added.
- X added in a movement, X-a laid before it ends: both. A hand passes, X still there: put right.
- X-a being laid at the very moment the countdown ends: one row before, two now, which is right.
- **The known gap is not new:** a late read of plain X held in the countdown, X-a laid before zero, gives one row for two cards before and after this change (H-2030).

## Notes
- The mirror of H-1914: the first read is the wrong one (078 read as 028) and the right one ends late. Before, both rows; now only the wrong one, unless the name check asks. If the card still lies there it is read again and added. The code alone can't tell the two apart and the Accept asks for this rule, so it is no failure, but Open question 57 (f) should say it (H-2033).
- AC 254's test measures 3 % only, so it can't see H-2032.

## Rows for the board
| ID | P | Owner | Status | Depends | From | Task | Accept | Tries | Links |
|---|---|---|---|---|---|---|---|---|---|
| H-2030 | P3 | builder | todo | none | validator, board run 12 ([[Validation Board Run 2026-12-25-12]]) | **A plain card's late read held in the countdown, its `a` print laid before zero: one row for two cards.** Older than run 12. Another card was just added; plain X's late read waits for the end of the countdown; X-a is laid and stands still before zero; X is added at zero as "unmoved" and X-a's reads move its row. | A unit test: both are on the list, x1 each; or Open question 54 (f) names the case as accepted, *default, proposed* | 0 | [[Camera Card Scan]] SCAN-186, SCAN-112 (c), (h) |
| H-2031 | P1 | builder | todo | none | validator, board run 12, fails H-1918 | **A card added while an old movement is acted on is taken for covered, though it lies still.** After a movement that waited its turn, `movedFrom` is the picture from before the wait; after a pause, menu, "Scan anyway" or guide box move during the wait it is empty. An alt art first read without its `a` then keeps both rows. Idea, *default, proposed*: compare with what lay there when the added read's frame was taken. | Unit tests: UNL-113a laid as the fifth movement in 6 s, a late sure read `UNL 113/219` of a frame from after it was laid, both filters then read `UNL 113a/219`: one row, UNL-113a x1; the same after a pause, a menu, "Scan anyway" and a guide box move during the wait. The existing test with a frame from before it was laid still gives both rows, and AC 252 and 253 pass | 0 | [[Camera Card Scan]] SCAN-186, SCAN-150 |
| H-2032 | P1 | builder | todo | none | validator, board run 12, fails H-1919 | **With a shake of 5 % or more, fewer cards are added than before the fix.** Simulated, one UNL-113a, confidence 20, 1.4 s a read: 69 of 100 before, 25 after at 5 %; 46 and 30 at 7 %; piles the same. Likely because small shakes no longer use up the 4 movements in 6 s, so the larger ones no longer have to wait and drop every read. | The same simulation (100 lays, and 40 piles of 8) at 3, 4, 5 and 7 % adds no fewer cards than before the fix and no more wrong ones, also when one filter always misses the `a`; the numbers are in the measurements note and Open question 57; `camera-scan-shake-h1919` at 5 % on GitHub, before and after, adds no fewer | 0 | [[Camera Card Scan]] SCAN-150, [[Scan Measurements Board Run 2026-12-25-12]] |
| H-2033 | P3 | spec-writer | todo | none | validator, board run 12 | **Open question 57 (f) leaves out the mirror case.** When the first read has the wrong digit and the right one ends late, only the wrong card is listed, unless the name check asks; before, both were. | Open question 57 (f) names the case and what the user sees, *default, proposed* | 0 | [[Camera Card Scan]] SCAN-112 (h), SCAN-027 |
