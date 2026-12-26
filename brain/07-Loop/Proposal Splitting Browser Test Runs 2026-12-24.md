---
title: Proposal Splitting Browser Test Runs 2026-12-24
status: decided
updated: 2026-12-25
---
# Proposal Splitting Browser Test Runs 2026-12-24

**Summary**
- **Decided 2026-12-25 (Session Orchestrator, after the trial below): no change to how the tests run on GitHub.** On a PC with enough
  memory, two runs of group A files may share one server (`E2E_BASE_URL`, [[Browser Tests]]).
- The proposal (H-1742) was asked for by the Session Orchestrator so later runs could be split safely.
- Sorted by reading and by scripted search, not by running. 72 `*.e2e.ts` files on `loop/combined-2026-12-24`; the `.emu.ts` files are not covered.
- 13 files show no timing and could run beside another run. The other 59 should keep a run of their own for now.
- The gain is small: the 13 files hold about 29 of the tests outside the camera scan. Their run time: see the trial.

## Groups

"Tests" counts `test(` lines; tests made in a loop count once.

**A. No clock, no frame measuring, no fixed wait (13 files, 29 tests): could be split.**
card-tag-search, collection-places, decks-copy-h1422, decks-copy-h1450, footer-riot-h1187, guest-test-data, home-hero-spacing, import-export-shapes-h1163, import-format-line-h1149, import-marks-h1168, list-scroll-back, user-tags-filter, wishlist-no-match-h1080

**B. Measure no time, but use fixed waits of 150 ms to 6.5 s (22 files, 114 tests): not safe yet.** On a busy computer a fixed wait can end too early. Each needs its waits replaced by a condition, or a trial (below).
add-cards-h1191, add-menu-h1106, deck-editor, deck-history, deck-stats, decks-scroll-kept, dialog-reopen, fab-footer, idea-b-h1217, no-space-comma-h1219, notice-dialog, page-bound-notice-h1081, redesign-h789, search-placeholder, sheet-height, shell-home-h1420, tab-switch-top, ui-tweaks-h970, wishlist, wishlist-add-dialog-h1049, wishlist-add-gap, wishlist-overlay

**C. Read a clock, animation frames or slowed-down CPU (22 files): always alone.**
bulk-tags, card-details-h1471, card-search, card-sheet, cold-load, collection-foil-h1641, collection-price-h1733, collection-scroll, collection-sweep-h1421, count-badge-h1200, deck-detail-section-bar, fab-menu-scroll, fade-click, home-h787, keyword-explanations, mark-tiles-h1514, motion, motion-p3, redesign-h788, skeleton-scroll, tag-editor, whats-new-h1507

**D. Camera scan (15 files, prices-h1513 included): always alone.** They run the real card reader against timed holds and countdowns.

## Shared state

- Tests don't share a page: each gets its own browser context. The module variables are `seed` data built in `beforeAll`, separate in each run.
- Two runs in one checkout do share `web/test-results/`: give each its own `--output`. Never run the same file in both.
- add-menu-h1106 and whats-new-h1507 write screenshots into `brain/`; keep each in one run only.
- `playwright.config.ts` starts its own server on `E2E_PORT`, unless `E2E_BASE_URL` names one that already runs (added with the trial). Sharing one was estimated to save about 2.8 GB.

## The trial (2026-12-25)

GitHub run 51875553293, commit 64e04a99, one machine with 4 cores and 16 GB, one shared server, group A in two halves,
`--repeat-each=4`. All 408 tests passed.

| | Half A | Half B | Together | Most memory used |
|---|---|---|---|---|
| Side by side (ran first) | 326 s | 340 s | 340 s | 6.0 GB |
| One after the other | 197 s | 204 s | 401 s | 4.6 GB |

- 61 s (15 %) faster together, but each half took about 65 % longer, so tests that check times must stay alone.
- With only the server running, the whole machine used 3.6 GB (its own system included). The side-by-side part ran on a fresh server, which may have slowed it a little.

## Before using it (as proposed; step 1 is done, group B was not tried)

1. Run group A beside another group A half, sharing one server, with `--repeat-each=4`: all pass, and the free memory is recorded.
2. Lesson L-020 says never to run two Playwright runs at once in one checkout. It has to be changed first, for group A only.
3. Only then try group B files, one at a time.
