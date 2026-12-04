---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-03: RJ's H-811 answers, H-812 to H-814 (`loop/board-2026-12-03-2204`)

- RJ (chat): "1 second is good", "yes" to the dev-build logs, "yes" to clicks landing during fades. One sub-session (spec-writer then builder). H-812 PASS try 2 (stale pins), H-813 PASS try 3 (AC 89's setup could not exist, then a misread Clear filters button; lesson L-009), H-814 PASS try 1: `shared/fade-click.ts` for the Card / List, theme and Decks-list fades. SPEC-005 0.33 (OWN-162).
- A click lands only on the same control in the same place before and after, otherwise it just ends the fade (*default, proposed*; SPEC-005 Open question 34 for RJ). Dev-build-only logs are not established (no production build tested).
- Checks: unit 2173, fade-click 29/29, motion 23/23, section bar 8/8, card-search, cold-load, home-h787, guest-test-data, wishlist pass; card-sheet 16/17 then 3/3 (H-817). Filed: H-815, H-816, H-817.

## 2026-12-03: /board run, operator mode (`loop/board-2026-12-03-1956`)

- H-799, H-806 (Opus), H-804 (Sonnet), H-807, H-810 (Sonnet) done, one sub-session per task in order, all validated on try 1. Parked for RJ: H-811. Filed: H-812. PR: [#169](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/169), RJ merges.
- H-804: WISH-095 was slowed by parallel test workers (25-35 ms alone, 68-153 ms in the suite, builder-measured); the test now warms up and takes the fastest of 12. 10 of 10 full unit runs passed; the slow-render proof was not re-run by the validator. Its session reported the row `done` but committed `doing`; the operator fixed it (096f6d2).
- H-799: why the page stalls about 4 s is not known. Not run on the final branch: the full e2e suite, other browsers, rules tests.

## 2026-12-03: H-799, H-806 view transitions (`loop/board-2026-12-03-1956`)

- H-799: the test resized the window while the Save to Deck detail route transition ran. Between the DOM update's end and `ready` Chromium either aborts it (InvalidStateError) or draws nothing until its 4 s limit (TimeoutError; the DOM update itself took about 12 ms). The test now waits for the transition; `shared/stalled-transition.ts` skips one still not ready 1 s after its update, so the freeze is 1 s instead of 4. A plain page did not reproduce the stall; why this page does is unknown.
- H-806: a separate cause. The transition's picture takes the click (`<html>` is the target; `pointer-events: none` did not help in Chromium). A click on the section bar now ends the Card / List fade and reaches the control (`scoped-transition.ts` `clickable`).
