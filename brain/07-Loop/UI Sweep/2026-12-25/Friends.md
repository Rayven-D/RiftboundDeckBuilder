---
tags: [loop, ui-sweep]
area: friends
date: 2026-12-25
commit: 734941f1
---
# UI Sweep 2026-12-25: Friends and trades

RJ's words: "let's do a /ui-sweep on the friends page and it's entirity. it feels "off" from the other pages in rift builder."

"Fault" means it breaks a spec, a brief or accessibility, or simply doesn't work. "Differs" means it works but doesn't match the other pages. "Taste" is a choice for RJ.

## Part 1: a friend's pages against your own (Collection, Decks, deck, Wishlist)
| # | Sev | Kind | Fault or taste | Where | What Friends does | What the other pages do | Proposed fix |
|---|---|---|---|---|---|---|---|
| 1 | P1 | spec-drift | Collection and Wishlist: fault (FRND-058). Decks: **not a fault**, RJ accepted "search only" on 2026-12-06 | friend's Collection, Decks, Wishlist, 1440 and 390 | Collection and Decks have one plain full-width box with no icon, Filters or Sort. Wishlist has no search at all | Collection and Wishlist share one search bar with filters, sort and chips; Decks has availability chips, Lock, Filters and Sort | Use the same bars, without the actions that change data |
| 2 | P2 | spec-gap | Fault (no spec line) | friend's Decks, search "zzz" | "0 decks" and then an empty page: no message, no way to clear | Bordered block "No decks match these filters" with Clear filters | The same block |
| 3 | P2 | ux | Differs | friend's Collection, search "zzz" | One grey line, and "0 copies of 0 cards" | The same bordered block with a button | The same block |
| 4 | P2 | ux | Differs | friend's Collection, scrolled 1,400 px | The search scrolls away (top at -1,100 px) | The search bar stays at the top (64 px) | Comes with 1 |
| 5 | P2 | layout | Fault | friend pages, 390, 20-character name | Trade and More drop to a second row on the left; Read-only and Refresh make a third row | Title and actions share one row, with the actions on the right | Keep the actions right in the title row, let the name shrink or wrap |
| 6 | P2 | layout | Differs | friend pages, first tile | Starts at 432 px (Decks) and 376 px (Wishlist) at 390 with the long name; 389 and 337 px at 1440 | 252 and 251 px at 390; 313 and 308 px at 1440 | One header row less, and the count line under the title. Collection isn't compared: your own page had the test-data banner |
| 7 | P2 | style | Differs | friend's deck, 1440 and 390 | The friend's name is the title and the deck is a smaller heading below it; two More menus; no section bar, Card / List switch, progress bar or card panel; the count is "1 / 1" | The deck name is the title; section bar, Card / List, progress bar, card panel at 1440, chips "1 card" and "1 available", a line under each heading | Build it on the Deck detail layout, read-only (Brief §5.4 asks for that) |
| 8 | P2 | ux | Differs | failed load, 1440 | Loose grey line "Couldn't load {name}." with a button; a failed Refresh shows it between the tabs and the list | Bordered banner with a warning icon | The same banner |
| 9 | P2 | a11y | Fault | Trade button in the friend header, 390 with touch | 44 x 40 px | No undersized buttons on Collection, Decks or a deck | 44 px tall |
| 10 | P3 | strings | Taste | empty pages | Three styles: "Nothing shared yet.", "{name} hasn't shared any decks yet.", "Empty." | A heading that names the thing | One pattern. RJ approved short texts on 2026-12-13, so it is RJ's call |
| 11 | P3 | strings | Differs | offline | "Offline." with no more help, and "You're offline" as a chip elsewhere | | One wording |
| 12 | P3 | spec-gap | Fault (no spec line) | friend's page, offline | Refresh in the header and menu does nothing and says nothing; Remove friend stays pressable in the menu | On `/friends` Remove friend is disabled offline | Disable both, as on `/friends` |
| 13 | P3 | ux | Taste (as specified) | friend's deck with hidden cards | "2 cards hidden" is said twice, in the deck tile and on the deck page | | Say it once |
| 14 | P3 | style | Differs | count line | Under the tabs or the search; Wishlist says "9 wanted" | Under the page title; Wishlist says "8 copies wanted" | Same place, same words |
| 15 | P3 | layout | Differs | loading, 1440 | The tabs, search and place list are missing until the cards come in, then everything moves down | The skeleton keeps the page's own layout | Show the tabs and list frame at once |
| 16 | P3 | ux | Taste | friend's Wishlist, 1440 | A card opens in a dialog; tiles are 147 px, 7 across | A panel beside the list; tiles are 112 px, 6 across | Leave the dialog, or use the panel as in Brief §5.5 |

### Where each fault is written down
| # | Source | What it says |
|---|---|---|
| 1 | [[Friends and Visibility]] FRND-058 (*default, proposed*) | "Search and filters work on the friend's view as on one's own (SPEC-014 hosts, reading the view)". [[Friend Pages Build H-860]] open point 3, "Friend Decks has search only", was answered by RJ on 2026-12-06 with "All defaults good", so filters on a friend's Decks are a choice to reopen. That list doesn't mention Collection or Wishlist |
| 2 | None for a friend's Decks | SEARCH-052 (b) in [[Card Search and Filters]] asks card searches for a message and Clear search. The blank page itself is what makes this a fault |
| 5 | [[Brief H-830 Friends and Trades]] §5.1, the drawing | Trade and Refresh sit in the title row, on the right. A long name isn't mentioned |
| 7 | Brief H-830 §5.4 | "It reuses Deck detail", with the ownership meter, card panel, Missing tab and deck stats. A brief, not a spec requirement, so listed as "differs" |
| 8 | Brief H-830 §5.6 | Fetch failed: "inline alert (the warning style)" |
| 9 | Brief H-830 §5.1 and §10 (3) | "on phones a 44 px icon button"; "every action is at least 44 × 44 on touch" |
| 12 | None | FRND-022 and FRND-069 don't say what happens offline |
| 15 | Brief H-830 §5.6 | "the page's own skeleton in its real layout" |

Specified as built, so RJ's choice and not a fault: 10 and 11 (short texts, FRND-055 and FRND-067, "Bugs + all copy as proposed", 2026-12-13), 13 (FRND-053 (b)) and 16 (H-860 open point 4).

### What one shared change solves, by how much it changes the "off" feeling
| Order | Change | Solves | Note |
|---|---|---|---|
| 1 | RJ's own search bar on friend pages: filters, sort, sticky, no-match block with Clear | 1, 2, 3, 4 | Decks filters need RJ's yes, because RJ accepted search only |
| 2 | One compact friend header like the other pages: actions at the right of the title, count line under it, tabs there while loading | 5, 6, 9, 14, 15 | Biggest effect on the phone |
| 3 | The friend's deck on RJ's own Deck detail layout, read-only | 7, 13 | Likely the largest build of the four |
| 4 | The shared banner and empty blocks for errors, offline and empty pages | 8, 10, 11 | 10 and 11 reopen approved wording |
| Alone | Disable Refresh and Remove friend offline | 12 | Small |
| Alone | Wishlist details in a side panel | 16 | Taste |

Works as it should: card details with next and previous and focus return, Ask for this card, hidden card and hidden deck left out, "N Owned by you", Add to my decks (its Undo returns the copies and keeps the deck, as specified), the stranger page, the signed-out page, retry after a failure, both themes.

Checked and not a finding: dashed frames and "Printing no longer found" on friend tiles come from the two test sets having different cards.
Known already, not filed: H-1826.
