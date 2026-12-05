---
tags: [loop, validation]
item: H-835
date: 2026-12-04
---
# Validation H-835

2026-12-04 · H-835 · FAIL · checks run: Accept (testable IDs, RJ words vs default proposed, plan consistency for SPEC-018 / ADR-0012, V-009), V-009, V-006 (n/a, no research note changed), L-001, L-004, L-008, L-009, CRLF, merge.ts code read-through; V-005 / L-003 / L-007 SKIPPED (no code built yet; the build is H-834); V-008, V-010, V-011, V-012 SKIPPED (no code or data changed) · failures:
- spec-drift · TRADE-095 · expected one `updatedAt` rule for deck documents; actual: "a deck's `copiesUpdatedAt` (`updatedAt` stays unchanged ... COPY-101)" and, two sentences later, "Every document written gets `updatedAt` = S", while a deck document's `updatedAt` is the deck's own (SYNC-018) → H-840
- over-claim · Source labels · expected spec-writer choices marked *default, proposed*; actual: TRADE-099 labelled only *RJ-approved default* yet adds "stays `pending` at the same revision" and "the friend's lines carry no counts"; TRADE-160 labelled only "Plan" yet includes the `tradeReceipts` rules (not in the plan; TRADE-058 is *default, proposed*); the Source key defines neither "Plan" nor "design rule" → H-841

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
- AC 5's last sentence, "A counter that only swaps revision 1 back fails with `NO_CHANGE`", sits after revision 2 exists; read as Bea countering revision 1 with the plain swap. Worth rewording when H-840 / H-841 is done.
- TRADE-060's order puts the status check (5) before the idempotent-retry rules of TRADE-063 to TRADE-065; the retry rules are stated explicitly, so the builder can follow them, but TRADE-060 could say "except retries".
- The plan names the architecture ADR "ADR-0008", which is already Keyword Glossary Source; the spec and H-829 use ADR-0012. The plan text is stale (H-829's job).
- The plan's badge is "a listener on trades where `awaiting == me`"; the spec uses `parties` array-contains + `status == pending` and counts `awaiting == me` on the client (marked *default, proposed*, not in Open questions).
- The board row listed "countered" as a state; the spec makes it a history action and asks RJ (Open question 6).
- TRADE-098's caps come from SYNC-112's map sizes, which count tombstones; the server has no SYNC-119 tombstone drop, so the builder decides how `TOO_LARGE` counts.
- Row IDs H-840 and H-841 were taken from next_id 837 while H-829 and H-836 sessions also read next_id 837; check for a collision when merging the board.

## Retry 2

2026-12-04 · H-835 (retry 2, with H-840, H-841) · FAIL · checks run: Accept (testable IDs, RJ labels vs [[Brief H-830 Friends and Trades]] §0/§2.4/§7.3/§11 and the relayed decisions, SPEC-018 / ADR-0012 consistency, V-009), H-840 Accept, H-841 Accept, V-009, V-012 (`git grep RGAPI-`, none), L-001, L-004, L-008, L-009, L-010, CRLF, ID resolution (39 cited SYNC/COPY/WISH/COLL/DECK IDs), `emptySide`/`oneWay` sweep, adapter and merge read-through; V-005 / L-003 / L-007 SKIPPED (no code built yet, H-834); V-006 n/a (no research note changed); V-008, V-010, V-011 SKIPPED (no code or data changed) · failures:
- over-claim · TRADE-110a labels · expected every part beyond RJ's §11.16 words, the relayed View trades → `/friends/trades` and the §11.22 / §11.23 approvals marked *default, proposed* (the spec's own Source key); actual: (b), labelled *RJ-approved (brief §11.22)*, adds "after the TRADE-110 listener's first result (it waits for that, at most once)" (brief §2.4 "Not shown ... while the trade count is still loading", not in §11.22), and the lead text's `info` kind (no timer, stays until the user acts), the **Dismiss** icon button and "closes the notice" sit under the *RJ* label but are brief §2.4 detail → H-842

