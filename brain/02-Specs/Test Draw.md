---
tags: [spec]
id: SPEC-023
version: 0.1.3
status: draft
depends_on: [SPEC-001, SPEC-005, SPEC-006]
pins: "SPEC-001 0.12.2, SPEC-005 0.59.1, SPEC-006 0.46"
research: ["[[Rules Overview]]", "[[Deck Construction Rules]]"]
decisions: []
ui: ["[[Dialog Conventions]]", "[[Design Direction]]"]
board: H-1800, H-1801, H-1802
as_of: 2026-12-24
---
# SPEC-023: Test Draw

## Summary
> Read this first. Full detail below only if needed.

- **What it is:** a **Test draw** button on Deck detail and in the deck editor. It opens a dialog with 4 random Main Deck cards and the energy of each, one mulligan of up to 2 cards, and New draw as often as you like.
- **Why:** to see whether a deck's energy balance is good.
- **Not saved:** nothing is stored, synced or written to the deck.
- **Not included:** statistics, simulations, turns, the draw for the turn, history.
- **Code:** `web/src/app/core/decks/test-draw.ts` (hand and mulligan) and `web/src/app/shared/test-draw/` (dialog, loaded on the first press).

## RJ's words
- RJ, 2026-12-24, verbatim: "for decks - i want a simple function - a sample card draw with mulligan. it'll pull 4 random cards from the main deck and the user can mulligan based on the rules. besides a mulligan, the user can do a whole new draw as well just to keep testing out if the deck's energy balance is good. It's quite simple, just have a "Test draw" dialog to randomly pull 4 cards, and allow mulligan or redraw"

Everything else here is *default, proposed*, or comes from the rules note named in the row.

## Requirements
### A. The hand and the mulligan
| ID | Level | Requirement | Source |
|---|---|---|---|
| DRAW-001 | MUST | A draw shuffles the whole pile and takes the first 4 cards. Every card is equally likely. | RJ; [[Rules Overview]] fact 6 |
| DRAW-002 | MUST | The pile is every copy in the deck's Main Deck zone, each copy its own card. The stored Chosen Champion copy is left out: it starts in the Champion Zone. Other copies of the same card in the Main Deck stay in. Legend, Sideboard, runes and battlefields are never in the pile. | [[Rules Overview]] fact 6; [[Deck Construction Rules]] fact 4 |
| DRAW-003 | MUST | One mulligan per hand: set aside 1 or 2 cards and draw that many. The replacements come from the rest of the shuffled pile, never from the cards just set aside, because those are recycled after the draw. | RJ; [[Rules Overview]] fact 6 |
| DRAW-004 | MUST | A replacement takes the place of the card it replaces; the other cards don't move. New draw starts over with all cards, no card chosen and a new mulligan. | *default, proposed* |
| DRAW-005 | MUST | Nothing is stored or synced, and the deck or draft is not changed. | *default, proposed* |
| DRAW-006 | MUST | **Small decks.** Fewer than 4 cards in the pile: no hand, one line, and Close only. With 4 cards none can be set aside, with 5 only 1, because the deck can't replace more. | *default, proposed* |

### B. The buttons and the dialog
| ID | Level | Requirement | Source |
|---|---|---|---|
| DRAW-010 | MUST | **Deck detail:** a text button **Test draw** on the header's meta line, after Rule check. It shows for every format (a 2v2 deck too) and for locked and read-only decks. This adds one button to the [[Your Decks Ownership View]] OWN-156 (b) line; focus order: Rule check, Test draw, Edit cards. | RJ (the button); its place *default, proposed* |
| DRAW-011 | MUST | **Deck editor:** the same button right under Deck stats ([[Deck Import]] DECK-145), at every width where Deck stats shows. It draws from the draft as it is, unsaved changes included. | *default, proposed* |
| DRAW-012 | MUST | Each card shows its official image (default printing) and **Energy N** under it. A card that isn't in the card data shows its stored name and `Energy unknown`. | *default, proposed*; SPEC-001 CARD-055 |
| DRAW-013 | MUST | **Text.** Title `Test draw`. Line above the cards: `Choose up to 2 cards to mulligan.`, `Choose 1 card to mulligan.`, `No cards left in the deck to mulligan.`, `2 chosen. Unselect one to choose another.` (with a limit of 1: `1 chosen. Unselect it to choose another.`) or `Mulligan used. One per hand.` Too few cards: `Add at least 4 Main Deck cards to test a draw. The Chosen Champion doesn't count.` Actions in this order: `Close`, `New draw`, `Mulligan` (the filled one). | *default, proposed*; [[Dialog Conventions]] |
| DRAW-014 | MUST | **Choosing.** A card is a toggle button named `<name>, Energy N`. A chosen card has an accent ring and a check mark, never color alone. With 2 chosen, the others can't be chosen until one is let go; after the mulligan none can. The line above the cards says why, and it describes each card that can't be chosen. Mulligan is off until a card is chosen and after it is used, and keeps focus. A polite status names the new hand after New draw and the drawn cards after Mulligan. | *default, proposed* |
| DRAW-015 | MUST | **Layout.** Four cards in a row; two by two on phones (40rem and below), where all four energies show without scrolling at 390 x 844. **v0.1.3 (H-2142, *default, proposed*):** on phones the pictures get smaller in a low window, so all four energies also show without scrolling at 390 x 664; at 390 x 844 nothing changes. The shared dialog frame at the `large` size: a centered dialog on desktop, a sheet on phones. Close, Escape, Back and the backdrop close it; focus returns to the button. No motion of its own. | *default, proposed*; [[Your Decks Ownership View]] OWN-153, OWN-154 |
| DRAW-016 | MUST | The dialog's code loads on the first press, not with the page. If the page was left or any dialog is open once it has loaded (a second press included), nothing more opens. If the code can't load (offline, or a page left open across a release), the error notice "Couldn't load." with **OK** shows, and nothing opens; there is no notice when the page was left meanwhile. Each press asks for the code again; whether that succeeds without a reload depends on the browser, not checked (release 0.0.10 review). | *default, proposed*; the failed load: *default, proposed* (release 0.0.10 review) |

