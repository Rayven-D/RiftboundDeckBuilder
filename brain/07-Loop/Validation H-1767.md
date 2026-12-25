---
tags: [validation]
item: H-1767
as_of: 2026-12-24
---
# Validation H-1767: special set labels and promo stand-ins (specs)

## Summary
**PASS** on try 2 (`36405c9c`), and on try 3 for the last wording changes (`82e50fb4`); specs only. Tests, build and lint were not run, because there is no code yet.

## Try 1: FAIL (`c42ea6a5` against `18c59edc`)
- **F1** IMP-055 rules 4 and 7: `T1A` and `T1S` copies lost their printing on export and re-import.
- **F2** COLL-140 rule (2): the Foil copies row showed on 13 foil-only promo stand-ins when no price is loaded.
- **F3** version pins of Camera Card Scan. **F4** no board rows.
- Checked by script against the real TCGplayer list and `data/cards.json`: every product id, number and name; 117 stand-ins, 116 codes; 191 promo printings; exactly 13 stand-ins relabelled from AA to PROMO; contrast 11.83 (dark) and 14.85 (light).

## Try 2: PASS (`36405c9c` against `c42ea6a5`)
- F1 and F2 closed. SPEC-014 0.8.3 (SEARCH-015, 027, 030) agrees with CARD-084 and CARD-093.
- Checked by script: all 35 `b` products have a Foil price and no Normal one; the six `UNL` `c` runes have a Normal price and no Foil one; the 13 flagged stand-ins are Foil only.

## Before merge
1. The Camera Card Scan pins, at the SPEC-020 handover.
2. The board rows for H-1767, H-1768 and the builder item.
Precheck: 7 fails, all from these pins and board row H-640.

## Try 3: PASS (`36405c9c..82e50fb4`, the wording changes only)
- A copy marked foil, promo or both shows it in the dialog heading ("Foil", "Promo", "Promo foil"); a promo mark also shows the Promo copies row. This meets RJ's answer that the mark shows when you open the card.
- Nit, open: AC 107 has no copy marked both foil and promo. The builder of H-1769 adds that case.
- For the builder: `hasNonFoilVersion` in `foil-option.ts` reads only the price document and still offers the Foil row on `showcase` and `promo` stand-ins. ACs 107 and 108 need it changed.

## Try 4: PASS (`831d9a1a..8a2f3b6e`, clarifications from the H-1769 build)
- `was` also records our own number corrections; a correction applies only while TCGplayer lists the exact wrong number; `leftOut.serial`; a serial-numbered promo product on a Riot code still counts; a gone entry keeps its promo flag; wrongly typed optional fields. All agree with CARD-081 to CARD-094 and PRICE-013, 014 and 146, and are marked *default, proposed*.
