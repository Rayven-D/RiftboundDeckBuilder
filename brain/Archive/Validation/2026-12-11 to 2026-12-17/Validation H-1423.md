---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1423

2026-12-14 · H-1423 · **FAIL** · 2 failures (pins, spec-drift); code and tests otherwise pass.

## Checks run
- Lessons applied: L-001, L-002, L-003, L-007, L-011, L-019, L-020 (no flaky claimed), L-023 and L-024 (partly, see notes).
- Unit (`npm test -- --watch=false`): 3557 pass, 6 fail (3563). No NG0 codes. Failures: `pages/deck-detail/deck-detail.spec.ts` (5, wishlist notice strings) and `shared/add-cards/add-cards.spec.ts:363` ("On trade: 2", removed by FRND-C11). Both are other areas (H-1422, H-1421), filed as H-1467.
- Lint: pass. Build: not run (no build-affecting change beyond Angular templates covered by ng serve in e2e).
- Full e2e (`playwright test`, port 4333): 470 passed, 1 skipped, 0 failed (46 min).
- Emulator two-user suites (own emulators, JDK 21 first, FUNCTIONS_DISCOVERY_TIMEOUT=60): friends-two-user 6/6, trades-two-user 1/1.
- Pin scan (scripted, joined Depends-on lines, parentheses balanced on edited lines): FAIL, see below.
- Source grep of the old Copy Review strings (W1-W9, F5-F12, T1-T15, FRND-C*): all gone from `web/src` except the deferred rows below.
- L-007 scripted grep of MUST IDs with no test-title mention: Wishlist 14 (WISH-007, 010, 011, 016, 031, 050, 053, 056, 073, 077, 090, 092, 093, 094), Friends 8 (FRND-014, 020, 024, 026, 060, 061, 065, 092), Trades 18 (TRADE-001, 002, 030, 035, 037, 050, 052, 055, 057, 058, 066, 067, 068, 096, 097, 141, 160, 161). The item only changes strings; these gaps pre-date it (ranges like "WISH-050…056" in titles are not matched by the grep). Not a failure of this item.

## Failures
1. pins (H-1475): Collection Import, Deck Import, My Collection pin SPEC-005 at 0.42 (now 0.42.1) and SPEC-014 at 0.8 (now 0.8.1); Accounts and Sync pins Trades at 0.1.19 (now 0.1.20).
2. spec-drift (H-1476): Wishlist 0.2.16 WISH-074, ACs 7 and 29 and Summary say the import notice reads "3 cards removed: you have them now.", but the code (core/wishlist/wishlist.ts:533-537, shared/trades/trade-screen.ts:731) and SPEC-003 IMP-073 still say "left your wishlist" (code row H-1464).

## Notes
- The 6 cross-area unit failures are real stale assertions in files other sessions own; acceptable for this branch only if H-1467 is fixed at the merge of H-1420..H-1423 (the merged run branch must be green). On this branch alone the item's "unit tests pass" is not literally met.
- Copy Review rows not applied, each with a reason and row: W7 last notice (H-1464), FRND-C6 (H-1462), FRND-C8 (H-1463), F12 (H-1466, RJ). The Accept says every row shows the proposed text; these four are the exceptions and rest on file-ownership reasons.
- Console errors: only the wishlist e2e specs assert a clean console; no separate 1440/390 console sweep of /friends and /friends/trades was run.
- L-023 (accessible names read from Chrome's AX tree) and L-024 screenshot comparison against the base were not run; the full e2e suite is the evidence.
- The emulators on ports 5001/8080/9099 at the start belonged to another session and had exited by the time I ran mine; I started and stopped only my own.

## Retry 1

2026-12-14 · H-1423 retry 1 · **FAIL (pins only)** · H-1476 passes, H-1475 half fixed. No code changed, unit/e2e not rerun.

- Pin scan (scripted, joined Depends-on lines, top-level pins plus "pinned at" prose, parentheses balanced on every edited line): SPEC-016 0.2.16, SPEC-018 0.2.7, SPEC-019 0.1.20 clean everywhere; Spec Index cells match all five. Collection Import, Deck Import, My Collection now pin 0.42.1 and 0.8.1; Trades pin in Accounts and Sync is 0.1.20. Still stale: [[Accounts and Sync]] line 112 pins [[Your Decks Ownership View]] v0.42 (H-1475 named it; open); [[Wishlist]] line 38 prose "SPEC-005 (pinned at 0.42 above" while the pin above is 0.42.1 (new, H-1477). Shared Cards and Lock-in (superseded) pins are old and ignored.
- WISH-074, ACs 7 and 29, Summary (lines 33, 288) and the 0.2.16 entry say "cards left your wishlist: you have them now."; this matches wishlist.ts:533-537, trade-screen.ts:731 and SPEC-003 IMP-073. PASS; H-1476 closed.
- CRLF: every edited .md in the diff has no LF-only line. PASS.
- Overall per first pass: unit failures covered by H-1467 at merge; W7/FRND-C6/C8/F12 by H-1464/H-1462/H-1463/H-1466. Item passes once H-1475 and H-1477 are fixed.

## Retry 2
2026-12-14 · H-1423 · PASS · L-001 pin scan (joined Depends-on lines, `pins:`, "pinned at" prose, Spec Index, open board rows), L-019, CRLF · no failures
- L-001: SPEC-005 0.42.1, SPEC-014 0.8.1, SPEC-016 0.2.16, SPEC-018 0.2.7, SPEC-019 0.1.20: the leading pin in every consumer Depends-on and `pins:` line is current; older numbers found sit only inside "before" history clauses. "pinned at" prose: Wishlist.md line 38 says 0.42.1 (H-1477 fixed); Accounts and Sync line 113 pins Your Decks Ownership View v0.42.1 (H-1475 fixed). Spec Index version cells match; its older numbers are Status-cell history. No open board row pins an older version.
- L-019: Wishlist.md Depends-on 49 "(" / 49 ")" (balanced; dev 46/46). Accounts and Sync line 113: 16 / 15, the same one-off imbalance as on dev (15 / 14), so the edit added a balanced pair; pre-existing, a NOTE not a failure.
- CRLF: Accounts and Sync, Wishlist, board, this note: no LF-only line. PASS.
- Overall: code checks unchanged from pass 1; cross-area unit failures covered by H-1467 at the merge; unapplied copy rows covered by H-1462, H-1463, H-1464, H-1466. H-1475, H-1477 and H-1423 closed (moved to [[Completed Items Handoff Board]]).

## Merge note (2026-12-14)
Merged into `loop/ui-sweep-fixes-2026-12-13` on top of H-1420, H-1421 and PR #241. H-1423's spec versions were renumbered after the ones already on that branch: SPEC-005 0.42.1 → 0.46.1, SPEC-014 0.8.1 → 0.8.2, SPEC-016 0.2.16 → 0.2.17, SPEC-018 0.2.7 → 0.3.3; SPEC-019 stays 0.1.20. The version numbers quoted above are the ones validated on the H-1423 branch. At the merge, H-1467's unit tests (deck-detail.spec.ts, add-cards.spec.ts) were moved to the merged text, and the friend wishlist details (FRND-071, PR #241) show the page's "Wants {n}".
