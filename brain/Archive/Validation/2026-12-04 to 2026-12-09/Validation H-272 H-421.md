---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-272 H-421

2026-12-06 · H-272, H-421 · PASS · ng test (173 files, 2642 tests, 0 NG0 codes), ng lint, ng build, scripted grep of IMP-025…030 / IMP-068 in specs, spec check vs SPEC-003 · no failures

- Tests named: IMP-026/027/028/029/030/068 in `collection-picks.spec.ts` and `import-dialog.spec.ts`; IMP-025 / H-421 (Pit, `A Pit` / `The Pit`: picking one imports the line) in `collection-commit.spec.ts`. Near-miss pick imported through the dialog (AC 5 test).
- Defaults (picks start on "Leave it out", "(best match)" mark not checked, "Use all best matches", "Pick the card you meant") are marked "default, proposed" in a code comment and do not contradict IMP-027 (never automatic) or IMP-028 (SHOULD; the "Accept all" button is a MAY). Not yet recorded in a brain note or as a SPEC-003 open question (NOTE).
- AC 32 line 3 (`VARIANT_UNMAPPED`) is not built and has no board row (NOTE; outside the H-272 Accept).
- L-001 pin: API Contracts cites SPEC-018 0.2.2 = Spec Index 0.2.2 (ok). L-003: ACs 4-8, 23, 31, 34 have named tests.
- H-421 board row still says blocked; the row status moves with the builder/board run.
