---
tags: [loop, ui-sweep]
area: Wishlist
date: 2026-12-26
commit: 4ed6f93e (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Wishlist

## Covered
Quick sweep of `/wishlist`, its Add cards, card details and the signed-out gate at 390 x 844 (touch) first, then 1440 x 900; the details dialog once at 820 x 1100. Account R (real cards, prices, stand-ins) for nearly all of it, C empty, then signed out. Light theme; dark at 390 for tiles and details. 200 % text (root font size) at 390. About 45 elements, about 100 scenarios. No sideways scroll at either size, no touch target under 44 px on the page at 390. Console: one NG0913 hint about a card picture, and network errors only while offline.

**Left in account R:** the same 15 cards, 34 copies as at the start, checked after signing in again. C is empty again.

## Must-checks
- **W1, Add cards: passed, except the focus after Clear all (finding 1).** 390: 60, 120, 180, 240, 300 results while scrolling, never all 1,108 at once. Add 1 and Remove 1, also 5 quick taps, keep the place and the number listed, and the count is right. New text and a new filter start at the top with 60. Keyboard: loading stops at 60, "Show more cards" is 44 px, Enter adds 60 and focuses card 61. Back with Filters open closes only Filters, place kept; the next Back closes Add cards. 1440: the same, up to 360; a new sort starts at the top; "Show more cards" with the mouse keeps focus.
- **W2, title row: passed.** 390: total on its own line under the title; 1440: beside it. Follows step, Remove, Undo and Printing at once; the sums were checked by hand. Unchanged by search and filters. "$1,587.89" fits at 390.
- **W3, tile: passed at normal text.** `×4`, "PROMO" and "Stand-in" sit apart on one picture at 390 and 1440, light and dark. A long deck name takes two lines, then an ellipsis. At 200 % text the page's tiles hold; Add cards does not (finding 2), and the price chip is Collection's known one.
- **W4, phone details: passed, except the focus on the first card (finding 3).** Tried all 9 choices for Fury Rune and all 5 for Lillia, Bashful Bloom: price, picture and total follow. "Stand-in picture. This printing may look different." shows only for OGN-007b, SFD-R01, UNL-R01 and SGN-001. Previous and Next carry price and sentence along. Remove in the middle keeps the place and focuses the next tile, on the last entry the one before; Undo puts the entry back in its place with focus on it.
- **W5, exactly what is shown:**
  - Spoken after Add 1: "Akali, Rogue Assassin: 1.", then "...: 2."; at 0 "Akali, Rogue Assassin removed from your wishlist." (finding 6).
  - Banned card (Fight or Flight): "Banned", red with an icon, no date, at 390 and 1440 (finding 7). "Banned from ..." not seen.
  - The prompt says three doubts but names two; a third seen on the way: "needs 2" in Needed for, where WISH-061 writes "Needs `<m>`" (finding 8).
- **W6, double press: nothing lost without Undo, no new kind of fault.** See the table.
- **W7: passed.** Reload keeps everything. Gate: title, "Sign in to track your collection and decks." and Sign in; the address keeps `?q=`. Offline: step and Add 1 work and are there after going online and reloading. Empty: heading, line and Add cards, no search bar. No match: text only gives "Clear search", with a filter "Clear all"; both put focus in the search box; the total stays.

| Control | 390 (touch), 130 ms | 1440 (mouse), 130 ms |
|---|---|---|
| Add cards (opens) | stays open | closes again (known kind) |
| Add cards, X | closes, nothing else | closes, nothing else |
| Remove from wishlist | removed, then **another card's details open** (known kind); Undo works | removed once; Undo works |
| Stepper at 1 (Remove) | same: another card's details open; Undo works | removed once; Undo works |
| Stepper at 2 | 1, then removed; Undo brings back 1, not 2 | not tried |

Add cards has no Done button; X, Back and Escape close it.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P3 | a11y | `/wishlist` Add cards · 390, 1440 | Clear all on "No cards match these filters." | Set a filter, type `zzzz`, press Clear all (touch or Enter) | Focus in the search box, as Clear search does here and Clear all does on the page (WISH-081 (c); SEARCH-068 (e) names only Clear search) | Focus falls to the page body. Tab does go on to Clear search, so mostly a screen reader loses its place. The body is shared, so Search for a card and the trade pickers probably do the same (not tried). Default: focus the search box | wishlist-add-1440-nomatch.jpg |
| 2 | P3 | layout | `/wishlist` Add cards · 390, 200 % text | Card names under the results | Root font size at 200 %, open Add cards | Names readable, as on the page's tiles | Three columns stay, and 41 of the first 60 names are cut in the middle of a letter without an ellipsis ("Accepta", "Affectio"); 12 of 60 at 150 %. Default: two columns at large text, and let long words break | wishlist-text200-390-add.jpg |
| 3 | P3 | a11y | `/wishlist` card details · 390 | Previous, onto the first card | Open the second card, press Previous (touch or Enter) | Focus stays in the sheet (WCAG 2.4.3) | The button is switched off under the focus, which falls to the page body. Tab goes on to Next. Next onto the last card not tried. Default: move focus to the other button | wishlist-dark-390-details2.jpg |
| 4 | P3 | ux | `/wishlist` and Add cards · 390 | Sort menu and Back | Open Sort, press the phone's Back | Back closes the menu, as it does for Filters beside it; UX judgement, no spec line found | From the page Back leaves the Wishlist for the page before; over Add cards it closes the whole sheet. Default: Back closes the Sort menu only | wishlist-sort-390.jpg |
| 5 | P3 | ux | `/wishlist` Add cards · 390, 1440 | "Max 99." at the limit | Bring a card to 99, press the grey Add 1 | The reason is visible when the press does nothing (WISH-026: Add 1 "shows Max 99.") | "Max 99." hides while Add 1 / Remove 1 show, so the press gives nothing to read; it is only spoken. SEARCH-069 (c) wants it hidden, so the two rules disagree. Default: put "Max 99." in the Add 1 half | wishlist-max-390-revealed.jpg |
| 6 | P3 | strings | `/wishlist` Add cards · 390, 1440 | Spoken status after Add 1 | Press Add 1 | "`<card name>`: `<n>` on your wishlist." (WISH-027, default, proposed) | "Akali, Rogue Assassin: 1.". Default: change the spec, the short form is clear | none |
| 7 | P3 | strings | `/wishlist` card details · 390, 1440 | Ban label | Open Fight or Flight | "Banned since `<date>`" (WISH-033 (a)) | "Banned". The code names H-1423, C33 for it, and Deck Legality already has it without a date. Default: change WISH-033 (a) | wishlist-banned-1440.jpg |
| 8 | P3 | strings | `/wishlist` card details · all | Needed for row | Open a card a deck needs | "Needs `<m>`" (WISH-061) | "needs 2". Default: change the spec | wishlist-details-390.jpg |
| 9 | P3 | ux | `/wishlist` card details · 390, 820 | Deck name in Needed for | Open Fury Rune, needed for a deck with a long name | The full name somewhere on a phone, since the tile cuts it too; UX judgement | "Sweep Jinx unfinished with a rathe..." on one line; the You own row wraps the same name in full. Default: let the Needed for name wrap too | wishlist-details-390-standin.jpg |

## Inventory additions
- Card details · all printings of a card with stand-ins, one after another · price, picture, sentence, total
- Card details · Printing changed to one the list already has: entries are combined, "Combined with your other OGN-007b/298 Promo entry." with OK
- Add cards · at 99 · overlay shown and hidden, "Max 99." visible or not
- Add cards · names at 150 % and 200 % text
- Page and Add cards · Sort menu open, phone Back
- Tile · "PROMO" and "SGN" ribbons with "Stand-in" and `×N`

## Could not test
- "Banned from <date>": no card has a ban ahead.
- A printing that is no longer offered, an unreadable wishlist, card data that does not load, prices switched off, 2,000 cards: need crafted data.
- Real phone, on-screen keyboard, screen reader, a second device.
- Not done in this quick pass: account B, dark theme at 1440, reduced motion, closing the sheet by swipe, a battlefield's details.

## Good
- The endless list is steady: place, number listed and count never moved while adding.
- The total is right to the cent and changes with every step.
- Remove and Undo keep the place and the focus, also far down and on the last entry.
- "Stand-in" is on tile, details and in the spoken name, and follows the Printing select.
- Offline changes are simply there afterwards.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2152 | W1 | 1, Add cards: focus after Clear all |
| H-2153 | W2 | 2, Add cards: names cut at 200 % text |
| H-2154 | W3 | 3, details sheet: focus after Previous onto the first card |
| H-2155 | W4 | 4, phone Back with the Sort menu open |
| H-2156 | W5 | 5, Max 99. hidden at the limit |
| H-2157 | W6 | 6, with 7 and 8: three texts where the spec is behind |
| H-2158 | W7 | 9, long deck name in Needed for |

Rows for the board (the bookkeeper files them):

| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |
|---|---|---|---|---|---|---|---|---|---|
| H-2157 | P3 | spec-writer | todo |  | ui-sweep 2026-12-26 | Three Wishlist texts and one page layout are right in the app and old in the spec. Default, proposed: correct the specs, no code. WISH-027: the spoken status is "<name>: <n>." WISH-033 (a): "Banned" without a date, "Banned from <month day>" without a year, as Deck Legality says since C33. WISH-061: "needs <m>". LOG-071: the column of What's new and of Privacy is left-aligned, 44rem wide, in line with the other pages (measured at 1440: 32 px left, 454 px right on both) | The four lines say what the app shows; no test changes | 0 | [[07-Loop/UI Sweep/2026-12-26/Wishlist]] |
| H-2153 | P3 | builder | todo |  | ui-sweep 2026-12-26 | Wishlist, Add cards, at 390 with 200 % text: three columns stay and 41 of the first 60 card names are cut in the middle of a letter (12 of 60 at 150 %). Default, proposed: two columns at large text, and long words break. Build it together with H-2136 (large text on Collection's tiles) | At 390 with 150 % and 200 % text no name in Add cards is cut in the middle of a letter, and the page does not scroll sideways; at 100 % nothing changes | 0 | [[07-Loop/UI Sweep/2026-12-26/Wishlist]] |
| H-2156 | P3 | spec-writer | todo |  | ui-sweep 2026-12-26 | Wishlist, Add cards, a card at 99 copies: pressing the grey "Add 1" gives nothing to read, because "Max 99." is hidden while Add 1 and Remove 1 show; it is only spoken. WISH-026 wants the text shown, SEARCH-069 (c) wants it hidden. Default, proposed: "Max 99." stands in the Add 1 half. Then a builder row | WISH-026 and SEARCH-069 (c) say the same; at 390 and 1440 a card at 99 copies shows "Max 99." while its Add 1 half shows | 0 | [[07-Loop/UI Sweep/2026-12-26/Wishlist]] |
| H-2155 | P2 | spec-writer | todo |  | ui-sweep 2026-12-26 | On a phone, Back with a menu open leaves the page (the menu closes with it), and over Add cards it closes the whole sheet. Seen with Sort on Wishlist, Add cards, Decks and Collection, the ⋮ menus on the deck page, on Friends, on a friend's tile and pages, Deck options in the guide, the row menu in the full editor, and the account menu (H-2159: that one closes on a page change since 0.0.10). Filters, Location, Tags, Add deck, Collection's Add menu (COLL-133) and Add friend already do it right. Default, proposed: Back closes only the open menu, for every menu, with one shared rule. Then a builder row; it changes how every dialog handles Back, so not right before a release | The spec has one rule for all menus; at 390, for each menu named here, Back closes it and the page and its address stay, and a second Back leaves the page | 0 | [[07-Loop/UI Sweep/2026-12-26/Wishlist]], [[07-Loop/UI Sweep/2026-12-26/Home]] |
