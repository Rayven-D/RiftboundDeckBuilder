---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-057 H-047

2026-12-10 · H-057, H-047 · PASS · lint (clean), prod build (ok), shared/import unit run (16 files, 433 tests, 0 NG0 or unhandled errors), AC-to-test-title grep for ACs 11, 12, 16, 17, 22, 29 to 34, 47, 48, 49 (SPEC-003) and 23, 25, DECK AC 16 (SPEC-006), requirement-ID grep (IMP-011..016, 031..039, 066..070, DECK-012/015/041/096) · failures: none

Notes
- SPEC-003 AC 16 and AC 48 real-code parts: BLOCKED, tests use codes built from the npm 1.5.0 byte layout and say so in their titles. H-047's Accept allows this.
- AC 22 passes in the parser (`import-formats.spec.ts`); the dialog override UI is H-1149. The Accept says "pass as tests", met at parser level; accepted as a scope gap tracked by H-1149.
- SPEC-006 ACs 23 and 25 tested with live codes of the same cards (VEN 156, VEN 155/166) because the spec's F1 codes are stale; tracked by H-1148 (spec-writer).
- CARD-037 has no test title naming it (not in the Accept).
- Full suite not run: no shared engine changes beyond shared/import.
