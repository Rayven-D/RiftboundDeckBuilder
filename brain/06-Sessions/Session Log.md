---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-03: /board run, operator mode (`loop/board-2026-12-03-1956`)

- H-799, H-806 (Opus), H-804 (Sonnet), H-807, H-810 (Sonnet) done, one sub-session per task in order, all validated on try 1. Parked for RJ: H-811. Filed: H-812. PR: [#169](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/169), RJ merges.
- H-804: WISH-095 was slowed by parallel test workers (25-35 ms alone, 68-153 ms in the suite, builder-measured); the test now warms up and takes the fastest of 12. 10 of 10 full unit runs passed; the slow-render proof was not re-run by the validator. Its session reported the row `done` but committed `doing`; the operator fixed it (096f6d2).
- H-799: why the page stalls about 4 s is not known. Not run on the final branch: the full e2e suite, other browsers, rules tests.

## 2026-12-03: H-799, H-806 view transitions (`loop/board-2026-12-03-1956`)

- H-799: the test resized the window while the Save to Deck detail route transition ran. Between the DOM update's end and `ready` Chromium either aborts it (InvalidStateError) or draws nothing until its 4 s limit (TimeoutError; the DOM update itself took about 12 ms). The test now waits for the transition; `shared/stalled-transition.ts` skips one still not ready 1 s after its update, so the freeze is 1 s instead of 4. A plain page did not reproduce the stall; why this page does is unknown.
- H-806: a separate cause. The transition's picture takes the click (`<html>` is the target; `pointer-events: none` did not help in Chromium). A click on the section bar now ends the Card / List fade and reaches the control (`scoped-transition.ts` `clickable`).
