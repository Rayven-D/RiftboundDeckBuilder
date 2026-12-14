---
tags: [loop, validation]
updated: 2026-12-01
archived: true
archived_on: 2026-12-13
---
# Validation H-696

2026-12-01 · H-696 · PASS · e2e `collection-scroll.e2e.ts` 2/2 (run by validator, port 4377); collection unit specs 82/82 in 4 files, no NG0 or unhandled errors (L-002); eslint on `pages/collection` and the new e2e clean; `tsc --noEmit -p tsconfig.app.json` clean; Accept checked (numbers in [[Collection Components]], e2e passes, miss fixed) · failures: none

Measured by the validator: frames n 561, p50 16.7 ms, worst 16.8 ms, 0 over 100 ms; card nodes 12 top, 22 middle, 10 end, 22 max while flicking (limit about 400); list CLS 0; scroll position kept after open plus Back and after open plus Escape.

Notes
- The e2e counts layout shifts whose sources are all inside `.page-fab` apart (fabCls 0.044 here; H-733 S11 width transition). The page total CLS is therefore not 0 against a strict reading of [[Scrolling Guidance H-173]]; the exclusion is stated in the test and the brain note.
- L-001, L-003, L-004 not in scope (no spec change). L-003: the e2e titles name COLL-093 e and H-173 5.