## What passed (retry 2)
- **H-840 fixed:** TRADE-095 now has one rule per document type: state documents `updatedAt` = S; deck documents `copiesUpdatedAt` = S with their own `updatedAt`, `cardsEditedAt` and `history` unchanged; every written document `syncedAt` = server time. Summary, TRADE-090, AC 7 and Impacts say the same.
- **L-010 (write rules applied together):** for deck documents, TRADE-090's `update()` of exactly `copies`, `copiesUpdatedAt` and `syncedAt` agrees with TRADE-095, TRADE-091 (change time `max(updatedAt, copiesUpdatedAt)`), TRADE-104 (deck deltas `cardKey` → copy key) and TRADE-106 (c) (`knownDecks[id]`, which exists in the sync log, merge.spec.ts). Checked against the code: `writeDeck()` (firebase-adapters.ts 418–424) writes the whole deck with `copiesUpdatedAt` as a timestamp and `syncedAt` = `serverTimestamp()`, so an `update()` of those three fields leaves the same document; `readDeck()` (405–416) reads `copiesUpdatedAt` back; merge.ts 231–235 compares `max(updatedAt, copiesUpdatedAt)` with `docT < localT` → local wins, so S being strictly greater than every existing change time (TRADE-095) makes the cloud win where nothing is pending. Deck pulls use the `syncedAt` cursor (480–481), which the trade sets. State documents: per-item `t` / entry `updatedAt` = S and document `updatedAt` = S do not conflict; `state/locks`, `state/tags` and `users/{uid}` are read only. No contradiction found.
- **H-841 fixed:** the Source key defines *Plan* and withdraws "design rule" (no "design rule" label left); TRADE-099 names "stays `pending` at the same revision" and "the friend's lines without counts" as *default, proposed*; TRADE-160 names the `tradeReceipts` rules as *default, proposed* (TRADE-058).
- **`emptySide` sweep:** `oneWay` appears only where the spec says it replaces the plan's field (Summary, TRADE-050, Data contract comment, Impacts); `GIFT_WITH_RECEIVING` only in the changelog as removed. `emptySide` is in TradeDoc, TradeHistoryEntry (kept by compaction, TRADE-056), both callable inputs, TRADE-034's errors, TRADE-150's table and `TradeErrorReason`.
- **RJ labels vs the brief:** §0 records "i agree with all defaults except" 9, 16, 20 and "yep i'm good with everything" for 22–29; the spec's approved trade items (3, 4, 5, 10, 11, 17, 22, 23, 24) match §11 word for word in meaning; RJ's §11.9 and §11.16 words are quoted exactly; the One-sided copy (TRADE-014a) matches the §7.3 table line by line (both directions, four places, "Nothing" column); "yep loks good" quoted as recorded. Open question 13 correctly flags the brief's "new arrivals only on the badge (approved default)" line as outside the approval.
- **ACs vs requirements:** AC 1 (pre-fill ×2, both boxes unticked, Receiving message, "4 of 5 can be sent · 1 in locked decks", ×4 → "1 comes from Jinx Aggro"), AC 4 (all gift / request labels for both users, box rules, server errors), AC 5 (counter ×4 within allowedReceive 4; gift counter → `emptySide: 'sending'`), AC 7 (5 → 1 in the TRADE-091 order, Jinx Aggro 0 of 2, wishlist tombstone, deck `updatedAt` unchanged), AC 8 (available 3), AC 11/12 arithmetic, AC 24 (route `?with=a&ask=OGN-012`, Receiving ×1, the Sending message first) and AC 25 (counts, counter-offer copy, no notice on `/friends/trades`) all agree with their requirements and the example data (L-009).
- **Pins (L-001, L-004):** SPEC-019 0.1.2 in frontmatter and Spec Index; SPEC-001 0.4.2, SPEC-003 0.19.4, SPEC-007 0.23.1, SPEC-010 0.26.1, SPEC-015 0.2.5, SPEC-016 0.1.10 equal the index. No board row pins a SPEC-019 version. SPEC-018 and ADR-0012 are absent on this branch (expected; not failed).
- **L-008:** the size estimate (TRADE-056) and the 3 s target (TRADE-099a) stay marked `unverified`.
- **V-009 / IDs:** TRADE-001…163 plus 014a, 099a, 110a; ACs 1–25 Given/When/Then (AC 20 Then-only); all 39 cited SYNC/COPY/WISH/COLL/DECK IDs exist (SYNC-161, DECK-120 checked); wikilinks resolve except [[Friends and Visibility]] (H-829, accepted).
- **CRLF:** Trades.md, Spec Index.md, the board and this note are CRLF in the working tree.

## Notes (retry 2, not failures)
- TRADE-014 + TRADE-015: with "`<friend>` sends nothing" ticked and Sending empty, Review trade shows "Add a card to send, or tick 'I send nothing'." while that box is `aria-disabled`; the brief §7.3 has the same. Worth a wording tweak.
- The Source key's *RJ* covers the plan list and §11.9 / §11.16; the one-sided quote ("a trade can always be completely one sided ...") is labelled *RJ* too and is recorded in "RJ decided", but the key doesn't name it.
- TRADE-100 is cited only as the start of the Summary range "TRADE-100…109"; section H starts at TRADE-101.
- H-840 and H-841 Accept checks pass; they stay `todo` on the board because this run's overall verdict is FAIL.
- H-842 was taken from next_id 839 on this branch (the base branch is at 837); check for a collision when merging the board.
