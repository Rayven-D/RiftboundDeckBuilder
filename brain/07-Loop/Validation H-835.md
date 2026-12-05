---
tags: [loop, validation]
item: H-835
date: 2026-12-04
---
# Validation H-835

2026-12-04 · H-835 · FAIL · checks run: Accept (testable IDs, RJ words vs default proposed, plan consistency for SPEC-018 / ADR-0012, V-009), V-009, V-006 (n/a, no research note changed), L-001, L-004, L-008, L-009, CRLF, merge.ts code read-through; V-005 / L-003 / L-007 SKIPPED (no code built yet; the build is H-834); V-008, V-010, V-011, V-012 SKIPPED (no code or data changed) · failures:
- spec-drift · TRADE-095 · expected one `updatedAt` rule for deck documents; actual: "a deck's `copiesUpdatedAt` (`updatedAt` stays unchanged ... COPY-101)" and, two sentences later, "Every document written gets `updatedAt` = S", while a deck document's `updatedAt` is the deck's own (SYNC-018) → H-837
- over-claim · Source labels · expected spec-writer choices marked *default, proposed*; actual: TRADE-099 labelled only *RJ-approved default* yet adds "stays `pending` at the same revision" and "the friend's lines carry no counts"; TRADE-160 labelled only "Plan" yet includes the `tradeReceipts` rules (not in the plan; TRADE-058 is *default, proposed*); the Source key defines neither "Plan" nor "design rule" → H-838

## What passed
- **Testable IDs:** TRADE-001…163 numbered in sections A to M, MUST / SHOULD levels, ACs 1–23 in Given/When/Then (AC 20 is Then-only, a rules check). Every cited COPY, WISH, SYNC, COLL and DECK ID exists (39 checked).
- **RJ decided:** the trade-related bullets and the RJ-approved defaults match [[Plan Friends and Trades]] word for word; nothing extra is listed under "RJ decided".
- **Plan consistency:** fields, callables, send rule, accept order, Card Inbox, `applyArrivals`, flush before / `syncNow()` after, account-deletion cleanup all match the plan. SPEC-018 and ADR-0012 are absent on this branch (expected, H-829); the needs on them are listed under "Impacts", and Firestore Data Shape, ADR-0012, SPEC-010 and SPEC-018 are not edited (diff: Trades.md and one Spec Index row).
- **merge.ts description (section H) matches the code:** per-item compare with `c.t < log.cards[k].t` → `addPending` (merge.ts 290–292; same for placements 600–602, wishlist 687–690, locks 446); otherwise the cloud value replaces the local one and `removePending`; decks use `max(updatedAt, copiesUpdatedAt)` (231–237); `flush()` pulls only when the last pull is older than `PULL_BEFORE_PUSH_MS` = 60 000 (sync-engine.ts 99, 448–457); the debounced push calls `flush()` (1193–1199); pushes are `updateDoc` with one `FieldPath` per item or `setDoc`, with no transaction or precondition (firebase-adapters.ts 564–590).
- **Pins (L-001, L-004):** SPEC-001 0.4.2, SPEC-003 0.19.4, SPEC-007 0.23.1, SPEC-010 0.26.1, SPEC-015 0.2.5, SPEC-016 0.1.10 all equal the Spec Index and the specs' frontmatter. SPEC-018 unpinned, as stated.
- **L-008:** the size estimate (TRADE-056) and the 3 s target (TRADE-099a) are marked `unverified` for the builder to measure.
- **L-009:** the AC example data fits the data model (folder `useForDecks`, an Any vs a specific wishlist entry, deck locks). AC 7's arithmetic (5 → 1, the taking order, Jinx Aggro 0 of 2, wishlist tombstone at 4 ≥ 2), AC 8 (3 available), AC 19 (before = after removals) and AC 22 (rounds 1 to 6 compacted of 26) check out.
- **CRLF:** Trades.md, Spec Index.md and the board are CRLF in the working tree (`git ls-files --eol`: w/crlf).
- **Wikilinks:** all resolve except [[Friends and Visibility]], which H-829 is writing (accepted per the task).

## Fixed here (trivially wrong link)
- TRADE-017 cited "the DECK-111 leave-warning pattern"; DECK-111 is "A draft". Changed to DECK-120 ("Leaving with unsaved changes", Discard / Keep editing).

## Notes (not failures)
- AC 5's last sentence, "A counter that only swaps revision 1 back fails with `NO_CHANGE`", sits after revision 2 exists; read as Bea countering revision 1 with the plain swap. Worth rewording when H-837 / H-838 is done.
- TRADE-060's order puts the status check (5) before the idempotent-retry rules of TRADE-063 to TRADE-065; the retry rules are stated explicitly, so the builder can follow them, but TRADE-060 could say "except retries".
- The plan names the architecture ADR "ADR-0008", which is already Keyword Glossary Source; the spec and H-829 use ADR-0012. The plan text is stale (H-829's job).
- The plan's badge is "a listener on trades where `awaiting == me`"; the spec uses `parties` array-contains + `status == pending` and counts `awaiting == me` on the client (marked *default, proposed*, not in Open questions).
- The board row listed "countered" as a state; the spec makes it a history action and asks RJ (Open question 6).
- TRADE-098's caps come from SYNC-112's map sizes, which count tombstones; the server has no SYNC-119 tombstone drop, so the builder decides how `TOO_LARGE` counts.
- Row IDs H-837 and H-838 were taken from next_id 837 while H-829 and H-836 sessions also read next_id 837; check for a collision when merging the board.
