---
tags: [loop, validation]
item: H-881
archived: true
archived_on: 2026-12-13
---
# Validation H-881

Trade sync safety (SPEC-019 0.1.4 section H: TRADE-101…109, ACs 11 to 13): the receipts pull with its third `receipts` cursor (TRADE-105), `shared/trade-rebase.ts` `rebaseOnReceipt()` and the merge cases (a) to (d) for cards, placements, deck copies and wishlist entries (`web/src/app/shared/sync/rebase.ts`, TRADE-106), the TRADE-107 unlock and notice, and the functions-emulator test for AC 11. Branch `claude/vibrant-bose-1ced42`, build commit 55ca9fa, diff base `origin/loop/H-829-friends-trades` at 32fd240 (20 files). Links: [[Trades]] · [[API Contracts]] · [[Firestore Data Shape]] · [[Validator Lessons]]

## Run 1 (2026-12-06)

2026-12-06 · H-881 · PASS · functions build + test:functions, V-008 (lint, build, unit), test:rules, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008 · no failures in H-881's Accept; 1 spec-drift row to spec-writer (H-887, SPEC-010 vs SPEC-019 section H beyond H-886's read counts)

**Checks run**
- Functions: `npm run test:functions` (build, then the functions, Firestore and auth emulators, JDK 21.0.13): 9 files, 98/98 pass, exit 0. `functions/test/trade-rebase.test.ts` runs a real `proposeTrade` and `acceptTrade`, reads Bea's state since the cursor and then her receipts, feeds the shared `rebaseOnReceipt()`, and pushes the result. Ion Arc ends at `q` 5 / `p` {OGN-012: 5}, stamped after S, and Lightning Rush keeps the trade's 1 (case (b)). This is AC 11.
- V-008 web: `ng lint` reports all files pass. `npm run build` exits 0. `ng test --watch=false`: 166 files, 2452/2452 pass, exit 0.
- test:rules (JDK 21): 13 files, 115/115 pass, exit 0. This includes `trade-receipts-adapter.test.ts`, which runs the real `FirestoreRemoteStore.pull()` on the emulator: a full read reads every receipt, an empty pull skips the query, the cursor query reads only newer receipts, and another user can't read them.
- Emulators: every run stopped its own emulators. Afterwards ports 8080, 5001, 9099, 4000, 4400, 4500 and 9150 were free.
- Shared sync regression: every existing sync spec still passes. The only edits to existing tests are three read-count pins moved by +1: `sync-engine-major` AC 83 (2 → 3), `sync-engine-first-sign-in` (3 → 4) and `test-data-ops` (8 → 9). Each change comes from the receipts query and is known (H-886).
- L-002: the unit output has 0 `NG0` codes and 0 "unhandled" lines.
- L-008: the Session Log's numbers match this run. That is web unit 2452/2452, functions 9 files 98/98 and rules 13 files 115/115. "63 new" matches a count of the new `it(` cases: 33 in `trade-rebase.spec.ts` (5 per item kind across 4 kinds, plus 13), 24 in `merge-trade-rebase.spec.ts` and 6 in `sync-engine-trade-receipts.spec.ts`.
- L-003 / L-007, a scripted grep (`grep -rlE "TRADE-1nn\b"` and `AC nn` over `web/src`, `web/rules-tests` and `functions/test`) of every section H ID and ACs 11 to 13:
  - TRADE-101, 102 and 103 are named in `trades.service.spec.ts` (H-880, unchanged).
  - TRADE-104 to 109 are named in the new H-881 specs. TRADE-106 (a), (b), (c) and (d) each get a test for each of the four item kinds, both in `trade-rebase.spec.ts` (pure) and in `merge-trade-rebase.spec.ts` (through `mergePulled`).
  - TRADE-107 is named in `merge-trade-rebase.spec.ts` and `sync-engine-trade-receipts.spec.ts`. TRADE-108 (b) and (c) are named in both rebase specs.
  - AC 11 is named by the unit specs and the functions-emulator test, AC 12 by the engine and pure specs, and AC 13 by the engine and merge specs.
  - **Unnamed list: none.**
- V-009: the wikilinks the brain diff adds ([[API Contracts]], [[Firestore Data Shape]], [[Trades]]) resolve. API Contracts is at 1.53 and has a changelog line. Data Shape's `board` lists H-881.
- V-010: the diff adds no metagame terms. V-011: no Firebase import outside `core/sync/adapters/`, and `shared/trade-rebase.ts` and `shared/sync/rebase.ts` import none. V-012: no `RGAPI-` in code, and `.env` is ignored. All three pass.
- Builder's *default, proposed* choices, checked against SPEC-019's text:
  - (1) A document counts as handled only when a pull returns it with `syncedAt` ≥ the receipt's. This narrows TRADE-106's "once a pull has returned K's document" and matches TRADE-105's ordering, and a receipt seen before its write waits for the next pull (tested).
  - (2) A document whose cursor had already passed the write (a log from before H-881) gets no delta. That avoids applying a trade the old merge has already taken, so it doesn't contradict the spec.
  - (3) `removed` is display data. TRADE-104 lists "the `want` change or `removed`", and the signed `want` delta already takes the entry to ≤ 0, which TRADE-106 makes a tombstone.
  - (4) TRADE-107 checks case (b) too. This is required by TRADE-107's own example (a lock the server hadn't heard of, with the deck copies not pending, which is case (b)).
  - The stamp `max(now, max(local t, cloud t) + 1)` is SPEC's `nextStamp(now, max(…))`. `shared/trade-rebase.ts` has its own copy of `nextStamp`, which adds an `isFinite` guard (same rule).
  - No contradictions found.

**Failures**
- None against H-881's Accept.

**Spec drift routed to spec-writer (not a builder failure)**
- H-887: SPEC-010 0.27 doesn't yet say what SPEC-019's Impacts ask of it, apart from the read counts already in H-886.
  - SYNC-041 says a merge write is not pending, except for the listed exceptions. TRADE-106's rebased items are written stamped and **pending**, and SYNC-041 doesn't list them.
  - SYNC-045 says a full read reads "every `state` and `decks` document". It now also reads every receipt.
  - SYNC-030's sync log contents name only the cursors in general. They don't list the `receipts` cursor or the device-local receipt bookkeeping (`receipts.pending` / `merged`).
  - SYNC-011 and SYNC-018 don't have the `acceptTrade` server exception (TRADE-090, TRADE-095). That one dates from H-880.
  - `grep receipt|TRADE-106` in `Accounts and Sync.md` finds nothing.

**Notes**
- The read-count conflict is known and filed as H-886. It covers SYNC-116, SYNC-120, AC 83, AC 94 and first sign-in going from 3 to 4. I didn't file it again.
- The receipts query bills at least 1 read even when it returns nothing. The fake DB counts the same (+1), so the test numbers model billing rather than measure it. API Contracts and Data Shape say "at least 1 billed read", which is accurate.
- The TRADE-107 unlock line is appended to the COPY-065 notice. When the repair has nothing to say, the line is pushed as a notice of its own (`repairMerged`). When the repair returns early (an area is read-only, an unreadable deck or old locks), the line still shows. That is reasonable, but SPEC-019 doesn't say it.
