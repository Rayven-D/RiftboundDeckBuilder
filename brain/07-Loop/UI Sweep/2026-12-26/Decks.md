---
tags: [loop, ui-sweep]
area: Decks
date: 2026-12-26
commit: 04658b25 (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Decks

## Covered
Quick sweep of `/decks`, `/decks/:id` and `/decks/:id/history` at 390 x 844 (touch) first, then 1440 x 900; questions also at 1366 x 650, Test draw also at 390 x 664 and 320 x 640. Account R (real cards) for nearly all of it, A (test data) for test decks, C empty, then signed out. Light and dark theme at 390, light at 1440; reduced motion on one "I own this deck" run. About 60 elements, about 130 scenarios. Probe on the three pages at both sizes: no sideways scroll, no unnamed control, one h1, no double ids; the price chip is 24 px high but takes presses about 10 px above and below. Console: only the known NG0956, and once "Transition was skipped" while pages changed quickly.

**Left in account R** (5 decks, 1,258 copies, 15 wishlist entries, all for the first deck):
- **"Sweep Ahri 40 needs copies"**: unlocked, 25 of 59 available, 34 missing. Shown to friends.
- **"Sweep Ahri 40 needs copies (copy)"**, twice: one **locked**, 59 of 59; one unlocked, 59 of 59, Ready to build.
- **"Sweep Jinx unfinished ..."** (12 of 26) and **"Sweep Imported Ahri"** (10 of 56), unchanged.

A: a copy of "Generated Open" was made and deleted again, so some copies there may now lie in Card Inbox.

## Must-checks
- **M7, I own this deck: passed at 390 and 1440.** Compared before and after per card, in total and in the deck: 58 missing, 58 added; after lowering cards 56, 52 and 57 added, as the button said; with free copies in the collection 51 moved in and only the 7 others added. Same after a reload, and after signing out and in again (1,258 copies, 59 of 59). Two quick presses add once (130 and 250 ms). Closing right after the press by Escape, Back and swipe (390) or Escape, Back and backdrop (1440): the add goes through once, the notice with Undo shows, no error message. Undo restored collection, printings, deck and wishlist every time (10 of 10).
- **M1b, Test draw from the deck page at 390: passed.** File blocked: "Couldn't load." with OK, no dialog, focus stays. Unblocked and pressed again without a reload: it opens. Chromium only.
- **DP: failed.** At 1440 x 900 a double press on Delete in the deck menu deletes the deck with its question unseen (finding 1). Undo brings the deck and its copies back. **Nothing was lost without an Undo**, except that a second press on Add to wishlist takes the first one's Undo away.

What the second press did:

| Control | 390 (touch) | 1440 (mouse) |
|---|---|---|
| Deck menu, Delete | question closes again | **deck deleted** when pressed on the left part of the item, 3 of 3; right half: question stays. 1366 x 650: question closes again |
| Delete (question) | 250 ms: account menu opens, deleted once | not tried |
| Lock | question opens and stays | question closes again (also 1366 x 650) |
| Lock in (question) | 250 ms: account menu opens, locked once | fine |
| Unlock | unlocks, then asks to lock in | same (also 1366 x 650) |
| I own this deck, Add n copies | 130 ms fine; 250 ms opens Friends, added once | fine |
| Fill with free copies | filled once, then a card opens | not tried |
| Add missing to wishlist | added once; the notice becomes "Already on your wishlist." and its **Undo is gone** | same |
| Deck menu, Rename | dialog stays | dialog stays (also 1366 x 650) |
| Deck details, Save | 250 ms: account menu opens, saved once | fine (also 1366 x 650) |
| Deck menu, Duplicate | one copy | one copy |
| Deck menu, Hide from friends | hidden once, then Edit cards opens | hidden once |
| Version, New deck from this (list) | **two decks** | **two decks** |
| Version sheet, New deck from this | 250 ms: opens Friends, one deck | no sheet |
| Restore | question opens and stays | question closes again (also 1366 x 650) |
| Restore (question) | 250 ms: account menu opens, restored once | fine (also 1366 x 650) |
| Test draw | not tried | dialog closes again |
| Test draw, New draw and Mulligan | fine | fine |
| Test draw, Close | 250 ms: opens Collection | fine |
| Card details, X | 250 ms: switches the theme | not tried |
| Filters, Show n decks | 250 ms: opens Friends | no such button |
| Add deck | **Import deck** opens instead of the choice | not tried |
| Add deck sheet, New deck | 250 ms: a deck opens instead | not tried |
| Import deck, Continue | **deck saved without its review**, under the Legend's name (130 and 250 ms) | not tried |
| Import deck, Save deck | 250 ms: opens Friends, saved once | not tried |
| Guide, Start over and Discard in the menu | question closes again | not tried |
| Those questions' Discard changes | Start over, 250 ms: opens Friends. Discard: fine | not tried |
| Guide, another Legend that drops cards | not tried | question closes again |
| Guide review, Save | 250 ms: fine, saved once | not tried |
| Full editor, Save (130, 250 ms) and Discard's question | fine | not tried |
| Full editor, Discard | question closes again | not tried |
| Full editor, a card's last copy | only that card is removed | not tried |

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P1 | ux | Decks and editor · 390, 1440, 1366 x 650 | Every place in bold or with "opens" in the table above | Press twice, 130 to 250 ms apart | The question is read before it is answered, and the user stays where they are (brief, DP) | Worst: at 1440 x 900 the deck is deleted unseen (Undo brings it back). At 390 Import deck saves without its review, and closed sheets let the second press through to the page. Default: the shared fix for all dialogs, sheets and questions. It does not cover finding 3 | decks-dp-delete-1440.jpg |
| 2 | P2 | layout | `/decks/:id` · 390, 1440 x 900, 1366 x 650 | I own this deck, with more cards than fit | 390: swipe up twice on the bar with Cancel and Add. 1366 x 650: turn the wheel past the end of the cards | "Title and actions stay in place and the middle scrolls" (OWN-175 (a)) | The whole dialog scrolls too: the title leaves, Cancel and Add move up (390: by 371 px) and an empty area fills the rest. On desktop two scroll bars stand side by side. With 22 cards the second bar shows at 1440 x 900 as well. The dialog's frame is taller than its box (390: 1,065 in 693). Likely cause: the hidden status line comes after the cards; Test draw's code avoids just that and puts its own first. Default: move that line above the cards | decks-own-390-footerswipe.jpg, decks-own-1366-scrolledout.jpg, decks-own-1440.jpg |
| 3 | P3 | ux | `/decks/:id/history` · 390, 1440 | New deck from this | Press twice, 130 ms apart | One deck, as Duplicate does (UX judgement) | Two decks with the same name, twice at 390, once at 1440. Default: ignore a press while the first one is being saved | none |
| 4 | P3 | a11y | `/decks/:id` · 390, 1440 | Undo of I own this deck; Fill with free copies and its Undo | Press them, also with the keyboard only | Focus on something near (WCAG 2.4.3); Undo of Add to wishlist has its own code for it | Focus falls to the page body. The add itself does put it on the Missing heading. Default: the Missing heading, or the button when it is there | none |
| 5 | P3 | spec-gap | `/decks/:id` · 390 | I own this deck and the wishlist | Put deck 1's missing cards on the wishlist, then use I own this deck on a copy of it | UX judgement: deck 1 still misses 34 copies, so they stay wanted. WISH-072 counts every arrived copy, also one that a deck takes at once; it does not speak of an entry that is only for another deck | "15 cards removed from your wishlist: you have them now." Deck 1 still lacks them all. Undo restores the list, and so should a new press on Add to wishlist. Default: here only count down what the deck being filled had asked for | none |
| 6 | P3 | layout | `/decks/:id` · 390 x 664 | Test draw | Open it in the height a phone's browser leaves with its bars showing | All four energies without scrolling is only asked for at 390 x 844 (DRAW-015), and there it holds | The lower two energies are 33 px below the edge; one short scroll shows them. Default: limit the picture height in a low window | decks-draw-390x664.jpg |

## Checked and fine
- **I own this deck:** under the opened Missing disclosure; − to 0 dims the tile and shows +; numbers never pass what is missing; "N in other decks"; "51 free copies go in too."; a long name in "Not in the card data, so not added" (put in by hand in this browser); absent on a locked, a complete and a test deck, and when free copies cover everything. Focus starts on Add, returns to the button after Cancel. Over test data: "Remove test data first.", Cancel changes nothing.
- **Test draw:** at 390 x 844 all four energies visible (759 of 779 px); 0, 1 and 2 chosen; the third refused with the reason; Mulligan once; New draw; piles of 3, 4 and 5 cards; an unknown card; Back and Escape return the focus. At 320 the buttons wrap.
- **Price chip:** 443.67 = 180.48 + 263.19, same width in all three states, copies without a price said each time.
- **Card details:** keyword tag and cost icons, Keywords, price link in a new tab, Previous and Next start at the top, Next is off on the last card, focus follows the card.
- **Long name:** two lines, opens on a press; 81 characters refused with the reason.
- **List:** search, no match, filters with counts, an unknown filter value, sort. **Lock:** refused while copies are missing, Edit cards refused while locked. **History:** view, restore, new deck. Copy deck list, copy missing list, Card and List view, section bar, stats, rule check, hide and show, delete with Undo, unknown deck, empty account, signed out on all three routes.

## Inventory additions
- I own this deck · scrolling past the end, and a swipe on the button bar, with 15 cards or more.
- I own this deck · wishlist entries that belong to another deck; Undo brings them back.
- I own this deck and Fill with free copies · where the focus goes after Undo.
- History · New deck from this pressed twice.
- Test draw · 390 x 664; 1-card limit text "1 chosen. Unselect it to choose another."
- Decks · unlocked complete deck beside a locked one under Ready to build.

## Could not test
- "Excluded from decks, so not added" and "N excluded from decks": needs an excluding tag, not set up.
- "Decks changed. Try again." and a failed save in I own this deck: need a second tab or a failing store.
- Restore refused on a locked deck: the locked deck has only one version. Show locked decks on the no-match card: a complete unlocked deck was always there.
- Legend question twice at 390: the run pressed a Legend that dropped nothing.
- Copied text itself was not read back, only the notice was seen.
- Read-only decks, card data or locks not loaded, large text, tablet widths, Safari and Firefox.

## Good
- I own this deck never added a copy too many or too few, whatever was pressed or closed.
- Its notice says in one line what went where, and Undo really undoes all of it.
- Test draw is quick and says why a card can't be chosen.
- Deleting a deck says how many copies go back, and Undo returns them.
- The empty and signed-out pages are short and give one clear next step.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2137 | D1 | 1, double press, all places in the table |
| H-2138 | D2 | 2, I own this deck: the whole dialog scrolls |
| H-2139 | D3 | 3, New deck from this twice makes two decks |
| H-2140 | D4 | 4, focus after Undo and Fill |
| H-2141 | D5 | 5, wishlist entries of another deck (spec question) |
| H-2142 | D6 | 6, Test draw in a low window |
