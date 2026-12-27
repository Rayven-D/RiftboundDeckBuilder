---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation H-1757

2026-12-25 · H-1757 ([[Camera Card Scan]] SCAN-132 (b), SCAN-112 (h), AC 118; commits 52dc3be3 and 21340779, seen at 4be632e5 against 5222a9dc) · **PASS** · L-002, L-003, L-020, L-027, L-035, L-036, L-040, V-005, V-008 to V-012 · 0 failures

Nothing was built or run on this PC except ESLint on the four changed files (clean) and the pre-check (PASS). Test proof is reused. H-1460, in the same combined commit, is not judged here.

## Checks run
- **Reuse conditions:** GitHub run 51799553935 is on 409d20cd, which differs from 4be632e5 only by files under `.github/`. The tree was clean. Numbers below were read from the job logs.
- **Accept, unit tests:** `scan-loop-drop.spec.ts` 13 of 13 on the new code. On the old code 2 failed, 11 passed; the two are the removed and the skipped card, each with OGN-247/298 added where nothing is expected (saved PC logs, 62d31eba). The covered card's late read is still added, also when the read began after a press.
- **Accept, AC 118:** new test 80 of 80. On the old scanner code (identical to 5222a9dc) 5 of 5 fail at the list check: expected an empty list, got `OGN-030a/298 x1`. Not a timeout or the setup.
- **The old AC 118 on the fixed code:** 40 of 40.
- **Accept, camera files once:** all 15 `camera-scan-*` browser files, `prices-h1513` and `camera-scan-signout` (emulators) ran. All tests that ran passed but one (below).
- **AC 61 wrong-card batches:** 84 + 84 passed, `AC61_ALL=1`.
- **Rest of the run:** units 4,622 of 4,622 in 289 files, speed tests 2 of 2; types, lint and build pass; emulators 45 passed; the other browser files 475 passed, 1 skipped.
- **Skipped tests:** `camera-scan-idle-heat-h1608` (its only test, so that file proved nothing), 6 AC 189 measurements in `camera-scan-extra-h1780`, and the `redesign-h788` screenshots.

## Behaviour, by reading
- **Full-scan code read:** `epoch` is taken before any wait, and the new check runs after the last one, straight before `lateRead`. A read from before the press can't pass it.
- **Name reads and light checks:** never went to `lateRead`; a changed epoch ends them. What they noted is refused by the decider's evidence floor, set at the press.
- **Timed-out reads:** rejected after 8 s, so they never reach the check.
- **Several reads or presses:** the limit is one number that only goes up, so every read from before the latest press is out.
- **Restarted loop:** the same loop object is started again and keeps both numbers, so no late read gets through. One older gap stays: a camera restart (`ScanDecider.start`) sets the evidence floor back, so a code read and a name read that both began before the press and both end after the restart could together count as evidence. By reading only; it needs two very slow reads and a restart. Fits H-1758.
- **SCAN-112 (h) otherwise:** the limit is 0 until a press and only `scanAnyway` raises it. Movement, a moved guide box, a lock and Undo still use `dropReads`, unchanged.
- **L-036:** the added condition is SCAN-132 (b)'s "every read in flight".
- **AC 118 test:** it holds a sure full-scan read (`readCard`, not a light check), presses, and releases the answer in the same step after the press. It checks that the read was under 8 s old. The second half still checks that another card locks on one read.

## The red camera test
`camera-scan-low-confidence-h1710` (AC 170, 390): the picker opened after 861 ms, at least 2500 expected. This change can't cause it: the test never presses "Scan anyway", so the new condition is always true. The same test failed the same way (1548 ms) in run 51737740358, on 58576848, without this fix. It is H-1779. L-020's rerun was not done here (no test runs allowed on this PC).

## Not run
- L-027's shaking-card, swap and real-picture procedure, for the same reason. Before a press the code takes the same path as before; AC 61 covers still and shaking cards.

## Note
- [[API Contracts]], "A sure read of a frame from before a change", lists when a late read counts for nothing but not the new case: a read from before "Scan anyway". The "Scan anyway" line there does say it, so this is no failure.
