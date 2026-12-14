---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-930

2026-12-06 · H-930 · PASS · `ng test --watch=false` (173 files, 2643 tests passed; 0 `NG0`/unhandled in the full output), `ng lint` clean, `ng build` ok, diff review against SPEC-003 0.20 IMP-067 and AC 32 line 3 · failures: none

- Accept: test `IMP-067 / AC 32` gives base printing `rad-001` (counted, quantity 2 with `RAD-001a` kept separate), the note text on its own line (`line: 1`), nothing left out or to pick; the found-suffix line `RAD-001a` adds no note (notes equal exactly one entry).
- L-003 / L-007: AC 32 line 3 and IMP-067 `VARIANT_UNMAPPED` have a test named for them. The dialog's "Check these:" list (`import-dialog.ts` `notes`) already renders `resolved.notes`, so no new render test; accepted.
- L-001 / L-004: Spec Index shows SPEC-003 0.20; the row depends on it. No spec changed in this diff.

## Notes
- Edge case (code resolves to a different card than the typed name, user must pick): the base-printing note is still added. Spec is silent; the note is true for the code, so this is a NOTE, not a failure.
- Cosmetic: in `PICK_TEXT` (`collection-commit.ts`) the new `variantUnmapped` entry sits between the `/** IMP-069 (a) (spec wording). */` comment and `unknownCodeNameUsed`, so that comment now labels the wrong entry.
- AC 32 names fixture F1 `p_lr_001`; the test uses ids `rad-001`. Same printing in that spec's test setup; not a failure.
