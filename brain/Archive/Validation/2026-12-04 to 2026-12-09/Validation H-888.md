---
tags: [loop, validation]
item: H-888
archived: true
archived_on: 2026-12-13
---
# Validation H-888

A functions emulator test for SPEC-019 0.1.5 AC 26 (closing a trade needs no friendship). Commit 7e8e8b3 adds one test to `functions/test/trades.test.ts` and updates the board row. No production code changed.

## Run 1 (2026-12-06)

2026-12-06 · H-888 · PASS · `npm run test:functions` (in `functions/`, JDK 21 first on PATH), AC 26 read against the test, L-003, L-007 (scoped to AC 26 only), L-004 (pins unchanged by diff) · failures: none

| Check | Result |
|---|---|
| `npm run test:functions` | exit 0; 9 files, 99 of 99 tests passed (vitest default reporter, so the test line is not printed) |
| AC 26 vs the test | `describe('SPEC-019 AC 26 / TRADE-001 / TRADE-060 (8) ...')`, one test. Deletes `users/a/friends/b` and keeps `users/b/friends/a`; `acceptTrade` and `counterTrade` (expectedRevision 1) both refused `FAILED_PRECONDITION` with reason `NOT_FRIENDS` and the trade doc is unchanged; `declineTrade` returns `declined`, then `status declined`, `awaiting null`, `closedAt` and `expireAt` Timestamps, last `history` entry `declined` by b; a second pending trade with the edge removed: `cancelTrade` by the proposer succeeds with `cancelReason byProposer`, `awaiting null`. Every clause of AC 26 is asserted. |
| Diff scope | `git diff HEAD~1 --stat`: the test file (+30) and the board row only; no `functions/src` change |
| Servers | Ports 8080/5001/9099 were held by another worktree; waited until free. After the run none of the three is listening (the emulators shut down with `emulators:exec`). I started nothing else. |

## Notes
- The test's `describe` title carries "AC 26 / TRADE-001 / TRADE-060 (8)", so the Accept name matches. TRADE-064 and TRADE-065 (named in AC 26's heading) are not named in the test title; the test covers their behaviour (decline and cancel result fields). Not a failure.
