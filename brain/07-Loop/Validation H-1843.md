---
tags: [validation, loop]
board: H-1843
as_of: 2026-12-25
---
# Validation H-1843 (card counts as a slanted green tag)

2026-12-25 · H-1843 · **PASS, with conditions** (Retry 2 counts, at 0c53732e; try 1 at be88d9a4 was FAIL) ·
`loop/H-1843-count-tag`, base `dev` a2833008.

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

## Retry 2
At 0c53732e. Read, grep and git only; nothing run. **PASS, with conditions:** the PR waits for the runs below.

**Try 1's failure is fixed (computed from the CSS).** The strip's tag is now px (24 px high, 26 px at 40rem and below,
14 px lettering) and the two lifts take back the `1.5rem` in the chip's own offset.

| Chip's bottom above the picture | 100 % before | 100 % now | 200 % now |
|---|---|---|---|
| portrait, 1440 / phone | 2 / 4 px | 2 / 4 px | 2 / 6 px |
| landscape, 1440 / phone | 21 / 23 px | 21 / 23 px | 21 / 25 px |

- The tag ends about 29 to 31 px down the strip; the chip starts at about 36 px or lower in every case, so they cannot
  intersect. Chip width (FOIL, PROMO, SIG) does not matter. The strip draws one chip.
- Normal text: every value is the same as before (`1.5rem` = 24 px, `1.625rem` = 26 px, 14 px).
- The changed tag style is used by the strip only, so the other hosts' results from try 1 still apply.

| Check | Result |
|---|---|
| Main browser set on be88d9a4 (run 51866074677, logs opened) | 364 passed, 1 skipped |
| Camera suites of the same run | passed; the low-confidence file had 1 failure, the known H-1779 |
| New 200 % strip check on 23305f18, four sizes (run 51866740437) | reported green; no log saved, not checked here |
| Changed strip test | as strict: the guide box is checked up to the 200 % part, must return within 1 px, and is checked again after it |
| Spec, Accept, code | agree on 24 / 26 px at every text size; open question 39 (d) marks it *default, proposed* |

**Not passed yet (conditions for the PR):**
- on 0c53732e: types, lint, the strip test file 3 times, the counter-proof;
- on 23305f18 (same app code): build, unit tests (the changed `count-badge.spec.ts` among them), count-badge-h1200,
  the camera set.

**Notes**
- New against `dev`: at 200 % text the strip's number stays 14 px (before, 28 px in a box that did not grow). It is
  *default, proposed*, named in H-1843's Accept, and H-1844 tracks letting it grow. RJ should hear of it.
- The 200 % check measures the AA chip on a portrait card; landscape and FOIL / PROMO are computed only.
- [[Collection Components]] section 3 still says the height grows with large text, without the strip exception.
- [[Camera Card Scan]] SCAN-123 (b) does not itself mark "at every text size" as *default, proposed*.
- The other notes of try 1 stand.

**After the check (author):** the notes on [[Collection Components]] and SCAN-123 (b) are done.

**Ledger lines, proposed:**

| 2026-12-25 | H-1843 | builder | sonnet, by opus | FAIL | try 1 | code-bug | L-037 |
| 2026-12-25 | H-1843 | builder | sonnet, by opus | PASS | try 2 | — | L-037, L-001, L-011 |

**Lesson, proposed:** when a size moves from px to rem, follow every offset computed from it, also negative lifts on
hosts with fixed px, at 200 % text.

**Conditions met (2026-12-25, GitHub, reported by the test session):** on 0c53732e types, lint, build and the strip file
91 of 91 in 3 tries, and the counter-proof fails in all four sizes at the new check; on 23305f18 units 4975 of 4975,
count-badge-h1200 7 of 7 and the camera set 420 passed, 7 skipped, 1 failed (the known H-1779).
