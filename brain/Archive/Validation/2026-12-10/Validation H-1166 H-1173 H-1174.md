---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1166 H-1173 H-1174

2026-12-10 · H-1166 H-1173 H-1174 · PASS · lint clean; build ok; unit 211 files / 3298 tests pass, 0 NG0, 0 unhandled; e2e motion-p3 + count-badge-h1200 + redesign-h789 with --repeat-each=2: 46 of 46 pass; bulk-tags AC 84 test (now line 73, the Accept's :65 moved) --repeat-each=6: 6 of 6 pass · failures: none
- SPEC-007 (My Collection.md) v0.31 COLL-115 says a Collection tile draws no deck band; COLL-122/123 amended to match; the rewritten assertions assert zero `.band` and keep the deck in aria-label ("n in <deck>"), with counts > 0 guarding the data: not weakened.
- H-1174 changes only wait on app state (aria-checked, selection count, chip); no app code changed.
- H-1166: new spec test asserts exact ["import-format-hint"] for both dialogs.
- Not rerun: the full 284-test e2e run (builder's result taken; the three files plus bulk-tags were rerun).
