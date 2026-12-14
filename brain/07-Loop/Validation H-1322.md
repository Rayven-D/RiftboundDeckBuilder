---
tags: [loop, validation]
item: H-1322
updated: 2026-12-14
---
# Validation H-1322

**Item:** H-1322 (builder): Chromium page crash on 390 px email-link sign-ins. Accept: *Cause found; 5 of 5 repeated
390 link sign-ins pass, or a recorded reason it is the test browser only.* Links: [[Validation H-1310 H-1311 H-1314]],
UI Sweep 2026-12-13 [[Sign-in]] #2.

**Branch:** `loop/board-2026-12-14-1040`, uncommitted working tree on top of 933eaa59.

**Builder's claim:** the app, not the test browser. Set a password opened inside the email-link URL clean-up's
same-route `vt-instant` view transition and Chromium's renderer died. Fix: `routeSettled(router)`
(`web/src/app/shared/route-transition.ts`), awaited in `ensurePassword()` and `promptUsername()`
(`web/src/app/core/sync/sync.service.ts`).

## Checks run

| Check | Result |
|---|---|
| Accept, part 1: cause. The new e2e with the `sync.service.ts` fix reverted to HEAD (all else as built), `-g H-1322`, 1 run then `--repeat-each=4` | Crash reproduced: 3 of 5 runs failed with `page.waitForTimeout: Page crashed` on the **first** sign-in of the run (2 runs passed all 5). Fix restored afterwards (`git diff --stat` = 6 insertions, as built). Cause confirmed |
| Accept, part 2: 5 of 5 repeated 390 link sign-ins, with the fix: `H-1322 at 390` in the full emulator run + `--repeat-each=3` | 4 of 4 runs pass = 20 of 20 sign-ins, no crash; Set a password never added during `vt-instant` (`[false]` each time) |
| Unit mutation: `set-password-prompt.spec.ts` with the fix reverted | Both new H-1322 tests fail (guards bite); restored |
| V-008 `ng test --watch=false` | 229 files, 3699 tests pass; 0 `NG0`, 0 unhandled errors (L-002) |
| V-008 `ng lint` | All files pass |
| V-008 `ng build` | Pass |
| New specs, verbose | `route-transition.spec.ts` 4/4, `set-password-prompt.spec.ts` 5/5 (2 new) |
| Full emulator suite `npm run e2e:emulators` (JDK 21, `FUNCTIONS_DISCOVERY_TIMEOUT=60`) | 26 passed (4.6 min); includes the H-1311 Set a password close/Enter checks (L-028) |
| V-011 host-neutral | New imports are `@angular/router` and `rxjs` only |
| V-012 `RGAPI-` | No hit in `web/` (brain hits are check descriptions, pre-existing) |
| V-009 wikilinks in changed notes | [[Browser Tests]], [[Session Log 2026-12-06 to 2026-12-10]] resolve |
| L-029 untracked files | `web/src/app/shared/route-transition.spec.ts` is new and untracked: it must be added in the commit |
| L-030 evidence PNGs | `git diff HEAD --stat -- '*.png'`: none rewritten |
| Servers | Emulators and `ng serve` were started by `emulators:exec` / Playwright and stopped by them; no port left listening |

## Notes
- The e2e guard is probabilistic: without the fix, 2 of 5 runs of 5 sign-ins still passed. It catches a regression
  most of the time, not every time; the unit guards are the deterministic ones.
- Without the fix the crash hit the first sign-in of a fresh context, matching UI Sweep 2026-12-13 Sign-in #2, so not
  only repeated runs.

## Result
2026-12-14 · H-1322 · PASS · Accept (cause: fix reverted 3 of 5 runs crash; fixed 20 of 20 sign-ins pass), unit 3699, lint, build, emulators 26, unit mutation, V-009/V-011/V-012, L-002/L-028/L-029/L-030 · failures: none
