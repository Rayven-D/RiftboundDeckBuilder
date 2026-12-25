---
tags: [loop, validation]
updated: 2026-12-25
status: in progress
---
# Validation Board Run 2026-12-25-3

H-1761, H-1762, H-1777, H-1765, H-1782, H-1753, H-1755, H-1825, H-1775, H-1746, H-1484, H-1759, H-1745, H-1828 · `loop/board-2026-12-25-run3` at d9941b51, base 92c972e5 · **IN PROGRESS, no verdict yet**

Part 1 is reading only: no test, build, type check, lint or browser was run. "Holds" below means by reading.

## Failures found by reading
| Item | Check | Expected | Actual |
|---|---|---|---|
| H-1775 (code) | Accept; COLL-020; no tag moves to another card | A tag on another card's copies never excludes this card's | `tagTargets` (`core/decks/tag-targets.ts:40-48`) leaves out an id only when the catalog lists a second card for it; edits and the tile also look at who owns copies (`ownedTargets`, `tag-edit.ts:275`). Where the catalog doesn't know the other card yet, the tag reaches this card in decks, places, Fill and the Your tags filter, while the tile shows no tag. See below |
| H-1775 (test) | L-003, AC 113 | Both Fury Rune tiles selected: "Tags for 2 cards", the notice says 2 cards, Undo restores `p:SFD-R01` only | `tag-other-ids.spec.ts:198` selects one tile and checks neither text |
| H-1775 (spec) | L-014, SEARCH-036 (d), (e) | SPEC-014 agrees with COLL-020 v0.54 | It still says an entry matches by "its own tag target" only |
| H-1765 (test) | L-003, SCAN-173 (d), AC 215 | A test that the box stays after the last promo row goes | `scan-promo.spec.ts:52` checks only that a promo row gives the box; nothing tests `promoBox` (`scan-screen.ts:304`) |
| H-1765 (test) | L-003, SCAN-174 (d), (e) | Focus moves to the other box when only the focused one goes; the pair's focus ring; forced colours | No test. The older foil tests have one box only |
| H-1777 (test) | L-037, AC 217 | At 390, 360 and 320 only the stand-in's list row is taller | Checked at 320 only (`camera-scan-stand-ins-h1777.e2e.ts:128`) |
| H-1777 (test) | L-003, AC 206 | A failing read now, with a list read before: stand-ins work as with the list; with none, no error shows | No scanner test |
| H-1753 (spec) | L-036, SCAN-155 (b), SCAN-031 | The new order rule is in the spec | SCAN-155 (b) says a direction that gave something "gets its name and both filters next"; `scan-jobs.ts:85-88` starts with the code after 2 name reads. In no spec |
| H-1782 (spec) | L-036, SCAN-004 | The sheets close with the scanner | Only in API Contracts |
| H-1777 (spec) | L-036, SCAN-178 (b) (2) | No question while the card just added lies unmoved, or after a choice or a Skip | `sharedCode` (`scan-decider.ts:984`) also never asks when one of the two cards is the last card. Jarvan IV laid on Aphelios with no name read: no question at any time |

### H-1775: how a tag can reach another card
CARD-087 expects an app with an older card snapshot to read a taken id as the stand-in still.
1. Device A has the new snapshot: Riot gave `SFD-R01` to another card. Fury Rune's stand-in is stored there as `SFD-R01!fury rune`; the other card's copy as `SFD-R01`, with an exclude tag on `p:SFD-R01`.
2. Both sync to device B, whose snapshot is older. There `SFD-R01!fury rune` reads as `SFD-R01`, and no second card is known for that id.
3. On B the Fury Rune copy is excluded from decks, though its tile shows no tag. Fill takes it out of a deck there, and that is saved and synced.

Before this change B read only the copy's own id. `tag-other-ids.spec.ts` ("Fury Rune owned under SFD-R01 only, another card under SFD-R09") checks the tile, counts and edits of this state, not decks. Also on B: if the other card owns no copies, taking a tag off Fury Rune's tile removes that card's resting tag.

Everything else about lost tags holds: reading never writes, sync merge works per stored target and is unchanged, deleting and renaming are unchanged, Undo uses the targets written, and an edit leaves a target another card owns copies under.

## Items, by reading
- **H-1761, H-1762:** ACs exist for every case the rows name. Spec and code agree except the rows above. RJ's words match ADR-0017; the rest is *default, proposed* and in Open question 52.
- **H-1777:** matching, Riot first, code shapes, kept rows, the list off and the label hold.
- **H-1765:** the four kinds, 99, moves, kept list, review and commit hold.
- **H-1782:** the sheets, the review, the extra copy dialog and "Discard your list?" close with the scanner; the kept list holds the run and an Undo made over the dialog.
- **H-1753, H-1755, H-1825, H-1828:** the fixes hold and the tests assert the Accept.
- **H-1746:** both briefs and the build say one line.
- **H-1484:** (2) 11 of the 16 pictures match 916256be and 5 are gone. (3), (4) the old prose is gone. (1) the clause is no longer in the Spec Index at all (nor on the base), so "appears once" can't be met as written. (5) is the Setup session's.
- **H-1759:** both notices, singular and plural, SPEC-003 0.44 and SPEC-016 0.3.4 agree; no old string left in live text except as history. Open question 29 is closed.
- **H-1745:** the workflow does what the row says. Still to show: the check on this run's PR.

## Checks
- **Pre-check:** PASS. The three WARN lines are no failures: a text pattern against an example, and the "Current" mark moving to 0.11.1.
- **L-007:** SPEC-020 has no MUST ID without a test title. Older ones untouched here: My Collection 28, Physical Copies 18, Wishlist 13, Collection Import 23.
- **L-011:** no over-claim found. H-1570's "accepted as built" matches its archived row.
- **Privacy, V-010 to V-012:** no address, PC path or photo in the added lines; no package change.
- **Not opened:** the saved output of the builder's runs (counts as relayed).

## Waiting for part 2
Lint, build, unit, browser, emulator and camera runs; the "fails without the fix" proofs; the pictures for RJ.
