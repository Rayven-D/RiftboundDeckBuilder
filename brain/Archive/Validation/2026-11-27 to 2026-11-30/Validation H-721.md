---
archived: true
archived_on: 2026-12-13
---
# Validation H-721

2026-11-30 · H-721 · PASS (retry 1; first run FAIL) · lint, unit (`ng test`), test:rules, AC traceability

- lint: PASS (all files pass).
- unit: 122 files / 1888 tests pass, BUT `ng test --watch=false` exits 1: Vitest reports 5 unhandled rejections, NG0205 "Injector has already been destroyed" at `web/src/app/app.ts:40` (the new `afterNextRender(() => import('./core/copies/copies.service').then(m => injector.get(m.Copies).watch()))`), raised from `app.spec.ts` after the test "footer holds no Theme control". Expected: exit 0 (CI red otherwise). Fix: skip the lazy start when the injector is destroyed (`DestroyRef`/`injector.destroyed` guard) or catch the rejection.
- test:rules: PASS, 8 files / 104 tests (JDK 21).
- SPEC-015 ACs 2, 3, 6, 7, 11, 12, 13, 18: each has a named test in `web/src/app/core/copies/copies.spec.ts` that asserts the AC's moves, notice text and state. PASS. AC 7 note: the test checks the derived free counts (during the window and after deletion) but not the 10 s Undo flow itself (that is UI, H-722); acceptable for the engine scope.
- SPEC-010 ACs 94-97: AC 94, 97 in `shared/sync/sync-engine-copies.spec.ts` and `push-plan.spec.ts`; AC 95 in `copies.spec.ts`; AC 96 in `merge.spec.ts`, `push-plan.spec.ts`. PASS.
- Build: not re-run (builder reported OK, 473.98 kB).

- Retry 1: app.ts NG0205 fixed. `ng test --watch=false` exit 0, 122 files / 1888 tests, 0 unhandled errors. `npm run build` OK, initial total 473.99 kB, no budget warning. Final verdict PASS.
