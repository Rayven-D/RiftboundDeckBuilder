---
archived: true
archived_on: 2026-12-13
---
# Validation H-722

2026-11-30 · H-722 · PASS · lint, build, unit (`ng test --watch=false`), AC traceability

- lint: PASS. build: PASS. unit: PASS, 125 files / 1912 tests, exit 0, no unhandled errors. e2e not re-run (builder reported 9/9).
- SPEC-005 AC 59 (OWN-140), 60 (OWN-142), 61 (OWN-126), 62 (OWN-143), 63 (OWN-144, lock row, no Move here), 64 (OWN-146 delete line, free after window): named tests in `shared/deck-detail/copies-view.spec.ts`, `deck-card-copies.spec.ts`, `shared/deck/fill-notices.spec.ts`. PASS.
- SPEC-015 AC 4 (locked deck not a source), 14 (editor 'Own 4 · 2 in deck · 1 free'), 15 (owned but not available), 17 (Fill with free copies + Undo), 19 (no auto-fill on locked deck; Edit cards notice in `deck-editor.spec.ts`), 20 (Can't lock. Missing 1 card.), 21 (Undo, partial Undo text, no Undo when nothing moved): tests in `copies-view.spec.ts` and `fill-notices.spec.ts`. PASS.
- SPEC-006 AC 62 (DECK-119 / 132 / 140 Undo; no Undo when none moved): `fill-notices.spec.ts`, `deck-import.spec.ts`, `deck-detail.spec.ts` (Duplicate: Open + Undo). PASS.
- COPY-053 texts match the spec (`deck-locks.ts`, specs updated). Builder defaults (Move here at once, delete line replaces locked line, no SHARE-021 line) judged acceptable against the specs.
- Notes (not failures): the AC 19 rename-saves-on-locked-deck path has no dedicated new test; AC 7 Undo window covered at engine level.
