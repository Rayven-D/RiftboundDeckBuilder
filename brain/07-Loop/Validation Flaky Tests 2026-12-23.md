---
tags: [loop, validation]
updated: 2026-12-23
---
# Validation Flaky Tests 2026-12-23

2026-12-23 · H-1675, H-1611, H-1614, H-1493, H-1509, H-1625, H-1613, H-1618 · PASS (H-1618 partial) · lint, build, unit x2, full e2e, targeted repeats · no failure caused by the change

## Checks
- Lint: pass. Build: pass. Unit: 242 files, 4042/4042, twice; no NG0 codes.
- Full `npx playwright test` (E2E_PORT=4326, 1 worker, 757 tests): 753 passed, 1 skipped, 3 failed (all in camera-scan-strip-h1569, files this change does not touch): `:741` SCAN-120 AC 88/90 (390), `:1048` SCAN-132 AC 116 (390), `:1657` SCAN-027/131 AC 108/111/113 (390). `camera-scan-stack-h1600.e2e.ts:223` (320 x 640) failed once and passed on retry.
- Isolated reruns on HEAD: the 3 strip tests plus their neighbours with `--repeat-each=4`: 32/32 pass. `notice-dialog` SYNC-161 `--repeat-each=20`: 80/80 (and in the full run). notice-dialog, shell-home-h1420, card-details-h1471 `--repeat-each=4`: 128/128. stack "the card left lying" (AC 160) `--repeat-each=4`: 4/4.
- Not run on origin/dev (no clean dev worktree); the strip failures did not repeat alone, so no base comparison was needed (L-020).
- Weakened checks: none. H-1611: 50 ms below AC 70's 6 s, upper bound unchanged. H-1613: window 1.8 to 2.2 s is AC 160's own 2.0 s +/- 0.2 s, and now requires both readers (workers 0 and 1) to start, wider only by twice the page's own stall when over 0.1 s. H-1614: title and >= 63 px on 1440 match SCAN-108 (h). H-1675: regex accepts the placeholder or a dated form, exact spec shape. H-1625/H-1618 (card-details): waits only. H-1493/H-1509: real fix in `placeNotices`, SYNC-161 (c) unchanged.

## Failures
- H-1618 stays partial: `camera-scan-prices-h1541.e2e.ts:264` and `camera-scan-strip-h1569.e2e.ts:1657` (failed again in this full run, with `:741` and `:1048`).

## Proposed rows
- H-1690 · P3 · builder · camera-scan-strip-h1569 flakes under a full run: `:741`, `:1048`, `:1657` failed in one full run at this branch (3 of 757); 32 of 32 pass alone with `--repeat-each=4`. Accept: passes in two full runs, or waits for what it measures.
- H-1691 · P3 · builder · camera-scan-stack-h1600 `:223` (320 x 640, 3 s a read) failed once in the full run, passed on retry. Same Accept.
