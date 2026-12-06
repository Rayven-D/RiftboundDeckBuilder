---
tags: [loop, validation]
item: H-880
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
