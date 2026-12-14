---
tags: [loop, validation]
item: H-865
archived: true
archived_on: 2026-12-13
---
# Validation H-865

Friend pages on a cold load keep their view (SPEC-018 FRND-068). Branch `claude/wizardly-bassi-41c318`, HEAD faf50eb. Diff base `4ac9344` (origin/loop/H-829-friends-trades). Build note: [[Friend Pages Build H-860]] (Later fixes). Also in scope: the trade editor's re-open workaround removed ([[Trade Screens Build H-834]]) and `e2e:emulators` on `demo-rift-builder` ([[Browser Tests]]).

## Run 1 (2026-12-06)

2026-12-06 · H-865 · PASS · lint, build (default + emulators), web unit, test:rules, test:functions, e2e:emulators (deep-link cold load), old-code regression run, effect-order mutation run, L-002, L-003, L-007 scripted FRND-ID grep, L-008, V-009, V-010, V-011, V-012, env secrets · failures: none

| Check | Result |
|---|---|
| `npm run lint` (web) | exit 0, "All files pass linting." |
| `npm run build` (web) | exit 0, bundle generated; `demo-rift-builder` is not in `dist/web` |
| `ng build --configuration emulators` | exit 0; `demo-rift-builder` is in the bundle (fileReplacements work) |
| `npm test -- --watch=false` (web) | exit 0; 171 files, 2596 of 2596 tests passed |
| L-002 (unit output) | no `NG0` code, no unhandled error; only jsdom's "Not implemented: Window's scrollTo()" lines (known noise) |
| `npm run test:rules` (JDK 21 first on PATH) | exit 0; 13 files, 115 of 115 |
| `npm run test:functions` (JDK 21) | exit 0; 9 files, 99 of 99 |
| `npm run e2e:emulators` (JDK 21) | exit 0; 1 passed (59.4 s); the log shows `Detected demo project ID "demo-rift-builder"`; B opens A's wishlist with `b.goto('/friends/<uidA>/wishlist')`, a full page load, and the offer link appears (Accept: a cold load shows the friend's data). Ports 8080, 9099, 5001, 4320 free before and after. |
| Old-code regression (L-008, builder's "the 3 race tests fail on the old code") | `friend-view.service.ts` and `friend-space.ts` swapped back to 4ac9344, then restored: 4 of 62 tests fail (both cold-load tests, switch re-opens, switch in flight); the 3 race tests are among them, so the claim holds |
| Effect order (root effect clears before the page's effect re-opens) | Angular 22.3.0 `ApplicationRef.synchronizeOnce` flushes `rootEffectScheduler` before it refreshes any view, so root effects (FriendViews, created in a root service) run before component effects in the same tick. Guarded by tests: with the clear deferred to a microtask (mutation, then restored), 3 tests fail (friend-space "switch re-opens", "switch in flight", trade-editor "account switch opens again") |
| Workaround removed | `trade-editor.ts` no longer checks `s.view / loading / error`; the H-865 cold-load and account-switch tests in `trade-editor.spec.ts` pass |
| L-003 (Accept ACs) | FRND-068 named in 11 spec-file lines; the uid-arrives-late test is `FRND-068 / H-865 cold load: ... null → uid` (two orders: after the answer and while in flight) |
| L-007 scripted grep (SPEC-018 MUST IDs, 49) | every ID named in a test under `web/src`, `web/e2e`, `web/rules-tests`, `functions/`; unnamed list: none |
| `environment.emulators.ts` secrets | spreads `environment.development.ts` (`apiKey: 'demo-api-key'`, `appId: 'demo-app'`) and only changes `projectId`; no key or secret |
| V-009 | new wikilinks in the changed notes resolve (Browser Tests, Friend Pages Build H-860, Trade Screens Build H-834) |
| V-010 | no metagame terms in the added web lines |
| V-011 | no Firebase import outside `core/sync/adapters/` |
| V-012 | `git grep RGAPI-` hits only spec and checks prose (unchanged) |
| L-001 / L-004 / L-014 | not in scope: no spec changed |
| L-013 | not in scope: no new key or click handler |

Notes
- SPEC-018 FRND-068 names sign-out only; the account-switch clear predates H-865 (it was in the H-860 code) and API Contracts v1.55 records it. No spec change asked for here.
