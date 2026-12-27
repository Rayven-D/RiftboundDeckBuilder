---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1600 H-1601 H-1602

2026-12-16 · H-1600 · FAIL · commit a5854a5e (app code a56ccb00) · lint, build, unit (3882), stack e2e (19), AC 61 x 168, 96 own stacking placements, A, B, A, 2 minutes lying, 324 own alt-art and signed placements against 330 on dev · 1 failure (H-1604)
2026-12-16 · H-1601 · FAIL · commit a5854a5e · docs read-through, pins, quotes Q36 to Q45, L-001, L-003, L-007, L-011, L-014, L-019, L-033 · 1 failure group (H-1605)
2026-12-16 · H-1602 · PASS · commit a5854a5e · overlay e2e (21), own rectangles at 9 sizes against dev, keyboard, focus, notices · no failures
2026-12-16 · H-1575 · PASS · commit a5854a5e · own run: list open at 390, 0, 1 and 3 rows, 4 picker kinds, swapped and left in the box (24 runs) · no failures

## Failures
- **runtime (AC 157 "none is added wrongly", SCAN-025, SCAN-155; H-1604):** alt-art and signed cards are added as the base card more often than on dev. Input: 24 real `a` and `*` prints, each shown alone on a simulated table, real reader, stand and hand-held, 390 x 844, 54 runs. Expected: no more wrong cards than dev. Actual: **79 of 324 (24 %) on the branch, 48 of 330 (15 %) on dev**; only `a` cards: 54 of 256 against 30 of 260. No second copy and no other card in any run. In my own piles it was 2 of 96 placements: `RAD-091a/167` added as `RAD-091/167`, `UNL-226*/219` as `UNL-226/219`; the second then showed "Card already scanned." for 6 s over a card that is not on the list. Cause, from the logs of one batch on each side: 30 of the branch's 32 wrong locks are "code + name", against 12 of dev's 17 (dev locked 59 times by "2 of 3", the branch 22). Names are now read among the first reads, so one unsure code read decides. Where the reader takes the `a` for a digit (`UNL 1132/219`, `VEN 0382/166`, `SFD 0262/22`), base and alt art are equally near and `agreement()` keeps the first, the base.
- **spec-drift (SPEC-020 0.4.1; H-1605):** (1) Open question 34 (f) still says "in the rest, every 3 reads cover both filters"; `JobPlanner` no longer does that, and its unit test is gone. (2) AC 157 says a figure "is being measured again". (3) AC 7 says the name is read "within 3 s"; SCAN-025 says 5 s. (4) AC 101 says reads start "within 0.5 s"; SCAN-155 (a) allows up to 1 s. (5) `board:` in the frontmatter lacks H-1602. (6) `emptyBelow` 0.3 is not in SCAN-100's table.

## Checks run
- **Commits:** `a56ccb00..HEAD` changes three `brain/` notes only.
- **Run by the validator:** lint and build exit 0; unit 235 files, 3882 tests, no `NG0` or unhandled error. `camera-scan-overlay-h1602` 21 passed, `camera-scan-stack-h1600` 19 passed, AC 61 with `AC61_ALL=1` and `--repeat-each=4` twice: 84 of 84 and 84 of 84.
- **Reused from the builder (a56ccb00, saved output opened):** camera-scan e2e 313 of 313, sign-out on the emulator 2 of 2; none failed or flaky.
- **Own stacking (own scenes, 36 real cards, none from the builder's set, 10 Battlefields):** 8 runs of 12 cards, stand and hand-held, list open and closed, 44 Battlefield placements, each laid 0.3 to 11 s after the last was added. Branch: 89 added, 5 asked (the best guess was the right card 3 times), 2 added as the base printing, 0 not added, 0 doubles. Dev, same scenes: 34 added, 10 asked, 52 missed (dev ran under more load).
- **A, B, A:** 8 runs, 24 placements: 23 added, 1 miss (the second A, `UNL-055a/219`, B had been added), no double.
- **Left lying 2 minutes** with the lower card's code showing, covered and blurred now and then: 8 runs, no list change, no question.
- **H-1575:** the swapped card came 3.3 to 3.4 s after the choice in 12 of 12 (0.3 to 0.4 s after the countdown); the chosen card left in the box was not added again in 18 s in 12 of 12. The partial-code runs and one name-only run were repeated after the test browser crashed.
- **Overlay:** at 390 x 844, 375 x 667, 360 x 640, 320 x 640, 320 x 480, 844 x 390 and 768 x 1024, with 0, 3 and 18 rows, the box and the video have one rectangle each, closed, open and after a card is added. The open list never reaches the pill or "Scan anyway"; notices stay above it. On short screens it covers the bottom 34 to 42 px of the box, which SCAN-157 allows. At 1440 x 900 and 1040 x 600 nothing moved against dev or between states.
- **Keyboard:** Tab order is right with the list closed and open, the hidden strip takes no focus, the toggle keeps focus, focus goes to the next row after a removal, and the kept banner stays while "Start over" has focus.
- **Changed and removed tests:** each follows from SCAN-027 or SCAN-150 to SCAN-157, except the removed rest-filter test (failure 2 (1)).
- **Traceability, pins, quotes:** every SCAN MUST and ACs 150 to 159 are named in a test; pins at 0.4.1 and v1.86; Q36 to Q45 match between the spec, the Index and the board, and the rest is marked default.
- **Builder's figures:** recounted from the saved output: stand 2 of 320 missed, hand-held 5 and 7 of 320, list open without re-aiming 0 of 160 with 4 questions, no wrong or double card.

## Notes
- RJ's Q42 names a card that can't be read clearly as a reason for "Scan anyway"; SCAN-154 gives such a card no button (default, Open question 46 (e)). For RJ to see.
- "Looking for a card" shows for 1 to 2 s when a covered or blurred card comes back.
- Comments in `scan-decider.ts` are behind the code: `checkName` ("asks nothing") and `held` ("no text read starts").
- After "Start over" had focus when a card was added, the kept banner covers "Not right?" until focus moves on.
- Nothing was tested on a phone.
