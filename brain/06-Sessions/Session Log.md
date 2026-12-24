---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-24: Board run 2026-12-23 (second part), parked at 08:00 (RJ moving to the laptop)
- PR #273 (`loop/board-2026-12-23-flakes` into dev, RJ merges): H-1691, H-1712, H-1714, H-1716 done (PASS try 1, [[Validation H-1690 H-1691 H-1712 H-1714 H-1716]]). H-1690 failed try 1 on AC 113 only (a read reached the worker 10 to 40 ms after a lock: the guard ran before tesseract's canvas encode); fix H-1730 (bb4ecc2d) encodes first, then checks. Retry 1 INCOMPLETE, no failures: AC 113 12/12, AC 61 batch 1 84/84, unit 4078/4078, lint, build 599.99 kB; still to run AC 61 batch 2 and the camera-scan e2e files.
- New from RJ (chat): Collection price sort (low to high, high to low) and a price range filter, H-1725 (spec) and H-1726 (build); RJ answered the four design questions (tile prices while sorting by price: yes; slider: yes; no-price cards: a 'no price info' toggle, not $0.00; one copy's price). Spec not started: the spec-writer cannot write outside this session's worktree (hook). Rows merged in from `loop/board-2026-12-23-price-sort` (pushed, no PR, nothing else on it).
- Filed: H-1730 (P1, fix built), H-1731 (P3 spec-writer, AC 113 wording). Lessons: L-036 extended (follow a guard into the call it protects); hits L-003, L-020, L-036.
- Resume first: H-1730 validation (then H-1690), then H-1725, H-1726.

## 2026-12-24: Flaky and failing tests H-1690, H-1691, H-1712, H-1714, H-1716 (builder, `loop/board-2026-12-23-flakes`)
- App fix (SPEC-020 SCAN-121 (a), AC 90; SCAN-027, AC 113): a read whose crop was still being cut out of the video, or whose worker was still being set for it, when scanning paused or a card locked was still handed to the reader. On a loaded PC that put a reader call inside "Not right?"'s quiet 5 s and a read beside the lock's name check. `scan-loop.ts` now drops such a read before it starts (`stillWanted`, `OcrWorker` `go`), and a look cut out while paused grabs nothing. Unit tests: `scan-loop-drop.spec.ts`.
- Test waits: AC 116 empties the box under a frozen picture check and held reads, then presses (the press raced the hold's end); AC 54 makes the switch come due once the card is added and reads the cameras in the pause's last second; AC 88/90 counts its 5 s from the press on the page clock; AC 113 counts the name check's reads by worker, other reads only after 1.5 s (SCAN-032, SCAN-158); the prices test waits for the Discard question (`isVisible` ignores its timeout); R-06 at CPU / 6 waits up to 60 s for the cards; COPY-107 takes the fastest of three runs (limits unchanged); OWN-110 runs the quiet moment's frame itself. H-1716: the 2 eslint errors fixed.
- H-1691: nothing to fix. The 320 x 640 run is a `test.fail` known limit (H-1600); Playwright's list prints its expected failure as `x`, and it counts as passed.
- Checks: lint, build, unit 4074 of 4074 three times; the fixed tests alone with `--repeat-each=4`: 64 of 64; two full `npx playwright test` runs (772 tests each): 770 passed, 2 skipped, 0 failed, both times.
