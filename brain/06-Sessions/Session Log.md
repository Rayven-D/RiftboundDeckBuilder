---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-03: /board run, operator mode (`loop/board-2026-12-03-1956`)

- H-799, H-806 (Opus), H-804 (Sonnet), H-807, H-810 (Sonnet) done, one sub-session per task in order, all validated on try 1. Parked for RJ: H-811. Filed: H-812.
- H-804: WISH-095 was slowed by parallel test workers (25-35 ms alone, 68-153 ms in the suite, builder-measured); the test now warms up and takes the fastest of 12. 10 of 10 full unit runs passed; the slow-render proof was not re-run by the validator. Its session reported the row `done` but committed `doing`; the operator fixed it (096f6d2).
- H-799: why the page stalls about 4 s is not known. Not run on the final branch: the full e2e suite, other browsers, rules tests.

## 2026-12-03: H-799, H-806 view transitions (`loop/board-2026-12-03-1956`)

- H-799: the test resized the window while the Save to Deck detail route transition ran. Between the DOM update's end and `ready` Chromium either aborts it (InvalidStateError) or draws nothing until its 4 s limit (TimeoutError; the DOM update itself took about 12 ms). The test now waits for the transition; `shared/stalled-transition.ts` skips one still not ready 1 s after its update, so the freeze is 1 s instead of 4. A plain page did not reproduce the stall; why this page does is unknown.
- H-806: a separate cause. The transition's picture takes the click (`<html>` is the target; `pointer-events: none` did not help in Chromium). A click on the section bar now ends the Card / List fade and reaches the control (`scoped-transition.ts` `clickable`).

## 2026-12-03: RJ's three picks (`loop/board-2026-12-03-1945`)

- H-790 A, H-795 C, H-797 A built and validated (H-800, H-801, H-802). PR #167 had merged without them, so they were cherry-picked onto a new branch from `dev`.
- SPEC-005 text (H-803) failed three tries: anchor wording, an unmeasured drift figure the orchestrator repeated in a brief, and two old page lengths. RJ allowed a fourth ("Yes, fix and open PR"); H-805, H-808, H-809 done. Lesson L-008 added.

## 2026-12-02: H-800, H-801, H-802 (`loop/board-2026-12-02-2054`)

- H-800: Missing behind Show / Hide below 64rem (OWN-161), in `deck-missing.ts`. H-801: a Card / List switch cut short by the page end is remembered in memory and returned to (OWN-160); the place is also held for 6 frames, because under reduced motion the new view still changes height after the first layout (56 px at 1440). At 375 it is Card view that is shorter for the late sections, so AC 85's e2e runs List to Card to List there. H-802: wishlist e2e expects 6 columns.

## 2026-12-02: /board run (`loop/board-2026-12-02-2054`, 5 rounds)

- H-791, H-794, H-796, H-798 done (validated, Sonnet); H-790, H-795, H-797 parked for RJ; H-799 filed (deck-editor e2e, intermittent, also on `dev` code). PR: [#167](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/167), RJ merges.
- During H-795 a builder stopped processes by name pattern: 8 PIDs, identities unknown. Later briefs allowed only recorded PIDs. Two unit failures in one H-795 run were not captured; one H-798 unit run failed a timing assertion (161.8 against 150 ms). Both passed on rerun.

## 2026-12-02: H-798 skeleton scroll (`loop/board-2026-12-02-2054`)

- The CDK window viewport measures itself before its spacer has a height, so Collection was 812 px tall for one layout at 375 and the scroll was clamped (kept at 0 on a slow phone). `.grid-host` now has a min-height of rows × row height. Test: `web/e2e/skeleton-scroll.e2e.ts`. Decks and Wishlist do not jump.

## 2026-12-02: H-796 and H-797 e2e failures (`loop/board-2026-12-02-2054`)

- H-796: the test scrolled to 1500 while Collection still showed its skeleton (page 1049 px, max scroll 237); it now waits for the first card, assertions unchanged. H-797: no change; SPEC-016 WISH-005 says 4 columns at 1440 and also 9rem minimum, which gives 6 on the R-01 canvas; question for RJ.

## 2026-12-02: H-795 Card / List anchor at 1440 (`loop/board-2026-12-02-2054`)

- Cause measured, no code change: the List page at 1440 ends at scroll 1044 and Battlefields needs 1219, so it lands 175 px low (since H-788 `0cfb505`; `76a04a2` passes). End of page, so options go to RJ. Decks Components §8 now says scroll position, not IntersectionObserver.

## 2026-12-02: H-791 deck detail section bar (`loop/board-2026-12-02-2054`)

- A stale `scrollend` right after a jump started ended it early; a jump now ends only on arrival or when the user scrolls away or stops it short (`deck-detail.ts`). Unit 2158 and section-bar e2e 8/8 green, lint and build clean. Not from this change: `motion.e2e.ts` check 1 / S1 (1440) also fails at the base.

## 2026-12-02: H-787 home rework (`loop/H-787-home-rework`)

- Initial bundle budget: the prod build warned at 533.38 kB (main 498.23 kB + styles 35.15 kB) against the 500 kB `maximumWarning`; nothing cheap to lazy-load, so RJ (chat) had `maximumWarning` for `initial` raised to 600kB in both configurations in `web/angular.json` (`maximumError` stays 1MB).
