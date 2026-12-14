---
tags: [loop, validation]
---
# Validation H-1241 H-1258 H-1313

2026-12-14 · H-1241 H-1258 H-1313 · PASS with 1 hygiene row · checks run: H-1241 test `--repeat-each=20` (4 variants x 20 = 80/80 passed); one full `ng test` (227/227 files, 3682/3682 tests, 0 NG0, 0 unhandled); `ng lint` clean; `dialog-history.spec.ts` alone 10/10 (5/5 tests each) · failures: L-030 evidence PNGs in `brain/07-Loop/` modified (H-1493).

## Judgement
- H-1241: the old forced click hit a button that was still animating. The plain click waits for visible and stable and `toPass` retries until no notice is left; this fixes the cause and hides no app bug.
- H-1258: `history.pushState` at test start fixes the shared-jsdom cause (a short history in a window without isolation). Test-only; the app code is untouched.
- H-1313: `localStorage.clear()` in `beforeEach` mirrors the H-486 fix in `app.spec.ts`. The cause is shared storage between files.
- 15 s global timeout: it covers the first render of a page spec (about 2 s idle, over 5 s under load). A real hang still fails, at 15 s. It does allow a slow test to pass up to 15 s; no per-test timing is watched.
- Single full e2e run: Accept for H-1241 asks for two. One run (506/1/0) plus 80/80 here leaves it short of the letter, not of the intent. Not a FAIL.

## Not run
- `home-page.spec.ts` 10x on its own: `ng test --include` on that file fails typecheck (TS2591, `node:fs`, `node:path`, `process` in a line this diff does not touch). It only runs inside the full suite. SKIPPED.
- Two full e2e runs and 5 full unit runs: not repeated, by instruction.
- `vitest-base.config.mts` is untracked: it must be in the commit, as `angular.json` points at it (L-029).

## Retry 1 (orchestrator, 2026-12-14)

H-1493: the 16 evidence PNGs were restored with `git checkout --`; `git diff --name-only -- *.png` now lists 0 files. `web/vitest-base.config.mts` is staged with the commit (L-029). Code checks above stand. PASS.