## Acceptance criteria
1. (DRAW-001, DRAW-002) A deck with 12 Main Deck copies and a Chosen Champion gives a pile of 12. A hand is 4 different copies, and the hand plus the rest is the whole pile.
2. (DRAW-003, DRAW-004) From a 6-card pile, setting aside the 2nd and 4th cards gives the 2 undrawn cards in those places, over 200 shuffles. 0 or 3 cards, a card not in the hand, or a second mulligan changes nothing.
3. (DRAW-006) 3 cards: the one line and Close. 4, 5 and 6 cards: 0, 1 and 2 can be chosen.
4. (DRAW-012, DRAW-013) The dialog opens with 4 cards, each with its energy, and Close, New draw, Mulligan.
5. (DRAW-014) With 2 cards chosen, the line says to unselect one, and a press on a third does nothing. A press on a chosen card lets it go.
6. (DRAW-003, DRAW-014) After Mulligan no card can be chosen and Mulligan is off; New draw allows both again.
7. (DRAW-005, DRAW-010, DRAW-011) Test draw on Deck detail and in the editor opens the dialog, the editor's from the unsaved draft; the stored deck is unchanged.
8. (DRAW-010 to DRAW-016) In a real browser at 1440 and 390 wide: draw, choose 2, no third, one mulligan, New draw, by pointer and by keyboard; no sideways scroll; all four energies visible without scrolling; focus back on the button after closing. **v0.1.3 (H-2142, *default, proposed*):** also at 390 x 664, with smaller pictures. Test: `DRAW-015 / H-2142 (390x<height>): all four energies show without scrolling; the pictures are <smaller or as wide as the sheet allows>`.
9. (DRAW-016; *default, proposed*, release 0.0.10 review) **Given** the dialog's code can't load **When** Test draw is pressed **Then** "Couldn't load." with **OK** shows and no dialog opens; **When** it is pressed again **Then** the code is asked for again, and the dialog opens if it loads (whether it can without a reload depends on the browser, not checked). **Given** the page was left while it loaded **Then** there is no notice.

## Out of scope
Energy statistics over many hands, playing turns, the first turn's draw, going first or second, saving hands, friends' decks, tournament decks that aren't in Decks.

## Open questions
1. Riot was testing start-of-game changes (2026-10-15). They don't touch the hand of 4 or the mulligan, and no result was published as of 2026-12-24 ([[Rules Overview]] fact 8). Recheck with the next rules update.

2. **For RJ, *default, proposed*.** RJ's words give the 4 random Main Deck cards, the mulligan by the rules, the whole new draw and the "Test draw" dialog. **Not RJ's words:** (a) replacements take the old cards' places (DRAW-004); (b) nothing is saved (DRAW-005); (c) the small-deck rules (DRAW-006); (d) the button after Rule check, on every format and on locked and read-only decks (DRAW-010); (e) the button in the editor, drawing from the unsaved draft (DRAW-011); (f) the energy under each card and `Energy unknown` (DRAW-012); (g) all other texts and the action order (DRAW-013); (h) how choosing looks, works and is announced (DRAW-014); (i) the layout and dialog size (DRAW-015); (j) loading on the first press (DRAW-016); (k) what shows when that load fails (DRAW-016, AC 9; release 0.0.10 review).

## Changelog
- 0.1.3 (H-2142, 2026-12-26; behaviour change; *default, proposed*, no RJ words; describes the build): DRAW-015, smaller pictures in a low phone window; AC 8 amended.
- 0.1.2 (2026-12-26, release 0.0.10 review; text only, describes the build; *default, proposed*): DRAW-016, the notice when the dialog's code can't load; new AC 9.
- 0.1.1 (2026-12-24, H-1802, text only): Open question 2 names the defaults; DRAW-016 says any open dialog stops it, as built.
- 0.1.0 (2026-12-24, H-1800): first version.
