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

Works as it should: card details with next and previous and focus return, Ask for this card, hidden card and hidden deck left out, "N Owned by you", Add to my decks (its Undo returns the copies and keeps the deck, as specified), the stranger page, the signed-out page, retry after a failure, both themes.

Checked and not a finding: dashed frames and "Printing no longer found" on friend tiles come from the two test sets having different cards.
Known already, not filed: H-1826.

## Parts 2 to 4: friends list, requests, dialogs, trades, keyboard
| # | Sev | Kind | Fault or taste | Where | What Friends does | What the other pages do, or the source | Proposed fix |
|---|---|---|---|---|---|---|---|
| 17 | P2 | broken | Fault | `/friends` and `/friends/trades` opened while the server can't be reached but the device counts as online | Says "No friends yet." and "No trades yet" to an account that has a friend and a waiting trade, for as long as it was watched (27 s). Correct again once the server answers | Brief H-830 §9: "Couldn't load your friends. Check your connection and try again." with Try again. The list listener shows an empty answer from the local cache as if it came from the server | Only say "none yet" after the server has answered; until then the loading rows, then the load-failed banner |
| 18 | P2 | ux | Differs | `/friends` and `/friends/trades`, 1440 and 390 | Thin text rows with a grey letter circle, no pictures. At 1440 a row is a name on the left and the buttons at the far right. A trade row says "You give 1, You get 1" and shows no card | Decks, Collection and Wishlist are tiles led by card art | Rows with content: a few of the friend's cards or counts, and small card pictures on trade rows. Needs a design (ui-engineer) |
| 19 | P2 | spec-drift | Fault (brief) | friend row, 390 | A tap on the name or the row does nothing; only View works. Same with a click at 1440 | Brief H-830 §4.1: "On phones the whole row is a link to the friend's space". Deck and card tiles open on a tap | The whole row opens the friend, at both sizes; View can then go on the phone |
| 20 | P2 | a11y | Fault | touch, 390 | 40 px tall: Add friend, Copy, Accept, Decline, Cancel request, More, trade Review, Cancel trade, both Add cards buttons, Refresh, the stepper, Remove line, Review trade, Decline, Counter, Accept trade. View and Trade are 44 | Brief H-830 §10 (3): 44 x 44 on touch. No undersized page buttons on Collection or Decks | 44 px on touch, with 9 |
| 21 | P2 | a11y | Fault | trade editor and trade page | Keyboard focus is lost to the page body after Send trade, Send counter-offer, Accept trade, and after removing a card line | Brief H-830 §7.4 and §10 (4): after Send or Accept, focus goes to the `h1`; after a row leaves, to its neighbour. Cancel, Decline, Accept request and Remove friend do it right | Same for these four |
| 22 | P2 | ux | Differs | `/friends` with no friends; Trades filtered to a friend with none | One grey line, "No friends yet." or "No trades with {name}.", on an empty page | Decks, Collection, Wishlist and the Trades tab show a framed block with a heading, and the first three a button. RJ approved the words (H-1423), not the missing block | The same framed block with Add friend; the approved words stay |
| 23 | P3 | ux | Differs | trade not found, pick a friend, not friends, can't be countered | A bare heading with a button, and no breadcrumb-style back link | "Deck not found" is a framed block under a back link | The same framed block. The brief asks for a single `h1`, so keep the heading level |
| 24 | P3 | strings | Differs | offline | The review dialog says "Offline." where the page behind it says "You're offline."; the page's line is loose, while "{name} cancelled this trade." right below it is a framed banner | | One wording and one banner, with 11 |
| 25 | P3 | ux | Taste (not specified) | trade editor and trade page | A card in a trade is a 40 px picture that can't be opened | Cards open their details on every friend page (FRND-071) and own page | Open the same card details |
| 26 | P3 | a11y | Fault (no spec line) | `/friends` | Every View link is just called "View", so a screen reader hears the same name for each friend | Trade and More carry the friend's name; the Trades tab says "View the trade with {name}" | "View {name}" |
| 27 | P3 | ux | Taste (as specified, TRADE-115) | a trade the friend cancels while you look at it | The banner says it was cancelled, but the chip still says "Waiting for you", with three dead buttons | | Update the chip and drop the buttons, with a way back to Trades |

Also tells against 1: the trade picker already has search, Type, Set, More filters and sort over the same friend's cards that the friend's own Collection page can't filter.

Works as it should:
- Friends list: add friend (every error tried, Enter, Escape, offline), copy username, accept, decline, cancel, remove, no-username state, loading rows, waiting chip (148 x 44), dark theme.
- Trades: picker, no match, stepper limits, both "sends nothing" boxes, leave warning, review, offline send, send, counter-offer, accept, decline, cancel, gift, request, history, `?with=` filter, bad id, no friend, stranger, closed trade, live cancel, the sign-in banner and its Dismiss.
- Tab order on `/friends` follows the page, with a visible focus ring on each stop. Reduced motion leaves no running animation at 390. Copy deck list works once the browser allows the clipboard (the part 1 failure was the test browser).

### The 13 findings of 2026-12-13
Fixed: 1 to 4, 6 to 9 and 10 (the banner clears once you view trades). 5 is fixed for trades ("You're not friends."); the friend page was checked in part 1. 11 now shows a readable name. 12 did not show again. 13 (stacked back links and two menus on a friend's deck) is still there, part of 7.

### Not tested
- "You already sent {name} a request" and the friend and request limits.
- Show older trades, deleted accounts, compacted history, and an accept that fails because cards are gone.
- 1024 and 768 wide, forced colours, a real screen reader, real phones.
- Whether a slow Accept or Decline of a request shows progress.

## What one shared change solves, by how much it changes the "off" feeling
| Order | Change | Solves | Size | Note |
|---|---|---|---|---|
| 1 | RJ's own search bar on friend pages: filters, sort, sticky, no-match block with Clear | 1, 2, 3, 4 | Medium | Decks filters need RJ's yes, because RJ accepted search only |
| 2 | Friends and trade rows with content and pictures, the whole row opens | 18, 19, 25, 26 | Medium | 18 needs a design first; 19 and 26 are small and can go ahead |
| 3 | One compact friend header like the other pages: actions at the right of the title, count line under it, tabs there while loading | 5, 6, 14, 15 | Medium | Biggest effect on the phone |
| 4 | The friend's deck on RJ's own Deck detail layout, read-only | 7, 13 | Large | |
| 5 | The shared banner and framed blocks for errors, offline, empty and not found | 8, 10, 11, 22, 23, 24 | Small | 10 and 11 reopen approved wording |
| 6 | Never say "none yet" before the server has answered | 17 | Small | A fault first of all; do it early |
| 7 | 44 px buttons on touch | 9, 20 | Small | |
| 8 | Focus after Send, Accept and removing a line | 21 | Small | |
| Alone | Refresh and Remove friend offline; the cancelled trade; Wishlist details in a side panel | 12, 27, 16 | Small each | 27 and 16 are taste |
