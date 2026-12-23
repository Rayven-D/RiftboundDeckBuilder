---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-23: Board run 2026-12-23 (four groups, PRs into `dev`; `loop/board-2026-12-23-*`)
- RJ (relayed): "Feel free to run any tasks in parallel, however, group up similar tasks in the same pr." The run made four groups:
  - **Spec:** H-1576 (SPEC-020 0.6.2, AC 167), plus the H-1625 row. PR #263, merged by the loop.
  - **Copy wording:** H-1450, H-1451, H-1453, H-1454, H-1462, H-1463 (SPEC-003 0.38, SPEC-006 0.40, SPEC-017 0.2.3), plus the H-1675 row. PR #267, for RJ.
  - **Flaky tests:** H-1493 and H-1509 (`placeNotices` keeps scroll positions), H-1611, H-1613, H-1614, H-1618 (partial), H-1625, H-1675. PR #268, for RJ.
  - **Scan:** H-1607, H-1577, H-1566 and H-1710 (RJ: "option B, add the picker case"), H-1567 (RJ: "let's just stick with A"), H-1711 and H-1713. SPEC-020 at 0.6.5. PR #269, for RJ. H-1607 is `verify` until RJ tries it on the stand.
- Validation: [[Validation H-1576]], [[Validation H-1450 to H-1463]], [[Validation Flaky Tests 2026-12-23]], [[Validation H-1607 H-1577]]. Every group passed after its retries.
- Not done: H-1608 (idle heat) needs RJ to decide on SCAN-114 (H-1715). H-1603 is blocked: there is no real-image harness.
- Filed: H-1690, H-1691, H-1712, H-1714, H-1716 (flaky and failing tests, eslint) and H-1717 (needs-RJ: builder.md sentence on test titles).
- Lessons: L-036 added (match every guard condition to the spec), L-024 retired, L-003 proposed upstream (H-1717).

## 2026-12-23: Release 0.0.9 to production (/release)
- Prices PR #259 merged into `dev` (99d3fdea) by RJ; `sync-test` redeployed from it and checked (main-RTHGGFTO.js, authorized domains unchanged). RJ approved the privacy notice 0.12 lines: "As written. I'll approve it soon after the fix is in"; kept the TCGplayer attribution on price pages ("Keep it there, ship the release as is").
- `check`: READY after prep (73 commits; no open PRs into `dev`; H-1607 open, RJ "Ship, fix later"; lint, build pass; one flaky decks-list AC 26 unit test once, 4042/4042 on rerun). Rules, indexes and functions were already in production since 2026-12-22 (e9d8d569, syncTcgPrices from 26b210bf) and equal `dev`.
- `prep`: PR #260 (changelog 0.0.9 "TCGplayer prices" in RJ's words, "Use it as written"; privacy notice Last updated 2026-12-23). Release PR #261 merged by RJ, `main` f575f3cf.
- `after`: `origin/dev` still there (237e3233); Actions deploy success (run 51277563138); live `/changelog` shows 0.0.9 December 23, 2026 and `/privacy` Last updated December 23, 2026 (main-XXW2QECP.js). Cloud Functions release step 7 (one test account on production) left to RJ.
