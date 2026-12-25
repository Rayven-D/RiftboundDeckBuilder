---
tags: [validation]
item: H-1767
as_of: 2026-12-24
---
# Validation H-1767: special set labels and promo stand-ins (specs)

## Summary
**PASS** on try 6 (`a1fead67`), which closes the try 5 FAIL (AC 84 row order); specs only. Tests, build and lint were not run, because there is no code yet.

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

## Try 5: FAIL (`4868d436`, IMP-055 rule 5a and AC 84 only; by reading)
- **AC 84 row order is wrong.** Rule 9 ranks rows by the card's default printing. `Fury Rune` is `OGN-007/298` (set order 0) and `Ambessa, The Wolf` is `VEN-084/166` (set order 5), so the file has `1,Fury Rune`, `2,Fury Rune SFD R01`, then `1,"Ambessa, The Wolf T1A 001/005"`. The AC puts Ambessa first. The rest of AC 84 (rows, codes, notice number) is right.
- Rules 5a, 7, 9, the round-trip guarantee and COLL-059 agree with IMP-040, 064, 067 to 069, 083 and CARD-036, 082, 088 to 092.
- Nit, open: the known limits say an old or `gone` code "comes back by name only". If another card's stand-in now has that code (SPEC-001 AC 31), reading it with the list gives `PRINTING_NAME_MISMATCH` and counts nothing until the user picks.

### Code read with it (`b0f72170`, `a8de216e`, not part of the spec verdict)
- `export-csv.ts` `idRow` meets rule 5a's conditions, row order, 999 split and notice count. No copy is written twice or dropped.
- A copy stored under an id Riot gave to another card (CARD-087 (d), list missing) is written as a code-only row of that other card (`printingOf` falls back to it; the code-only check does not compare cards), so a re-import moves the copy.
- AC 84 tests: neither file asserts the row order or the `UNKNOWN_PRINTING` warnings.
- Nothing was run (tests, build, lint).

## Try 6: PASS (`a1fead67`, AC 84 and the known limits of rule 5a; by reading only)
- AC 84 rows are in rule 9 order, and the known limits say that another card's stand-in with an old code makes the import ask (SPEC-001 AC 31).
- Nit, open: that sentence follows the renumbered case only; a `gone` code taken by another card asks the same way.
