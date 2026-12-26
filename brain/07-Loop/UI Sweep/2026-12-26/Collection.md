---
tags: [loop, ui-sweep]
area: Collection, part 2 (the page itself)
date: 2026-12-26
commit: 04658b25 (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Collection, the page

## Covered
Quick sweep of `/collection` at 390 x 844 (touch) first, then 1440 x 900: tiles, price sort, filters, places and folders, card sheet and dialog, tags, select mode, export. Account R (real cards) for all of it, account A (1,667 cards) for the long list. Dark theme; light theme at 390 for the page, no match and card text. 200 % text (root font size) at 390. Card dialog and folder and tag questions also at 1366 x 650, 1366 x 700, 1280 x 720 and 1536 x 730, because their buttons move with the window height. About 60 elements, about 150 scenarios. Horizontal overflow, h1 and double ids were checked at 1440, sideways scrolling also at 390 with 200 % text; the full page probe was not run. Console: no errors, only the known development warning NG0956.

Data changed on R: Assembly Rig +3 (one filled into "Sweep Jinx unfinished ..."), some Fury cards deleted, 1,144 to 1,141 copies. The two test folders and all test tags are deleted again. "Sweep Ahri 40 needs copies" was not touched.

## Must-checks
- **M3, typed Foil / Promo number: passed at 390 and 1440.** Typed 2 in "Foil copies" (Assembly Rig, 3 copies, 2 in the Jinx deck) and left by Close, Back, backdrop, swipe down (390) and the deck link: 2 was there on opening again and after a reload, each time. Escape: back to 0. "Promo copies" (OGN-055/298): same by Close, Back, backdrop, swipe and Escape at 390, by Close and Escape at 1440. After the deck link, Back opens the card again with 2 in the box.
- **M4, "Show N cards": passed at 390.** In a folder of 5 cards: "Show 5 cards", with Spell "Show 1 card", and 1 card shown. Card Inbox: 709, with Gear 81, shown 81. In decks: 33, with Gear 5, shown 5. Master collection: 181 to 265, shown 265.
- **DP, fast double press: failed.** A deletion is confirmed before the question is seen at 1440 and at laptop heights (findings 1 and 2). At 390 no deletion was confirmed that way.

| Control | 390 (touch) | 1440 (mouse) |
|---|---|---|
| Card dialog, Delete from collection… | fine: question opens and stays (130 ms) | 900 high in Master collection: question opens and closes again. **1366 x 650 and 700, 1280 x 720, 1536 x 730: copy deleted** (finding 1). In a folder at 1440 x 900 the buttons overlap too (measured, not pressed) |
| Your tags, Delete | fine: question stays | **Tag deleted** when its row is level with the question's button (finding 2) |
| Select bar, Delete from collection… | long list: question stays (130, 250, 400 ms); short list: question closes again | question closes again |
| That question's Delete | 130 ms fine; 250 ms opens Friends (deleted once) | fine |
| That question's Cancel | 250 ms opens Wishlist | not tried |
| Select bar, Move to… | dialog opens; second press lands on the folder choice, nothing moved | dialog opens and closes again |
| Move N copies | 130 ms fine; 250 ms opens Friends (moved once) | not tried |
| Create folder | fine (130 ms) | fine |
| Folder menu, Rename | dialog opens and closes again | same |
| Edit folder, Save | 250 ms: second press lands on the account tab | not tried |
| Folder menu, Hide from friends | done once, then a card opens | not tried |
| Folder menu, Delete folder | question closes again | same |
| Delete folder (question) | 250 ms opens Friends (deleted once, Undo offered) | fine |
| Delete tag (question) | fine (130 ms) | not tried |
| Bulk tags, Add to 2 cards | 250 ms opens Friends (added once) | not tried |
| Card dialog, Remove from folder | 1 copy: removed once. 2 copies: the "how many" row opens and closes | not tried |
| Card dialog, Remove (1 of 2) | removes 1, not 2 | not tried |
| Card dialog, Delete (question) | removes 1, not 2 (130 and 250 ms) | not tried |
| Card dialog, Close (X) | 130 ms fine; 250 ms switches the theme, or takes Undo when a notice is showing | fine |
| Filters, Show N cards | 130 ms fine; 250 ms opens Friends | no such button |
| Clear all | filters cleared, then a card opens | fine |
| Undo in a notice | undone once | not tried |

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P1 | ux | `/collection` · 1366 x 650, 1366 x 700, 1280 x 720, 1536 x 730 | Card dialog, "Delete from collection…" | Open Wielder of Water (it has a Promo row), press the right half of "Delete from collection…" twice, 130 or 250 ms apart | The question is read before it is answered (brief, DP) | The question's Delete appears under the pointer and takes the second press: one copy is gone. 8 of 8 tries. Undo in the notice brings it back. Cards without the Promo row overlap at 1366 x 650 too (measured). Not at 1440 x 900 in Master collection. Default: a question takes no presses for its first 400 ms or so, in the shared dialog shell | coll-dp-dlgdelete-1366x650-130.jpg |
| 2 | P1 | ux | `/collection` · 1440 x 900 | Your tags, "Delete" of a tag | Have 4 or 5 tags, press the upper part of the second row's Delete twice, 130 to 300 ms apart | As 1 | The tag is deleted without its question being seen, 3 of 3 tries on that spot. It comes off every card that has it, and the notice only has OK, no Undo. The lower part of the button does not overlap. Default: as 1, one fix for both | coll-dp-tagdelete-1440.jpg, coll-tags-1440.jpg |
| 3 | P2 | ux | `/collection` · 390 | Every sheet's bottom button, and the X | Press twice about 250 ms apart: Filters "Show N cards", Delete, Cancel, Move, Save, Delete folder, Add to 2 cards; or the X | The user stays on Collection (UX judgement) | The sheet is gone and the second press lands on the page: Friends or Wishlist opens. On the X it switches the theme, or presses the Undo of a notice, so a deletion just made comes back. Same family as H-2123 and H-2124, for all sheets here. Default: the fix of H-2123 in the shared sheet, not per screen | coll-dp-confirm250-390.jpg, coll-dp-x-390.jpg |
| 4 | P2 | broken | `/collection` · 390 (history is the same at 1440) | Browser Back with a card open | Open a card, reload the page, open a card, press Back | Back closes the card (COLL-093, COLL-139 (d)) | Nothing happens on the first Back; the second one closes it. 4 of 4 tries. A phone that reloads the tab by itself gets there too. After the reload the history entry still carries the old dialog's mark "d1", and the new dialog gets the same mark. Default: drop a leftover dialog mark from the history entry when the page loads | coll-back-reopens.jpg |
| 5 | P2 | ux | `/collection?in=decks&q=Wielder` · 390, 1440 | "Clear all" in "No cards in In decks match these filters." | In a folder or In decks, type a name that is not there, with no filter on, press Clear all | A button that helps; SEARCH-052 (c) says Clear all is never shown with no filter on, but leaves folders open (Open question 17) | The button does nothing: the text stays, the list stays empty. The sentence says "filters" though there is only a search. Default: as in Master collection, "No cards match “Wielder”." with Clear search, plus Search Master collection | coll-clearall-noop-1440.jpg |
| 6 | P3 | ux | `/collection` · 1440, and 390 with a short list | Select bar Delete and Move to… (1440), folder menu Rename and Delete folder | Double-click | The dialog stays open (UX judgement) | The second press counts as a press beside the dialog and closes it, so it only flashes and it looks as if nothing works. Default: solved by the fix of 1, if it also covers the backdrop | coll-dp-seldel-1440.jpg |
| 7 | P3 | ux | `/collection` · 390 | "Clear all" beside the chips; "Hide from friends" in the folder menu | Press twice, 130 ms apart | Only the filters are cleared, or the folder hidden | The chip row or menu is gone, a card tile is under the finger and opens. Default: tiles take no press for a moment after the bar above them changes; low priority | coll-dp-clearall-390.jpg |
| 8 | P3 | layout | `/collection` Filters sheet · 390 | Price slider | Scroll to the end of the sheet, drag a handle | Nothing moves but the handle (COLL-142: dragging never scrolls the sheet) | The line "Cards with no price info show until you set a range." goes away during the drag and everything above it drops 22 px, the slider too, away from the finger. Default: keep the line's space | coll-slider-390.jpg, coll-slider-dragged-390.jpg |
| 9 | P3 | layout | `/collection?in=<folder>` card sheet · 390 | "Remove from folder" with 2 or more copies | Press it | The next step is visible | The row "Remove how many?" opens at the very bottom, cut in half by the Previous / Next bar, and its Remove button is out of view. Default: scroll the row into view when it opens | coll-removefolder-stepper-390.jpg |
| 10 | P3 | ux | `/collection` · 390 to 844 x 390, account A | Long list, phone turned | Scroll deep, turn the phone | The same cards stay in view (UX judgement) | The pixel position stays, the cards change: from Gilded Charge 1087 to Frost Market 896, and from 639 to 489. Turning back restores it. Default: keep the first visible tile when the number of columns changes | coll-long-landscape-844.jpg |
| 11 | P3 | layout | `/collection` · 390, 200 % text | Price chips on tiles, Total chip, price link, slider scale, tab bar | Root font size 200 %, sort by price | Text fits its chip | The amounts are taller than their chips and are cut on the tiles; "$1,000+" is cut at the edge; Wishlist is half hidden and Friends out of view in the tab bar until it is swiped sideways, with no hint. Default: chip height in rem, fewer scale labels at large text, smaller tab labels | coll-text200-page-390.jpg, coll-text200-price-390.jpg, coll-text200-tabbar-390.jpg |

## Checked and fine
- **Price sort at 390, 3 across:** chip bottom left, clear of FOIL, count badge and the Stand-in chip. A tap on the chip, or 14 px above it, opens TCGplayer only; the rest of the tile opens the card. Tab goes tile, chip, then out of the list. Cards with no price come last.
- **Price filter:** both handles move by touch, the sheet itself does not move, handles never cross, a tap on the track moves the nearest one, a swipe on the track scrolls. Chip "Price: $1.00 to $50.00 or no price info" survives a reload and a change to a folder, and its x removes it. `priceMin=3` is dropped with "Some link filters were ignored." At 1440 the arrow keys and Home work, Escape returns focus to the Price button.
- **Foil and promo steppers:** the tile switches in place (unmarked, Foil, Promo foil, Promo, unmarked), price follows, focus stays on the button, 9 of 6 becomes 6.
- **Stand-in:** chip, "Stand-in picture. This printing may look different.", its own code and "No Price Info".
- **Long list (A):** no empty rows in 40 fast wheel steps, jump to the end, open deep in the list, Next four times, close, Back from Wishlist: place kept each time, focus on the last card shown.
- **Folders, tags, export:** a 39-letter folder name shows in full, a double name is refused, bulk tag, "No cards match “zzzzqq”." with Clear search; the CSV has 1,141 copies as on the page, the stand-in under its own code.

## Inventory additions
- Card dialog · Delete from collection… · window heights 650 to 768, with and without the Promo row, in a folder
- Your tags · Delete · 4 or more tags, pressed twice
- Card dialog · reload while open, then open a card and press Back
- Folder, In decks, Card Inbox · no match by search text only
- Long list · turn the phone, change the number of columns

## Could not test
- Real finger flicks: my touch scroll did not move the long list, so fast scrolling was done with the wheel at 390.
- Real on-screen keyboard over the typed Foil number.
- Stand-ins other than Bashful Bloom (R does not hold the others), the hidden-from-friends dot on tiles, the price switch off, offline saving, whole-page file drop, reduced motion: not part of this quick run.

## Good
- A typed Foil or Promo number is safe on every way out except Escape, as the spec says.
- The list keeps its place through card, Next, Back and another page, also at 1,667 cards.
- "Show N cards" is right in every place.
- Card text with keyword tags and icons reads well in both themes.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2126 | C5 | 1, card dialog: copy deleted before the question is seen |
| H-2127 | C6 | 2, tag deleted before the question is seen |
| H-2128 | C7 | 3, second press after any bottom sheet lands on the page |
| H-2129 | C8 | 4, first Back does nothing after a reload |
| H-2130 | C9 | 5, Clear all does nothing with only a search text |
| H-2131 | C10 | 6, double-click opens and closes the question |
| H-2132 | C11 | 7, card opens after a double press on Clear all |
| H-2133 | C12 | 8, price slider moves 22 px |
| H-2134 | C13 | 9, Remove how many? half hidden |
| H-2135 | C14 | 10, turning the phone changes the cards in view |
| H-2136 | C15 | 11, 200 % text: price chips and tab bar |

Rows for the board (the bookkeeper files them; the orchestrator decided on 2026-12-26 that these two wait):

| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |
|---|---|---|---|---|---|---|---|---|---|
| H-2135 | P3 | builder | todo |  | ui-sweep 2026-12-26 | Collection, long list: turning the phone (390 x 844 to 844 x 390) keeps the pixel position, so other cards are in view (from Gilded Charge 1087 to Frost Market 896). Turning back restores it. Default, proposed: keep the first visible tile when the number of columns changes | With 1,667 cards scrolled deep, the first visible card is still in view after turning the phone, both ways | 0 | [[07-Loop/UI Sweep/2026-12-26/Collection]] |
| H-2136 | P3 | builder | todo |  | ui-sweep 2026-12-26 | 390 with 200 % text: price amounts are cut off in the chips on the tiles, "$1,000+" is cut at the slider's edge, and in the tab bar Wishlist is half hidden and Friends out of view until it is swiped, with no hint. Default, proposed: chip height in rem, fewer scale labels at large text, smaller tab labels | At 390 with 200 % text every price reads in full, the slider's scale fits, and all tabs can be seen or their being there is visible | 0 | [[07-Loop/UI Sweep/2026-12-26/Collection]] |
