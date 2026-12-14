---
archived: true
archived_on: 2026-12-13
---
# Validation H-787 H-788 H-789

2026-12-02 · H-787 H-788 H-789 · FAIL · lint pass; build pass (initial bundle 533 kB vs 500 kB budget, warning only, not compared with dev); unit 145 files / 2154 tests pass, no NG0 or unhandled errors (L-002); e2e 112 run: 105 pass, 6 fail, 1 skipped; Home browser check 1440 and 375, light and dark (1 h1, 8 h2 in order, hero bottom 370 px, copy column 525-576 px, 0 Firestore requests, no console errors); spec pins and Spec Index versions match (L-001, L-004) · failures: traceability (no test names HOME-060/061/062/063/071/072 or Home ACs 4, 6, 9, 10, 12; row H-792)

E2E failures: card-sheet:116, deck-detail section-bar 1440 and 375 (H-791), motion check 1 @1440, wishlist AC 14/15/12 @1440 are reported pre-existing by the builders. Not confirmed on origin/dev: the dev copy could not start (junctioned node_modules breaks font resolution). deck-editor H-711 desktop failed once in the full run (view-transition "Viewport size changed" console error), then passed 2 of 3 reruns, so it is flaky; motion-p3 S15 passed this time (flaky).

## Retry 1

2026-12-02 · H-787 H-792 · FAIL (H-792 PASS, H-787 FAIL) · lint pass; build pass (initial 533.38 kB vs 500 kB budget, warning only, unchanged from try 1); unit 145 files / 2157 tests pass, no NG0 or unhandled errors (L-002); e2e/home-h787.e2e.ts 9/9 pass (1440 and 375, light and dark: hero bottom 339 px, band 3 h2 838 px, canvas 1408 px, copy 525 px, 375 no h-scroll, actions 44 px, CLS 0.0001, no extra store reads or requests on Home); test-title grep of every SPEC-017 MUST ID and AC 1-12 (L-003, L-007) · failures: traceability (HOME-020, a MUST, is named in no test title; row H-793)

H-792's Accept is met: tests name HOME-060, 061, 062, 063, 071, 072 and ACs 4, 6, 9, 10, 12, and all pass. Notes: AC 11's reduced-motion clause is enforced only by the `prefers-reduced-motion: no-preference` CSS guard, with no test that emulates reduced motion. The AC 6 e2e compares Home's store reads with the app shell's reads on a public page (the shell itself reads rift.collection and decks), so it proves "Home adds nothing", not "no read at all". SHOULD IDs HOME-043 and HOME-051 have no test (not required).

## Retry 2

2026-12-02 · H-787 H-793 · PASS · lint pass; home unit spec 21/21 pass; full unit 145 files / 2157 tests pass, no NG0 or unhandled errors (L-002); e2e/home-h787.e2e.ts 10/10 pass (new reduced-motion test: 0 running animations, all 11 entrance elements opacity 1); test-title grep (L-003, L-007): all 24 MUST IDs, SHOULD IDs HOME-012/043/051 and ACs 1-12 each named in a test title · failures: none

HOME-020 is now named ("HOME-020 / HOME-040 / AC 5", band 3 copy, action and panel). AC 11's reduced-motion clause now has an e2e test, which closes the Retry 1 note. Still open: the AC 6 e2e proves Home adds no reads on top of the app shell, not that there are no reads at all. Build not rerun this retry (test-title-only change since Retry 1, where it passed).
