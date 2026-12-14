---
tags: [loop, ui-sweep]
area: wishlist
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: Wishlist

## Covered
- `/wishlist` (account A, empty, then 6 to 7 entries), Add cards dialog / phone sheet, details sidebar (1440) and details sheet (390), Deck detail "Add to wishlist" (Generated Open, 1440 and 390), signed-out gate (new isolated context), account C empty state (390).
- 1440×900 and 390×844; light and dark at both sizes; reduced motion at 390 (sheet open and close: 0.01 ms animations).
- About 30 elements, about 60 scenarios: add, add twice, Remove 1, the 99 limit (stepper and dialog), Remove at Want 1, Undo, Clear selection, `]` stepping, Type filter with a selected entry, text-only no match plus Clear search (page and dialog), Escape and focus return, sort order, scroll carry-over between tabs, info notice when you navigate, page probe at 1440 (clean: no overflow, no unnamed controls, no low contrast, no duplicate ids).
- Caveat: in this browser `requestAnimationFrame` ran at **2 fps**, so fades and the rAF-based focus return took about 3 s. I did not report timing as a bug (see Could not test).

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P3 | ux | /wishlist · 390 | "Removed …" notice after removing from the sheet | Open Ashen Charge 381 (Want 1) in the sheet, press − (Remove) | The notice doesn't hide the controls you need next (UX judgement; same family as SYNC-161) | The sheet closes, focus moves to the first tile and the page scrolls. The two-line notice (y 64–134) then covers the count line, the search field and the Filters and Sort buttons for the full 10 s Undo window | wishlist-remove-390-notice.jpg |
| 2 | P3 | ux | /wishlist · 1440 | "Needed for" chip on tiles | Add Generated Open's missing cards; look at the tiles | The chip names the deck, cut with an ellipsis only when it must be (WISH-060) | Partly fixed since 12-09: the chip now shows a deck icon and "Generated ...", but on the 112 px tiles even a 14-character name is cut. At 390 the full "Generated Open" fits | wishlist-ready-1440-needed.jpg |
| 3 | P3 | style | /wishlist Add cards · 1440 | ×N count badge vs the Add 1 focus ring | Focus "Add 1" (keyboard) on a card already on the wishlist | Focus ring fully visible (WCAG 2.4.11 spirit; UX judgement) | The ×N badge (middle right) sits on the bottom-right corner of the white 3 px focus ring of the upper "Add 1" half, in light and dark | wishlist-add-dialog-1440-at99.jpg, wishlist-add-dialog-1440-dark.jpg |

### Previous findings rechecked ([[Sweep 2026-12-09-2]], 17 rows)
1. Dialog sideways scroll: **fixed** (no element with sideways overflow).
2. Dialog height jumps while typing: **fixed** (810 px and search at y 133 before and after "zzzz").
3. Focus after actions: **fixed** for (a) Remove at Want 1 (goes to the next tile), (b) Undo (goes to the restored tile), (c) Clear selection (goes to the tile) and (d) dialog Clear search (stays on the search field in the dialog). I did not retest (e), the phone sheet removing the last entry.
4. Text-only no match: **fixed** ("No wishlist cards match “zzzz”." + Clear search; focus goes to the search field and `q` leaves the URL).
5. Needed-for chip: **partly fixed** (finding 2).
6. Empty-state Add cards disabled style: **not retested** (card data loads).
7. Phone targets: **fixed** (Show more cards 144×44, gate Sign in 92×44, empty-state Add cards 118×44).
8. Scroll carried over on a phone tab switch: **fixed** (Deck detail at y 900, then the Wishlist tab: y 0).
9. Dialog title and Close scroll away: **fixed** (only `.sheet-body` scrolls; Close stays at y 69).
10. Dialog Name sort: **fixed** (81, 181, … 981, 1081).
11. Sidebar falls back to the hint after a filter: **fixed** (moves to the first match).
12. "You own" said twice: **fixed** (the heading is "You own 6").
13. Empty-state icon gap: **fixed**.
14. Info notice follows to /wishlist and covers the header: **no longer happens** (the notice is gone after the tab switch).
15. Sidebar heading focus ring: **fixed** (it has padding now).
16. Duplicate `sort-label` id: **fixed** (no duplicate ids with the dialog open).
17. The 99-limit row is taller: **fixed** (every row is 228 px; the help is not visible).

## Copy
RJ's focus. The ids are from [[Copy Audit]] when it is the same item; WISH-C ids are new. Every text below was seen in the running app unless it says otherwise.

| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| 1 | /wishlist empty state, 1440 and 390 (A and C) | "Your wishlist is empty" + "Add cards you're looking for, or add a deck's missing cards from the deck page." | Keep the heading; body "Add cards or a deck's missing cards." **Confirmed** | W1 |
| 2 | /wishlist sidebar with nothing selected, 1440 (also shown beside the no-match state, so the screen has two empty messages) | "Select a card to see its details." | Remove: hide the empty sidebar, or leave the panel blank. **Confirmed** | W2 |
| 3 | /wishlist no match, 1440 and 390 | "No wishlist cards match “zzzz”." / "No wishlist cards match these filters." | "No matches." (Clear search / Clear all say the rest). **Confirmed** | W3 |
| 4 | /wishlist no match, title row, 1440 | Count "0 cards" + chip "0 copies wanted" above "No wishlist cards match “zzzz”." | Hide the count line at 0: it repeats the message | WISH-C1 |
| 5 | Add cards dialog no match, 1440 | "Showing 0 of 1,667 cards" above "No cards match “zzzz”." | Hide the count line at 0, or show only "No matches." | WISH-C2 |
| 6 | Details (sidebar 1440, sheet 390), Printing section | Heading "Printing", select "Any printing", hint "Any printing counts." | Remove the hint: the select already says "Any printing". **Corrected** (the audit proposed "Any printing.", which would repeat the select a third time) | W4 |
| 7 | Details, Want section, 1440 and 390 | Heading "Want" above the stepper value "Want 2" | Stepper value "2" (the heading says Want), or drop the heading | WISH-C3 |
| 8 | Details, Want stepper at 99, 1440 | "You can want up to 99 copies." | "Max 99." **Confirmed** (the dialog's 99 help is screen-reader only, so no change is needed there) | W5 |
| 9 | Details, Needed for, 1440 and 390 | "None of your decks need this card right now." | Remove: hide the Needed for section when it is empty. **Confirmed** | W6 |
| 10 | Details, Card section, 1440 and 390 | "Card Type: Unit" / "Domain: Unknown" | "Unit" / hide a line whose value is "Unknown" (it tells the user nothing) | K2 (adds hiding "Unknown") |
| 11 | Details, Keywords (code: `wishlist-details.ts:203` → `keyword-list.ts:31`) | "Source: reminder text on <card>, as of Dec 7, 2026" | Remove the source line. **Confirmed in the template**; not visible at runtime (the fixture cards have no reminder text) | K1 |
| 12 | Notices, 1440 and 390 | "Removed Ashen Charge 381 from your wishlist." / "Added 11 copies of 3 cards to your wishlist." / "Your wishlist already has every missing card from Generated Open." | "Removed Ashen Charge 381." / "Added 11 copies of 3 cards." / "Already on your wishlist." **Confirmed** (the long two-line notice also makes finding 1 worse on phones) | W7 |
| 13 | Add cards dialog live status (screen reader only), 1440 | "Ashen Charge 81: 2 on your wishlist." / "You can want up to 99 copies." | "Ashen Charge 81: 2." / "Max 99." **Confirmed**; low priority because it isn't visible | W8 |
| 14 | /wishlist signed out, 1440 and 390 | "Sign in or create an account to start keeping track of your collections and decks" (no period; doesn't mention the wishlist) | "Sign in to keep a wishlist." here, or the shared "Sign in to track your collection and decks." | S4 |
| 15 | Card-data banner and disabled Add cards | "Card data couldn't load. Your wishlist is safe. Names and images will show once it loads." / "Card data couldn't load, so cards can't be added right now." | As the audit says. Not seen at runtime (card data always loads) | W10, W9 |

Kept on purpose: the count line "7 cards" + "16 copies wanted", "Want n" on tiles, the "needs 6" rows, "You own 6" with the place rows, "Loading your wishlist…", Previous / Next.

## Inventory additions
- /wishlist tile · "Needed for" chip now shows a deck icon + the deck name (the "Needed for" text is screen-reader only) · long name at 1440, 390
- /wishlist · Remove from the phone sheet closes the sheet and focuses the first tile, and the notice sits over the toolbar · notice vs controls
- Add cards dialog · only `.sheet-body` scrolls at 1440 (the title and Close stay) · scroll, Close reachable
- Deck detail notice · info notice "Your wishlist already has every missing card from …" no longer survives a tab switch · check against SYNC-087 (stays until OK)

## Could not test
- Timing (fades, skeleton time, how fast focus returns): `requestAnimationFrame` ran at 2 fps in this browser, so a 120 ms fade took about 2 s and focus took about 3 s to return to the tile after the phone sheet closed. While the focus return was pending, opening Add cards left focus on a tile behind the modal (console: "Blocked aria-hidden on an element because its descendant retained focus"). This probably doesn't happen at a normal frame rate. Worth one check on a real phone.
- Keyword rows and the "Source: … as of" line in the details (no reminder text in the fixture cards); ban labels; the card-data and unreadable-wishlist banners; the 2,000 cap; partial Undo; import arrivals; the Printing merge notice; real touch reveal; tablet dialog; forced colours.
- Undo after removing in the phone sheet: the 10 s window ran out because of the slow frames. Undo at 1440 worked.

## Good
- The Add cards dialog stays put: the header is fixed, the height stays the same, there is no sideways scroll, and focus stays in the dialog after Clear search.
- Focus after Remove, Undo and Clear selection now lands on a sensible tile at 1440.
- The text-only no-match state has its own message and a working Clear search.
- The 99 limit is clear in both places: the stepper + is aria-disabled with visible help, and the dialog's Add 1 shows an info icon and keeps even rows.
- The phone details sheet (sticky Previous / Next) and the Add cards sheet are clean at 390 in both themes, with all targets ≥ 44 px.
