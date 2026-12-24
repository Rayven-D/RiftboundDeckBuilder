---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
updated: 2026-12-14
---
# Validation H-1511

2026-12-14 - H-1511 (Brief H-1511 Price Chips, commit da046bea) - **FAIL** - checks: brief vs SPEC-021 0.2 and host specs (PRICE-040/041/050 to 055, 060 to 067, 071, 080 to 082, 090, 100, 101; COLL-135/137/138, SYNC-187, SCAN-108, DECK-150, OWN-172, WISH-004/033, HOME-005, FRND-071) for quoted names and texts; RJ-label check against ADR-0016 words (W3, W6, W8 to W15, H-1520) clause by clause (L-011); contrast figures recomputed from `web/src/styles.scss` tokens (L-026 style recheck); row coverage; brief links and wikilinks; UI Index row - failures: (1) deck chip name order conflicts with PRICE-071 (spec conflict, row H-1528); (2) three small brief points (row H-1529). L-001/L-007/L-019/L-002/L-023/L-024: SKIPPED (no spec or code change).

## Results
- **Accessible names and texts:** link chip, PRICE-041 chip, PRICE-040 text, rail item names, phone header "Total: $4.40", deck chip names, switch name "Show TCGplayer prices", attribution lines and the notice all match the specs word for word. PASS.
- **Contrast:** all 30+ figures recomputed (dark and light text, muted, border-strong, focus, sidebar-active fill, FOIL 10.99, PROMO 7.58, gold on art 5.77, gold vs SP 3.10): every number matches. PASS.
- **RJ labels:** nothing is labelled RJ beyond ADR-0016's words, except the W8 cite below; §8 and every spot, size and colour are *default, proposed*. Minor FAIL (H-1529 (1)).
- **Coverage:** every element in the row is covered (price chip, link chip, plain total, deck chip and label, No Price Info, dialog spot, scan pop-up and list, Deck detail, rail, phone header, Wishlist, attribution, FOIL/PROMO colours, account switch, DECK-150, FRND-071 (g), Home notice). PASS.
- **Spec conflict (real):** PRICE-071 says the no-price part goes at the **end** of the accessible name; PRICE-062 (d) names end with "Show ...". The brief picks "amount, no-price part, action sentence" and says so in §10. Row H-1528 (spec-writer). Same row: PRICE-067 "no price on list rows" vs SCAN-108 (b) scan rows.
- **Brief nits (H-1529):** (1) §3.1 cites RJ W8 for "Deck total"; W8 says "deck today", "Deck total" is W9. (2) Wishlist spot: brief says under the printing label, WISH-033 (i) says under the name and the Wishlist has no printing label. (3) §1 "Never ... in a list column" vs §3.2 and §4 chips in rail items and scan rows.
- **Other notes (no row):** §7 does not say the switch sits above the separating rule of SYNC-152 (b) (SYNC-152 (d)); the spec wins. Rail chip border `--color-border` is not a text contrast issue (PRICE-055 covers text).

## Retry 1
2026-12-14 - H-1511 retry 1, H-1528, H-1529 (commit 84600bc0) - **FAIL (H-1511, H-1529)**, **PASS (H-1528 spec part; its Index half goes to H-1531)** - checks: first-pass failures re-checked; brief vs PRICE-062/067/071, OWN-172, AC 15, AC 97, WISH-033 (i), SYNC-152 (d), SCAN-108; old-string sweep of "end of its accessible name" over all live notes; L-001 (no version bump: SPEC-021 0.2 and SPEC-005 0.48 headers unchanged, pins unchanged), L-011, L-019 (no Depends-on edit), L-014. L-002/L-007/L-023/L-024: SKIPPED (no code).
- **First-pass (1) deck chip order:** fixed. PRICE-071, PRICE-062 (d), OWN-172 (d), AC 15, AC 97 all read "Deck total: $12.34, 1 copy with no price info. Show collected total"; no old "ends ..." wording is left in any live note; the rail order (COLL-138 (b), PRICE-064) agrees. PASS. PRICE-067 vs SCAN-108 (b): exception added with RJ W6 for scan rows. PASS.
- **First-pass (2) brief points:** (1) W8/W9 cite fixed (checked against ADR-0016 words 8 and 9). (2) Wishlist spot fixed in §2 and §9 AC 2, but §9 item 1 still says every host is "under the printing label". (3) §1 now names the rail and scan row exceptions, but §9 item 12 still says no price on "list rows". §7 now says above the separating rule (SYNC-152 (d)): PASS.
- **New defect:** brief §10 still says PRICE-071 places the no-price part at the end and asks the spec-writer to confirm; the spec now says the opposite. Row H-1530 (ui-engineer) covers §10, §9 item 1 and item 12.
- **L-011:** every new clause is *default, proposed* and in Open question 26 (PRICE-062 (d) order, PRICE-067 exception, PRICE-071) and SPEC-005 Open question 45 (c); the Summary default list names PRICE-062, 067, 071. No RJ label added beyond W6 (scan rows), W8, W9, which match the ADR words. But the [[Spec Index]] cells of SPEC-021 and SPEC-005 do not name H-1528 and its defaults (lesson: changed Index cell list); SPEC-021's changelog line names PRICE-071 and PRICE-062 (d) but not PRICE-067's exception. Row H-1531 (spec-writer).
- **L-001/L-019:** SKIPPED as a bump check (no bump); no Depends-on or pins line edited.
- **Rows:** H-1530, H-1531.

## Retry 2
2026-12-14 - H-1511 retry 2, H-1528, H-1529, H-1530, H-1531 (commit 07c99424) - **PASS** (all five) - checks: Retry 1 failures re-checked; brief vs SPEC-021 0.2 PRICE-040/041/053/062 (d)/064/067/071 and AC 13/15, accessible names word for word; RJ labels vs ADR-0016 (W6, W8, W9 cites unchanged); leftover-wording grep over live notes; Spec Index cells and changelog by grep. L-001/L-019: SKIPPED (no bump, no Depends-on edit). L-002/L-007/L-023/L-024: SKIPPED (no code).
- **H-1530 (brief):** section 10 now says the specs agree (amount, no-price part, action sentence) and "Nothing is open"; section 9 item 1 reads "under the printing label (Wishlist: under the name, WISH-033 (i))"; item 12 lists scan list rows (PRICE-067, SCAN-108 (b)) and rail items (PRICE-064) as the exceptions. PASS.
- **H-1531 (Spec Index and changelog):** SPEC-021 and SPEC-005 Index cells name H-1528, the name order, Open question 26 / 45 (c), and PRICE-067's exception; SPEC-021's 0.2 changelog clause now names PRICE-067's exception for scan list rows (PRICE-061, SCAN-108 (b)) and rail totals (PRICE-064). PASS (L-011 Index-cell lesson).
- **Final read:** link chip, PRICE-041 chip, PRICE-040 text, deck chip names (with and without the no-price part), rail item and phone header names match the spec strings character for character; leftover grep for "end of its accessible name" / "ends with the no-price" finds only rail items (no action sentence, correct) and unrelated Collection Import text. PASS.
- **Rows:** none.
