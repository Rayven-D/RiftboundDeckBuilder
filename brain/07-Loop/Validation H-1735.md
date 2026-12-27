---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation H-1735

2026-12-25 · H-1735 (branch `loop/H-1735-timing-tests`, fba331a4) · **PASS, on condition** that `npm run lint` (and `npm run build`) pass before the merge · no tests, build, lint or browser run by the validator (shared PC, no test slot); builder runs reused from their logs · no rows filed

## Checks
| Check | Result |
|---|---|
| Accept, three full runs | **Reused from the builder (fba331a4).** `h1735-new1.txt`, `-new2`, `-new3`: `npm test`, each 4203/4203 in 253 files, then 2/2 speed tests. Run with `VITEST_MAX_WORKERS=2`. |
| Before the change | Reused (e9b7a5e5, which differs from the base only in brain notes). `h1735-old.txt`: 4201 passed, 1 failed (WISH-095 190.4 ms, limit 150). |
| Accept, slowdown | Reused. `h1735-slow.txt` (work done 8 times, temporary): WISH-095 280.7 ms (limit 150) and COPY-107 1230.7 ms (limit 1000) both failed. See the limit of this below. |
| Moved tests | By script. COPY-107 identical; WISH-095 differs only in comments. Helpers lose only defaults that these tests never used, so the data is the same. The other 21 and 22 tests are unchanged; no unused import or helper left in the four files. |
| Test counts | 4202 before; minus 2 moved, plus 3 in `timing-tests.spec.ts` = 4203, plus 2 speed tests. |
| `test.mjs` | Run against a stub `ng` (no tests): both parts run when the first fails; exit 1, 1, 2 for either or both failing; `--watch=false` and `--no-watch` dropped; subset and watch arguments go to one `ng test` with its exit code. |
| README one-file command | Test discovery only (the Angular builder's `findTests`): it finds the speed test, although the default options exclude `*.timing.spec.ts`. |
| L-002 | No `NG0` codes or unhandled errors in the three logs. |
| V-008 | Unit: reused. **Lint: SKIPPED (not run).** **Build: SKIPPED (not run;** no app code changed**).** Browser tests: none needed. |

## What the slowdown evidence does not show
The limits are unchanged (150 ms and 1000/200 ms), as the row's proposal says. The specs say 50 ms (WISH-095), 100 ms and 20 ms (COPY-107). So a slowdown that is past the spec's budget but under the test's limit still passes: up to 3 times the budget for WISH-095, 10 times for COPY-107. The 8x run shows that a large slowdown fails, not that any slowdown past the budget does. The Accept is read here as "the tests still catch what they caught before". Read word for word, its second half is not met, before or after this change.

Also not shown: a failure from `applyArrivals` or `autoFill` (the first `expect` stopped each test), and a slow run through `npm test` itself (the exit code was checked with the stub).

## Notes
- These leave the speed tests out: `ng test`, `npm test -- --filter=...`, and `--include` with a folder, a glob or a source file. With `--filter=WISH-095` no test would match. The README says this for `ng test` only. Plain `npm test` runs both, and the release skill and V-008 use it.
- `timing-tests.spec.ts` checks `test.mjs` by its text, not by running it.
- COPY-107's `computePlaces` takes about 175 ms alone under test (board row), above the spec's 100 ms. The spec's figure is for a mid-range laptop, not this test environment.
