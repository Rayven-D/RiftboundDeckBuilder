---
tags: [loop, validation]
item: H-834
archived: true
archived_on: 2026-12-13
---
# Validation H-834

Trade screens (SPEC-019 [[Trades]]): the trade editor (new and counter), the trade page, the Trades tab, the trade notices and the first two-user emulator e2e, built over the H-880 back end. Branch `claude/wizardly-bassi-41c318`, HEAD dec574d (merge of `loop/H-829-friends-trades`, which brings H-881 and SPEC-019 0.1.5; not H-834's work). Diff base `c9b4054` (origin/loop/H-829-friends-trades). Build note: [[Trade Screens Build H-834]].

## Run 1 (2026-12-06)

2026-12-06 · H-834 · PASS · lint, build, web unit, test:rules, test:functions, e2e:emulators, L-007 scripted TRADE-ID grep (84 IDs), L-003 AC grep (ACs 1 to 26), spec strings word for word, V-009, V-010, V-011, V-012, L-001/L-004 pins, L-002, L-013 (not in scope), L-014 (applied in 0.1.5) · failures: none

| Check | Result |
|---|---|
| `npm run lint` (web) | exit 0, "All files pass linting." |
| `npm run build` (web) | exit 0, bundle generated |
| `npm test -- --watch=false` (web) | exit 0; 171 files, 2589 of 2589 tests passed |
| L-002 (unit output) | no `NG0` code, no unhandled error; only jsdom's "Not implemented: Window's scrollTo()" lines (known noise) |
| `npm run test:rules` (JDK 21 first on PATH) | exit 0; 13 files, 115 of 115 |
| `npm run test:functions` (JDK 21) | exit 0; 9 files, 99 of 99 |
| `npm run e2e:emulators` (JDK 21) | exit 0; 1 passed: "SPEC-019 AC 23 / TRADE-163 (d): two friends trade from a wishlist, counter and accept; both collections and the wishlist follow" (47.1 s; 59.2 s total), Chromium full browser channel; emulators shut down by `emulators:exec`; ports 8080, 9099, 5001, 4320 free before and after |
| L-007 scripted grep | every TRADE ID in Trades.md (84) grepped word-for-word in all tracked test files (`*.spec.ts`, `*.test.ts`, `*.emu.ts`, `rules-tests/`, `functions/` tests, `e2e/`). Unnamed: **TRADE-002** (physical trade, out-of-app exclusions, descriptive), **TRADE-067** (region / runtime / deploy, ADR-0012), **TRADE-099a** (SHOULD, server speed target). None is in H-834's screen scope. Within H-834's own new test files, TRADE-030, 031, 035, 037 are not named; they are server state-machine rules named and tested in the H-880 functions tests, and the UI side of 031/037 (counter swaps roles, any rounds) is asserted under TRADE-019 / AC 5 and in the e2e |
| L-003 AC grep | ACs 1 to 26 each named in at least 18 test lines. H-834's screen ACs are named in its tests: AC 1, 4, 5, 8, 14, 15, 24 (trade-editor, trade-detail, trades-list specs), AC 25 (trade-notices spec), AC 23 (e2e). No AC vs requirement disagreement found |
| Strings vs spec | about 50 TRADE-010…019, 014a, 018, 110a, 111…115 strings grepped in code and specs: "I send nothing", "`<friend>` sends nothing (a gift)", "You send nothing.", "… sends nothing. This is a gift.", "A trade needs cards on at least one side.", every TRADE-014a One-sided sentence (Review, trade page both sides, list summaries "(one-sided)" / "(gift)", both accept-confirm first lines), "View trades", the sign-in notice copy, the Review-dialog lines, the TRADE-015 messages, confirms, History statuses, TRADE-115 alerts. All present in code and asserted in a spec; the gift confirm is built with plural handling ("1 card arrives" / "2 cards arrive") and both forms are asserted |
| V-009 | wikilinks added in the changed brain files resolve; 14 screenshots present (7 views at 1440 and 390) |
| V-010 | no metagame terms in the added `web/src` lines |
| V-011 | no Firebase import outside `core/sync/adapters/` (trades adapter is inside it) |
| V-012 | `git grep RGAPI-` hits only brain notes that discuss the key (pre-existing); none in `web/dist` |
| L-013 | not in scope: no keyboard / click handler added on a native button or link |

## Notes
- Pins: [[Trade Screens Build H-834]] and [[API Contracts]] "Trade screens" say SPEC-019 **0.1.4**; the spec is now 0.1.5 (merged in dec574d). 0.1.5 changes only server rules (decline / cancel skip the friendship check, AC 26, tested by H-888) and other notes' impacts, so no screen requirement differs. A text-only pin bump when the build note is next touched; no row filed.
- Client vs 0.1.5: the TRADE-115 "You're no longer friends" alert disables actions only when the trade was closed with `cancelReason: 'unfriended'`, so it does not contradict "decline and cancel can always close a pending trade".
- `e2e:emulators` runs the emulators under the real project id (`riftbound-deckbuilder`, to match the dev environment config), not a `demo-` id. The Functions emulator warns that calls to non-emulated services (hosting, storage, pubsub, database) "will affect production". The trade functions use only Firestore and Auth, both emulated, so this run touched nothing real; worth a `demo-` project id (or an env override) later. Not filed (no failing check).
- The build note's 9 *default, proposed* choices and the H-864 picker follow-up need RJ's review (`needs-RJ`); not a validation failure.
- A full `design:accessibility-review` audit was not run (usage rules). The a11y behaviours the spec requires (role alert with focus on a failed accept, role status on live changes, `aria-disabled` with help text, focus to Cancel in the accept confirm, View trades moving focus to the Trades tab, One-sided as icon plus text) are asserted in the unit specs; one screenshot (trade-one-sided-1440) looked consistent.
