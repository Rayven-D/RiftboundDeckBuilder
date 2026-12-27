---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1470 / H-1471

2026-12-14 · H-1470 · PASS (one pins follow-up, H-1472) · L-001 pin scan, L-011 quote diff, L-019 paren scan, L-003, L-007, wikilinks · failures: none blocking; H-640 (blocked builder row) still pins SPEC-007 0.41 / SPEC-005 0.43.1 (H-1472)
2026-12-14 · H-1471 · PASS · lint, unit, build, full e2e, emulator e2e, L-002, L-003, L-007, L-020, L-024 (partly) · failures: none

## Checks
- Lint: pass. Build (`npm run build`): pass. Unit: 225 files, 3611 tests pass; no NG0, no unhandled errors in the output.
- Full e2e (`npx playwright test`, one run, nothing else running): 478 passed, 1 skipped (redesign-h788 screenshots-only, pre-existing), 0 failed, 40 min. The builder's two new tests passed first time here; no flake seen (dialog-history AC 12 and HOME-070 also passed).
- Emulator e2e (JDK 21 first on PATH, `npm run e2e:emulators`): 20 of 20 pass, including `friends-two-user` 2b (FRND-071, ACs 26 to 28, 1440 and 390). Ports were free; servers stopped. The suite rewrote 14 tracked PNGs under `brain/07-Loop/`; restored with `git checkout`.
- Traceability (L-003, L-007, scripted grep of test titles): COLL-136 AC 89 (unit x4, e2e x2), AC 90 (e2e), AC 91 (unit x2, e2e x2); FRND-071 ACs 26, 27 (x2), 28 (unit) plus emulator 2b; OWN-171 AC 95 (unit x3, e2e at 1440, 900, 390). Every new MUST ID and AC is named by a test.
- L-001: SPEC-005 0.45, SPEC-007 0.43 and SPEC-018 0.3 are the pins in every live spec's first Depends-on / `pins:` and in all Spec Index cells; ADR-0012 and the Spec Index version cells match. Leftovers: Shared Cards and Lock-in (superseded) and history clauses. One real leftover: board row H-640 (H-1472).
- L-011: every quoted RJ phrase of the 2026-12-14 message in the three specs, the Index and UI notes is a substring of his message (typo "In ever" kept); the Summaries and Open questions (SPEC-007 29, SPEC-018 21, SPEC-005 40) name the defaults.
- L-019: Depends-on / pins lines of the changed specs have balanced parentheses.
- Wikilinks in the changed notes resolve (the one miss, `2026-12-12/Camera Card Scan` on the board, is old).

## Notes
- AC 95 e2e checks the Card tab, the card dialog and the sheet on a partly held card at 3 widths, in one theme; the spec's "dark and light theme" and the Collection / Wishlist / friend-page full-colour checks are covered only by unit and the emulator test, not by the AC 95 e2e.
- L-024 (screenshots against base at 1440 and 390) and L-017 were not done as a separate base comparison: the full e2e and the emulator suite pass over every consumer of the shared card dialog, and the new step bar was inspected only through the tests' assertions (44 px, tab order).
