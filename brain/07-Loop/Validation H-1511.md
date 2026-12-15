---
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
