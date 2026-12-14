---
tags: [loop, validation]
updated: 2026-12-06
archived: true
archived_on: 2026-12-13
---
# Validation H-883 H-886 H-887

2026-12-06 · H-883, H-886, H-887 (try 1 each) · **PASS** · spec-only change, working tree on `claude/vibrant-bose-1ced42` · failures: none

Lessons applied: L-001, L-003, L-004, L-007, L-008, L-009, L-011, L-012, L-014 (the rest are out of scope: no `web/` change).

## Checks
- **Read counts vs tests (L-003, L-008).** First sign-in AC 3 = 4 reads: `sync-engine-first-sign-in.spec.ts:78` asserts 4. AC 83 = 3 reads: `sync-engine-major.spec.ts:55` asserts 3. Receipts-skip test asserts 2 for a pull with no document (`sync-engine-trade-receipts.spec.ts:188`), matching "a pull with no changes stays 2". Test Data Remove = 9: `test-data-ops.spec.ts:186` asserts 9. AC 84 and AC 87 give "+1 per returned document, +1 for the receipts query", with no count asserted. AC 94 asserts no count in any test, and its text is the general formula only.
- **AC 4, "at most 17" vs the test's ≤ 16.** I ran a throwaway copy of `sync-engine-first-sign-in.spec.ts` with the bound replaced by `toBe(-1)`: the measured count is **15** reads (copy deleted). The spec says "at most 17 (was 16; the H-881 test still asserts ≤ 16)". It is a ceiling, derived as 16 + 1, and the text says the test still asserts 16. The test bound (16) is tighter than the spec's (17), so the AC holds. Not a failure, a NOTE: the bound is loose (measured 15), and nobody tightened the test.
- **Code vs spec (H-883).** `functions/src/trades.ts`: `checkFriends` is called in `proposeTrade` (l.179), `counterTrade` (l.228) and accept; `close()` (decline, cancel) never calls it. TRADE-001, TRADE-060 (8), AC 26 and Open question 17 agree with it. TRADE-060's added "(9) and (10) don't apply to them because they carry no lines" is consistent. AC 26 has no test: board row H-888 (builder, P2) already exists.
- **Over-claim (L-011).** H-883's choice is marked *default, proposed*, "no RJ decision", and Open question 17 asks RJ. SPEC-010 0.28, Wishlist 0.1.13, Privacy 0.6.1, ADR-0012 text sync and Test Data 0.3.10 all say "no RJ decision" or "default, proposed"; Privacy 0.6.1 says NEEDS RJ APPROVAL. No new RJ attribution found.
- **Impacts (L-014).** Each SPEC-019 Impacts item is present in its target: SYNC-011 and SYNC-018 (g) (the `acceptTrade` server exception, TRADE-090/095), SYNC-030 (the `receipts` cursor and the pending/merged bookkeeping), SYNC-040/045/116/120 (receipts query), SYNC-041 (the rebase, TRADE-106/107), flush/syncNow (SYNC-175 (d), TRADE-101..103), account deletion (SYNC-173/174 (a), TRADE-131), privacy sentence (Privacy 0.6.1). SPEC-016: WISH-070 and WISH-075 in 0.1.13. SPEC-018 already says its items (FRND-022, FRND-003, FRND-058).
- **Pins (L-001, L-004).** Versions: Trades 0.1.5, Accounts and Sync 0.28, Test Data 0.3.10, Wishlist 0.1.13, Privacy 0.6.1. All present in the Spec Index (SPEC-010, 013, 016, 019). `pins:` and Depends-on lines of Friends, Home, Physical Copies, Your Decks, Test Data, Wishlist and Trades read SPEC-010 0.28 and SPEC-016 0.1.13 as needed; the remaining "0.27" hits are history lines. Changelog (SPEC-012) has `depends_on: [SPEC-010]` with no version pin; its 0.27 text cites only SYNC-151 (unchanged).
- **Line endings.** Edited files are all CRLF throughout (CR count = line count in Accounts and Sync, Trades, Wishlist, Spec Index, Handoff Board).
- **Traceability (L-007).** New requirement SYNC-175 is not named in any test (`grep SYNC-175 web/src functions` finds nothing); its behaviour is covered by the H-880/H-881 tests under TRADE-xxx names (receipts spec AC 11 to 13, TRADE-105/106). NOTE only: spec-only change.

## Open
- None new. H-888 (AC 26 test) was already filed.
