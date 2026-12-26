---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-26: Board run 14, six small fixes (laptop, `loop/board-run-14-small-fixes`)
- Closed: H-1970, H-1931, H-1971 on try 1; H-1956 and H-1845 on try 2 ([[Validation Board Run 14 2026-12-25]]). H-1846 (2) done, the row stays open for (1) and (3).
- Search for a card closes while it saves; Back after "Keep editing" keeps the history; unknown cards no longer count as "no price info"; new `npm run e2e:emulators:low-memory -- <file>` (187 s, at least 2.4 GB free on the laptop).
- SPEC-003 0.46, SPEC-006 0.44, SPEC-014 0.11.2, SPEC-019 0.1.30, SPEC-021 0.4.3; every change is *default, proposed*.

## 2026-12-25: Board run 13, large text on phones (laptop, PR 305, merged as 2d81c06a)
- Closed on try 1: H-1944, H-1954, H-1943 (1), (2) on Decks, (4), (6) and H-1846 (3) ([[Validation H-1943 H-1944 H-1954 H-1846]]). New: H-2040, H-2041.
- Folder names in Collection are no longer cut on narrow phones; with large text the floating button, deck tiles, footer links and search field can be read in full; button icons are level with their words.
- SPEC-005 0.55, SPEC-007 0.60, SPEC-010 0.50.0, SPEC-014 0.11.1; every new clause is *default, proposed*. 22 browser files run once more on the final commit before the merge. The whole browser set and the emulator tests were not run.
