---
tags: [validation, loop]
board: H-1843
as_of: 2026-12-25
---
# Validation H-1843 (card counts as a slanted green tag)

2026-12-25 · H-1843 · **FAIL** · `loop/H-1843-count-tag` at be88d9a4, base `dev` a2833008.

**Accept:** every `×N` on a card picture is the tag, both themes, inside the art, clear of the lock band, ownership
labels, price chip and variant ribbon, also at `×999`, at 200 % text and in forced colors; screen reader text unchanged.

## Failure
**Scan strip at 200 % text: the tag covers the variant chip** (Accept; [[Camera Card Scan]] SCAN-123 (d) MUST).
- **Input:** the scan screen, root font size 200 %, a locked card with a variant chip (the AA Jinx of AC 80), at 1440 and at phone width.
- **Expected:** the tag and the chip do not intersect.
- **Actual (computed from the CSS, not run):** the tag is `1.5rem` / `1.625rem` high (48 / 52 px) from the top of the
  80 px strip, so about y 5 to 53 / 57. The strip's chip sits at `--count-badge-lift: -26px` + 4 px + `1.5rem` /
  `1.625rem` above the bottom of the 67 px picture, so its bottom edge moves from 2 / 4 px to 26 / 30 px and it spans
  about y 30 to 48 (1440) and 26 to 44 (phone). Both are at the left of the strip, so they overlap.
- **Before the change:** the badge was 24 / 26 px high and the chip's offset was in px, so they stayed apart.
- **Missing evidence:** the new 200 % test measures only the styleguide tiles; the strip test measures only at 100 %.
  The pictures have no strip sheet at 200 %.

Owner `builder`; a board row is proposed to the caller.

## Checks
| Check | Result |
|---|---|
| Types, lint, build | PASS, reused from the builder (be88d9a4, on a test copy that differs only in `.github/`) |
| Unit tests 4975/4975 and speed tests 2/2 | PASS, reused (be88d9a4); the `NG0912` and `NG0955` lines are in files this change does not touch |
| count-badge 7/7, wishlist 13/13, stand-in-label 17/17 (3 tries each) | PASS, reused (be88d9a4) |
| collection-promo 7/7, mark-tiles 2/2, collection-price 21/21, camera-scan-strip 91/91 | PASS, reused (be88d9a4) |
| Counter-proof with `dev`'s app files | red as expected (count-badge 7 failed, wishlist 2 failed), reused (be88d9a4) |
| friends and trades two-user, camera-scan-extra, camera-scan-prices, add-cards, add-menu, wishlist-overlay, add-dialog, home-h787, hero spacing, redesign-h789 | PASS at 723841c6; app files changed since (px gaps, `max-width`), with no effect expected at 100 % text |
| Full main browser set | NOT RUN on this branch; the orchestrator runs it after another branch is merged |
| Every `×N` on a card picture | all use `app-count-badge`; counts in rows and text stay text |
| Accessible names | PASS: tag is `aria-hidden`, Wishlist tile name still ends "want n" |
| Changed older tests | as strict as before or stricter |
| Before / after pictures | looked at (mockup, Wishlist, Collection, Deck, Add cards, Home, strip, 200 % Wishlist) |
| Forced colors, contrast 4.69:1, `×999` on a 96 px card at 200 % | PASS (count-badge tests) |
| Price chip, "In deck" pill, ownership label at 200 % | not measured; all 20 px high in the CSS, so a 4 px gap stays |
| RJ attribution | his words are quoted; sizes, "from 2 copies" and text counts are *default, proposed* (COLL open question 39) |

## Notes (not failures)
- At 200 % text the tag on the strip is also wider than the 48 px picture (the old badge was too, estimated).
- "The tag grows with large text" (COLL-125 (c)) is not RJ's word and is not named in open question 39.
- [[Friends and Visibility]] FRND-055 does not say the count is the tag on a friend's Wishlist tile; "Wants {n}" is
  only in the card details.
- COLL-125 (g) still speaks of a "Want n" badge in the Add dialog (older than this change).
- [[Your Decks Ownership View]] AC 68 says the Wishlist "reads" "Want 2"; only SPEC-016 explains that wording.
