---
tags: [loop, validation]
updated: 2026-12-24
status: PASS
---
# Validation H-1760 and H-1762 (specs)

**Summary:** the stand-in printing specs (H-1760) and the applied parts of the promo control specs (H-1762) pass at `f558cbf0` on `loop/H-1760-stand-in-specs`. H-1762's scan part passed as a draft against SPEC-020 0.8.0. It is **not applied yet**, so H-1762 stays open and that part is checked again once it is.

Validator: Sonnet, called directly with its own brief instead of through `/validate`, so no lessons were recorded. Specs written by the `spec-writer` (Sonnet).

## Scope
- **H-1760:** [[Card Data Model]] 0.9.0 (CARD-080 to CARD-092) and [[TCGplayer Prices]] 0.3.0 (PRICE-140 to PRICE-146).
- **H-1762:** [[My Collection]] 0.49 (COLL-139, 140, 143, 144) and [[Collection Import]] 0.40 (IMP-083, IMP-084), plus the scan draft.
- Decision: [[ADR-0017 Stand-in Printings and Scan Matching]].

## Tries
| Commit | Item | Verdict | What failed | Fix |
|---|---|---|---|---|
| `43c90825` | H-1760 | FAIL | A product renamed to another card overwrote the first card's entry, so owned copies went missing. | An id stays with its first card; the newcomer gets its own id. |
| `43c90825` | H-1760 | FAIL | The app acted on Riot replacements that only the function recorded, so copies were missing until the next run. | The app works out Riot replacements itself. |
| `43c90825` | H-1762 | FAIL | AC 105 gave totals of $1.20 and $1.90. | $3.70 and $4.40. The writer found the same mistake in AC 97. |
| `9bbdb53c` | H-1760 | PASS | | |
| `d905d0dd` | H-1762, applied parts | PASS | | |
| `d905d0dd` | H-1762, scan draft | FAIL | SCAN-165 named the wrong row after Foil is unticked on a promo foil row; SCAN-162 still said "foil rows". | Both texts corrected. |
| `a9765a87` | H-1760 | FAIL | After RJ's answers: an id that never resolves could cause a read every 5 minutes (PRICE-145); ADR-0017 had stale decisions. | One early re-read per id per 24 hours; ADR updated. |
| `a9765a87` | H-1762 | FAIL | PRICE-146 left out the case where the scan list already holds a promo row. | Exception added. |
| `a9765a87` | H-1762, scan draft | PASS | | |
| `f558cbf0` | H-1760; H-1762, applied parts | PASS | | |

## Evidence
- **Counts** reproduced by script from the TCGplayer list of 2026-12-24: 101 products, 98 stand-ins, 97 codes; 268 numbered products in the promo groups, 191 printings with a promo version, no name mismatch.
- **Identity rules:** 300,000 random sequences of 9 steps on a model of the spec text at `9bbdb53c`. No owned stand-in went missing. The model left out merged pairs, the off switch and a stale cached list.
- **Foil and promo counts:** 200,000 random runs over 1 to 5 places at `d905d0dd`. The total and the other mark's number never changed.
- **Attribution:** nothing found that is presented as RJ's beyond the quoted words.
- **Pre-check:** its 2 FAILs are both the Handoff Board row H-640's version pins, updated when this branch lands.

## Never checked
- No unit, functions, rules or browser test ran for these items: they are specs. The code is H-1763, H-1764 and H-1765.
- The set taken from a number's total (such as `/298`) was not checked on physical cards.
- Whether the Foil and Promo tabs both fit at 320 x 568 was not measured.
- Not every spec that cites the changed ones was reread in full.

## Accepted limits
- If Firestore rejects the write itself, prices and stand-ins fail together. The run is logged and tried again the next day.
- An unusable stored stand-in list stays as it is until it is repaired by hand. Prices still update.
- A new TCGplayer promo group is missed until its abbreviation is added by hand (PRICE-146).
