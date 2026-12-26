---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-23 to 2026-12-24]], [[Session Log 2026-12-23]], [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-25: Local events research (laptop, `claude/research-local-events-d3e9bf`)
- RJ asked how we could find local Riftbound events ([[Local Riftbound Events 2026-12-25]]). Research only: no spec, no code.
- Riot's finder at playriftbound.com/events is the official list. It has no public API, and Riot's terms don't allow reading it by program without permission.
- TopDeck.gg's documented API has almost no local Riftbound events (24 upcoming entries worldwide).
- Pick (*default, proposed*): a button to the finder, and ask Riot. RJ (relayed): "Not now for both but keep events in memory." H-2020 and H-2021 are parked.

## 2026-12-25: Board run 7, browser tests (laptop, `claude/board-run-7-tests-69e9d0`)
- Closed: H-1779, H-1754, H-1756, H-1654, H-1657, H-1660 on try 1; H-1781 on try 2 ([[Validation Board Run 7 2026-12-25]]). H-1742 stays on `verify` until its lesson text is in `dev`. No app code changed.
- The H-1779 test failed only on GitHub, because both filters read its made-up card there; it now draws a card that only one filter reads, and its 2.5 s check is unchanged. The H-1754 test showed that the scanner lost the small "a" of an alternate art; board run 6 fixed that, and the test guards it.
- New: tests for six different cards laid straight on each other with a shaking phone; lint and a type check for `web/e2e` on every PR into `dev` that touches `web/` or `shared/`.
- Two runs on one server: 15 % faster, each about 65 % slower, so GitHub stays as it is (the Session Orchestrator's decision). Full round 1159 passed, 13 skipped; five emulator files are not part of it, two of them wait for the PC (H-1921).
