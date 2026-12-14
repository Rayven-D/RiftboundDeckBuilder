---
tags: [loop, validation]
item: H-880
archived: true
archived_on: 2026-12-13
---
# Validation H-880

Trades back end (SPEC-019 0.1.4, no screens): the five trade callables, the accept transaction, `shared/trades.ts` and `shared/trade-plan.ts`, `trades/` and `tradeReceipts/` rules, indexes and TTL, the TRADE-130 / TRADE-131 hooks, and the web `TradesRemote` adapter and `TradesService`. Branch `claude/vibrant-bose-1ced42`, diff base `origin/loop/H-829-friends-trades` (26 files). Links: [[Trades]] · [[Cloud Functions]] · [[API Contracts]] · [[Firestore Data Shape]] · [[Plan Friends and Trades]].

## Run 1 (2026-12-05)

2026-12-05 · H-880 · FAIL · functions build + test:functions, V-008 (lint, build, unit), test:rules, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008 · 1 traceability failure (H-882); 1 spec ambiguity routed to spec-writer (H-883)

**Checks run**
- Functions: `npm run test:functions` (build + functions, Firestore and auth emulators, JDK 21.0.13): 7 files, 78/78 pass, exit 0. `functions/test/trades.test.ts` has 27 cases: AC 2 to 10, 15 to 18, 21, 22. They cover the atomic accept (AC 7: both collections, Ari's folders, the Jinx Aggro `update()` of `copies` / `copiesUpdatedAt` / `syncedAt` only, Bea's wishlist tombstone, one stamp S, `syncedAt`, receipts), a clean failure on a missing copy (AC 8) and on a copy now in a locked deck (every document unchanged, still pending), counters swapping roles (AC 5), one-sided trades both ways (AC 4, including a request accepted by the giver), decline and cancel with retries (AC 15), a non-friend refused (`NOT_FRIENDS`), unfriending (AC 10) and account deletion (AC 21) cancelling open trades, idempotent propose and accept, and concurrent accept and cancel (AC 18).
- V-008 web: `ng lint` all files pass; `npm run build` exit 0 (initial 556.06 kB); `ng test --watch=false`: first run 2341/2342, with 1 timeout (`collection-search.spec.ts` SPEC-007 AC 45, 5096 ms, a file this item doesn't touch; it ran beside the functions emulators). Rerun alone: 161 files, 2342/2342 pass, exit 0.
- test:rules (JDK 21): 12 files, 111/111 pass, exit 0. `trades.test.ts` (10 cases, TRADE-160, AC 20, the `watchOpen` listener query and History query against the rules) and `indexes.test.ts` (TRADE-161: exactly the two `trades` composite indexes, `history` and receipt `deltas` exempt, TTL on `expireAt`).
- Emulators: all stopped after each run. No java process remained, and ports 8080, 9099, 5001, 4400, 4000, 4500 and 9150 were free.
- L-002: unit output has 0 `NG0` codes and 0 unhandled errors.
- L-008: the session log's numbers (78/78, 2342/2342, 111/111, 27 cases) match this run.
- V-010 (no metagame terms in the trade files), V-011 (no Firebase imports outside the adapters folder; `shared/` has none), V-012 (`RGAPI-` only in two docs that describe the check): pass.
- V-009: wikilinks added in the brain diff resolve ([[Plan Friends and Trades]], [[API Contracts]]); the board row, Cloud Functions, API Contracts 1.51 and Data Shape notes describe what was built, including the H-881 split.
- Code read against the Accept column and the orchestrator brief: `acceptTrade` is one `runTransaction` that reads first and writes only when `planTradeAccept()` passes; it writes the server `syncedAt`; deck docs get `tx.update(copies, copiesUpdatedAt, syncedAt)`; `removeFriend` cancels open trades inside its own transaction; `TradesService` flushes before propose, counter and accept, runs `syncNow()` after accept, and its one listener sets `FriendsBadge.trades`.
- L-003 / L-007: the in-scope ACs (2 to 10, 14 to 22) are named by tests. ACs 11 to 13 belong to H-881. 54 of the 84 TRADE IDs are named by a test (grep of the five test files); the unnamed ones are UI rows (H-834), section H (H-881) or the ones listed under Failures.

**Failures**
- traceability (L-007) → H-882: the back-end MUSTs TRADE-054, 055, 068, 093 and 141 have no test naming them. 054, 055, 068 and 141 are exercised under other IDs (AC 21 `partyNames`, AC 5 and 10 history, AC 7 `closedAt` / `expireAt`, AC 16 limits). TRADE-093's clause "copies received in a trade can't be sent in the same trade" has no test at all.

**Notes**
- H-883 (spec-writer): TRADE-001 says the friendship is checked "on every action (TRADE-060 (8))", but its first sentence names only propose, counter and accept. H-880 skips the check for decline and cancel, which is documented as *default, proposed*. This is an ambiguity in the spec, not a builder error.
- The H-881 split is acceptable. Section H (TRADE-104 to 107 and 109, ACs 11 to 13) is client merge work and has its own row, and H-880 already writes the receipts with `deltas` and the stamp that H-881 needs. But H-834 (screens, the first way users can accept) depends only on H-860 and H-880, not on H-881. Without H-881, an accept can lose an unpushed edit (API Contracts says so). Add H-881 to H-834's Depends, or block release until it is done.
- TRADE-099a (SHOULD, accept under 3 s with 50 decks each and 50 lines) is not measured anywhere.
- TRADE-055 says `history[].at` is server time. Propose and counter use `Timestamp.now()` in the function (the function's clock, because `serverTimestamp()` can't go in an array). This is documented in API Contracts.
- Builder choices, all marked *default, proposed*: a missing `state/collection` is created with `catalogVersion: ''`; old lock keys are ignored once copies are migrated; TTL is used rather than a scheduled function.
- The unit-test timeout in `collection-search.spec.ts` under load is flakiness that existed before this item. The builder saw it too.

## Retry 1 (2026-12-06)

2026-12-06 · H-880 (try 2) + H-882 · FAIL · functions build + test:functions, V-008 (lint, build, unit), test:rules, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008 · H-882 PASS on its own Accept; H-880 FAIL: 1 traceability failure (H-885)

**Checks run** (base `origin/loop/H-829-friends-trades`; since try 1 only `functions/test/trades.test.ts` and `web/src/app/shared/trades/trade-plan.spec.ts` changed, commit 65a012e)
- Functions: `npm run test:functions` (tsc build + functions, Firestore and auth emulators, JDK 21.0.13): 7 files, 79/79 pass, exit 0 (78 in try 1, plus the new TRADE-093 case).
- V-008 web: `ng lint` all files pass; `npm run build` exit 0 (initial 556.06 kB); `ng test --watch=false`: 161 files, 2344/2344 pass, exit 0 (2342 in try 1, plus the two new TRADE-093 cases).
- test:rules (JDK 21): 12 files, 111/111 pass, exit 0.
- Emulators: each `emulators:exec` shut down; afterwards no process of this worktree held 8080, 9099, 5001, 4400, 4000, 4500 or 9150. Another worktree's emulators (wizardly-bassi) held the ports for a while, so test:rules waited for them to free up first.
- L-002: unit output has 0 `NG0` codes and 0 unhandled errors.
- V-010, V-011, V-012: pass (no metagame terms in the trade files; no Firebase imports outside the adapters folder or in `shared/`; `RGAPI-` only in brain notes that describe the check; `.env` ignored).
- H-882 Accept: TRADE-054 (counter after a rename: `partyNames` holds "Bea2"), TRADE-055 (full `proposed`, `countered` and `declined` entries with `toEqual`, `at` a Timestamp), TRADE-068 (`updatedAt` on propose and counter; `updatedAt` = `closedAt`, `expireAt` set on accept, decline and cancel), TRADE-093 and TRADE-141 (AC 16 callable limits) are each named by a passing test.
- TRADE-093's received-copies clause is really tested: the functions case has Bea owning 0 Ion Arc OGN-012, sending ×1 and receiving ×1; accept fails `ACCEPT_UNAVAILABLE` with `available: 0` on her `self` line, and both users' documents and the trade are unchanged and still pending. `trade-plan.spec.ts` checks the same refusal in `planTradeAccept()` plus the positive case (give ×4, get ×1 of one printing nets to 2).
- L-003 / L-007, full grep of the six trade test files for all 84 SPEC-019 0.1.4 IDs: 57 named. Unnamed: UI rows for H-834 (TRADE-004, 005, 011, 013, 014a, 015 to 018, 110a, 112 to 115), section H for H-881 (105 to 108; 104 and 109 are already named), SHOULD 099a, and the back-end rows below. In-scope ACs 2 to 10 and 15 to 22 are named. AC 14 is not named, but it is a UI and e2e AC (H-834); its back-end parts (TRADE-110 badge, TRADE-110 / 111 queries) are named in `trades.service.spec.ts` and `rules-tests/trades.test.ts`.

**Failures**
- traceability (L-007) → H-885: three in-scope back-end MUSTs have no test naming them, although each is exercised under other IDs. TRADE-066 (errors are `HttpsError`s with the TRADE-150 code and `details`, no display text): checked by the `refused()` helper in every refusal case, but not named. TRADE-085 (flush before propose, counter and accept): checked by the `TradesService` test titled TRADE-101. TRADE-162 (one copy of the pure logic in `shared/`, imported by `web/` and `functions/`): `trade-plan.spec.ts` imports `@shared/trade-plan` and the callables import `../../shared/trade-plan`, but no test names the ID. Try 1 missed these three; the H-882 fix did not cover them because H-882 listed only five IDs.

**Notes**
- Not counted as failures: TRADE-002 and TRADE-036 (scope statements: no payment, no undo; no undo callable exists), TRADE-067 (region and deploy, ADR-0012) and TRADE-163 (where tests live) are not behaviour that a test can name in a useful way.
- `rules-tests/indexes.test.ts` names "AC 23" in its describe title; that is SPEC-010's AC 23, not SPEC-019's two-user e2e AC 23.
- The try-1 notes still apply: H-883 (TRADE-001 ambiguity) is open; H-834 should depend on H-881; TRADE-099a is not measured.

## Retry 2 (2026-12-06)

2026-12-06 · H-880 (try 3) + H-885 · PASS · functions build + test:functions, V-008 (lint, build, unit), test:rules, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008 · none

**Checks run** (base `origin/loop/H-829-friends-trades`; since try 2 only tests changed, commit 7ec5a96: `functions/test/trades.test.ts`, `web/src/app/core/trades/trades.service.spec.ts`, `web/src/app/shared/trades/trade-plan.spec.ts`, and a describe label in `web/rules-tests/indexes.test.ts`)
- Functions: `npm run test:functions` (tsc build + functions, Firestore and auth emulators, JDK 21.0.13). First run: 80/81, one timeout (`friends.test.ts` FRND AC 1, the first test of the run, 30 s; the file is unchanged by this item and the emulator was cold). Rerun: 7 files, 81/81 pass, exit 0 (79 in try 2, plus TRADE-066 and TRADE-162).
- V-008 web: `ng lint` all files pass; `npm run build` exit 0; `ng test --watch=false`: 161 files, 2346/2346 pass, exit 0 (2344 in try 2, plus TRADE-085 and TRADE-162).
- test:rules (JDK 21): 12 files, 111/111 pass, exit 0.
- Emulators: wizardly-bassi's emulators held 8080, 5001, 9099 and 4400 at the start; the emulator runs waited until those ports were free. After each `emulators:exec`, no process held 8080, 9099, 5001, 4400, 4000, 4500 or 9150, and no java process was left.
- L-002: unit output has 0 `NG0` codes and 0 unhandled errors.
- L-008: the caller's numbers (81/81, 111/111, 2346/2346) match this run.
- V-010, V-011, V-012: no production code changed since try 2; `git grep` finds no `RGAPI-` outside `brain/` and no Firebase imports outside the adapters folder.
- H-885 Accept: each new test really tests its requirement. **TRADE-066**: a `proposeTrade` over the callable protocol returns `{ status: 'FAILED_PRECONDITION', message: 'SENDING_UNAVAILABLE', details: { reason, lines: [{ side, cardKey, copyKey, available: 4 }] } }`, and an accept on a cancelled trade returns `TRADE_CLOSED` with `details.status: 'cancelled'`; the message is the reason code only, with no card text. **TRADE-085**: the call log is exactly flush, propose, flush, counter, flush, accept. **TRADE-162**: a functions test checks that `functions/src/trades.ts` imports `planTradeAccept`, `tradeAvailability` and `visibleAvailability` from `../../shared/trade-plan` and `allowedReceive` from `../../shared/trades`, and that no file in `functions/src/` defines them; a web test checks `planTradeAccept()` and `tradeAvailability()` give the same output for the same inputs and leave their inputs unchanged. TRADE-114 was also added to the AC 7 title, with a check that Bea's receipt holds none of Ari's folder or deck ids or names.
- L-003 / L-007, a scripted grep of all 84 SPEC-019 IDs (every `| TRADE-… |` row in [[Trades]]) over the six trade test files in the diff: 61 named, 23 unnamed. The unnamed list matches the caller's exactly: TRADE-002, 004, 005, 011, 013, 014a, 015, 016, 017, 018, 036, 067, 099a, 105, 106, 107, 108, 109, 110a, 112, 113, 115, 163. Classification checked against the spec rows: screens (H-834) are 004, 005, 011, 013, 014a, 015 to 018 (section B and the starting points), 110a (sign-in notice), 112 (detail and history screen), 113 (notices) and 115 (an open trade screen's live updates); section H (H-881) is 105, 106, 107 and 109; scope or deploy statements are 002 (no payment or shipping), 036 (no Undo), 067 (region and deploy, ADR-0012) and 163 (where tests live); 099a is a SHOULD and is not measured. ACs grepped 1 to 25: unnamed are AC 1, 23, 24 and 25 (screens and two-user e2e, H-834) and AC 11 to 13 (H-881). The only "AC 23" match is `indexes.test.ts`, now labelled "SPEC-010 AC 23", so it no longer reads as SPEC-019's e2e AC.

**Failures**
- None.

**Notes**
- TRADE-108 (residual risks) is in section H, but H-881's row names only 105, 106, 107 and 109. It is a statement of accepted risks, not behaviour to test, so this is not a gap.
- TRADE-162's web side is so far imported only by `trade-plan.spec.ts` (through `@shared/trade-plan`); no web production code uses the shared plan yet, because there are no screens. H-834's pickers should import it from `@shared`. The web test title says "no card data", but the test checks purity only.
- The functions cold-start timeout (friends AC 1, 30 s, first test of the run) is flakiness, like try 1's `collection-search` unit timeout.
- The try-1 notes still apply: H-883 (TRADE-001 ambiguity) is open; H-834 should depend on H-881; TRADE-099a is not measured.
