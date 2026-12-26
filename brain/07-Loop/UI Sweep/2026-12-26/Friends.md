---
tags: [loop, ui-sweep]
area: Friends and trades
date: 2026-12-26
commit: e7649ab5 (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Friends and trades

**Status: paused, not finished.** The computer ran low on memory and the browser was closed. See "Still to do".

## Covered
Quick sweep at 390 x 844 (touch) first, then part of 1440 x 900. All nine routes at 390: `/friends`, `/friends/trades`, a new trade, a trade, a counter-offer, a friend's Collection, Decks, deck and Wishlist. At 1440: `/friends`, Trades, a trade, a counter-offer, a friend's Collection. About 55 elements, about 110 scenarios. A and B in the dark and light theme (invented cards), R and C with real cards, pictures and prices in the light theme. Friendships and one trade each A to B and R to C were made with real presses on both sides; `call.mjs` was the other person for the rest.

Probe: seven pages at 390, five at 1440. No sideways scroll, one h1 each, no double ids. The only small targets are the friend's name (21 px high) and the friend link on a trade tile (22 px); both stretch over the whole tile. The low-contrast hits are all text over card pictures.

## Must-checks
- **M6, from one trade to another: passed at 390 and 1440.** On trade 1's page the friend sent a counter-offer to trade 2, "View" in the notice was pressed. 60 ms later trade 2's own cards, round, history and Decline / Counter / Accept trade were there and nothing of trade 1. The same with the browser's Back (checked after 80 to 100 ms) and, at 390, Forward.
- **M8, Add to my decks: passed at 390, not finished at 1440.** All four texts were seen, character for character as FRND-070 (e) has them, each with a picture:
  - "Added to your decks." with Open (C, who owned no card of it): friends-addtomine-390-plain.jpg
  - "Added to your decks. 42 copies moved in." with Open and Undo: friends-addtomine-390-0hidden.jpg
  - "Added to your decks. 1 hidden card wasn't copied. 35 copies moved in.": friends-addtomine-390-1hidden.jpg
  - "Added to your decks. 2 hidden cards weren't copied. 18 copies moved in.": friends-addtomine-390-2hidden.jpg
  - Open was pressed on the last three and led to the new deck, named "... (from SweepBeg4vgLongNameX)", without the hidden cards.
- **M9: passed at 390.** With B's Collection open at A, B accepted: Hollow Warden 8 went from 3 to 4 copies on the open page, without a reload, and stayed so after Decks and back. "Show older trades": 21 trades, then all 30, twice; none lost.
- **DP: failed.** At 1440 a double press **removes a friend** and **cancels a trade** with the question unseen; neither has an Undo (finding 1). **No trade was accepted unseen** at 390 x 844 or 1440 x 900.

What the second press did (130 and 250 ms apart unless noted):

| Control | 390 (touch) | 1440 (mouse) |
|---|---|---|
| Friend's menu, Remove friend | question closes again (also 400 ms) | **friend removed**, 2 of 2 (130, 250 ms), window 1440 x 760, a tile in the second column, pressed on the left part of the item. First column: question stays |
| Remove (question) | 250 ms: account menu opens, removed once | not tried |
| Trades list, Cancel trade | question closes again | **trade cancelled**, 2 of 2 (130, 250 ms), tile in the second column, page scrolled so that the button is at half height. First column: question closes again |
| Cancel trade (question) | not tried | 130 ms: cancelled once, fine |
| Trade, Accept trade | question closes again (also 400 ms) | question closes again (also 400 ms) |
| Accept trade (question) | 130 ms: accepted once, fine | 130 ms: accepted once |
| Trade, Decline | question closes again (also 400 ms) | question closes again (also 400 ms) |
| Decline trade (question) | 250 ms: opens Friends, declined once | not tried |
| Trade, Counter | 130, 250 ms fine; 400 ms: **ticks "sends nothing (a gift)"** on the page that opens and empties that side | not tried |
| Review trade | fine (also 350 ms) | question closes again |
| Send trade, Send counter-offer | sent once | sent once (130 ms) |
| Add friend, Send request | sent once | not tried |
| Request: Accept, Decline, Cancel request | 130 ms: once, only that row | not tried |
| Show older trades | 130 ms: **opens a trade** that came up in its place | not tried |
| Add to my decks | one deck | not finished |
| Your Displayed Cards, Save | 130 ms: saved once, fine | not finished |
| Ask for this card | 250 ms: fine | not tried |
| Card picker, Close | 130 ms: fine | not tried |

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P1 | ux | `/friends` · 1440 x 760; `/friends/trades` · 1440 x 900 | Remove friend; Cancel trade; the other places in bold or with "opens" in the table | Press twice at the same point, 130 or 250 ms apart, on a tile in the second column | The question is read before it is answered (brief, DP; FRND-022 asks first) | The question opens with its red button under the pointer and the second press confirms it: "SweepCeg4vg was removed from your friends." and "Trade cancelled.", twice each. No Undo; removing also cancels the open trades with that friend. It depends on where the tile stands: not in the first column. Default: the shared fix for all questions (ignore presses in the first moment after one opens) | friends-dp-remove-1440.jpg, friends-dp-canceltrade-1440.jpg |
| 2 | P2 | spec-gap | every page outside Friends · 390, 1440 | Banner "<name> sent you a trade." | Open the app with one trade waiting, go to Friends, press "Trade waiting for you" on the friend's tile, accept, go to Collection | No banner: nothing waits any more (UX judgement; TRADE-110a (a) means trades waiting for you, but does not say the banner goes when they are answered) | The banner is back with "View trades", under the notice "Done. 1 card in your Card Inbox.", while the Friends badge is gone. It leaves only after a visit to the Trades list, or Dismiss. Seen once at each size. Default: close it when no trade waits | friends-stalebanner-390.jpg, friends-stalebanner-1440.jpg |
| 3 | P3 | ux | `/friends/trades` · 390 | Show older trades, then a trade, then Back | Show older trades, open the last one, Back | The place in the list is kept (UX judgement; the friend's Collection does keep it) | The list is back to its first 20 closed trades and starts at the top, twice. Default: keep the loaded pages and the place while the app is open | friends-trades-390-older.jpg |
| 4 | P3 | a11y | `/friends/trades` · 390 | Show older trades, last page | Press it when it loads the last trades | Focus on something near (WCAG 2.4.3) | The button goes and focus falls to the page body, twice. Default: the first trade that was added | none |
| 5 | none | withdrawn | `/friends`, Your Displayed Cards · 390 | Notice "Cards saved." over the picker | Save, open Your Displayed Cards again within about 6 seconds, press place 1 or 2 | On phones a notice is drawn over an open sheet and may cover its top (SYNC-161 (h)), so not a finding | The notice from the last save lies over the title and the places; presses land on it and nothing happens until it goes. Default: close it when the picker opens | none |
| 6 | P3 | ux | any page · 390, offline | Tab bar, Friends, when that page was not opened since the app started | Open Privacy notice or a friend's deck from its address, go offline, press Friends | The page opens with "Offline.", or a word why not (UX judgement) | Nothing happens and nothing is said, for at least 5 seconds; the page's own files can't be loaded. Seen on two pages. Belongs to the App shell area. Default: a notice "You're offline." | friends-offline-390-nonav.jpg |

## Recheck from the sweep of 2026-12-25
- **Fixed (seen now):** 1 (Collection and Wishlist; Decks has the same bar), 3, 4, 5, 7, 9, 10, 12, 14, 18, 19, 20, 25, 26.
- **Fixed as far as looked at:** 21 (Send, Counter-offer and Accept put focus on the heading; removing a line not checked with a single press), 22 (no friends; the filtered trades list not looked at), 23 (trade not found, no friend chosen, not friends; "can't be countered" not seen).
- **Unchanged on purpose:** 11 (banner "You're offline.", block "Offline."): RJ decided to keep the words and unify only the look (H-1891 (a)).
- **Still so, no open row:** 13 (row H-2148; H-1886 named it but did not change it; "1 card hidden" and "Legality not shown: 1 card hidden" stand under each other on the deck tile; the deck page says it twice too).
- **Not looked at yet:** 2, 6, 8, 15, 16, 17, 24, 27.

## Checked and fine
- **Your Displayed Cards:** pick three, the fourth refused with "Remove one to add another."; two printings of one card; Move right, Remove, the gap filled by the next pick; search, no match, filters and Back; a pick far past 60 (1,080 tiles loaded) keeps the place; saved and there again after a reload; the friend's tile shows them, also with a Battlefield and real pictures.
- **Friend tiles:** picture and blank area open the friend, Trade and the trade chip do their own thing; 20-character name; "Nothing shared yet."
- **Friend's Collection (741 cards, 42,000 px):** scrolled to 9,900 px, card opened, Next five times, Back: same place, focus on the card last shown. Another tab and Back: same place. Filters sheet and places sheet close with Back.
- **Trades:** offer, counter-offer with "Round 2" and "new", gift, review, leaving with "Discard this trade?", empty side refused with "Add a card to send, or tick 'I send nothing'.", an unchanged counter-offer refused, trade card details.
- **Foil:** R gave two copies of one card, first the unmarked one, then the foil one; at C the second arrived marked foil. No trade screen shows the mark.
- **Hidden cards:** gone from the friend's Collection (47 of 50 cards), counted on the deck.
- **States:** no friends, stranger's address, unknown trade, deck no longer shared, no friend chosen, offline on the friend's Decks and on both tabs.

## Inventory additions
- `/friends/trades` · Show older trades, last page: where focus goes; open a trade and Back.
- Trade banner · after the trade was answered without visiting the Trades list.
- Remove friend, Cancel trade · double press on a tile in the second column.
- Your Displayed Cards · opened again while the notice of the last save shows.
- Trade notice "<name> sent a counter-offer." with View, pressed on another trade's page.
- Counter-offer · nothing changed: "Same as the trade. Accept or change a card."

## Still to do
- 1440: M8 with and without hidden cards, a friend's Decks and deck, Wishlist side panel, Your Displayed Cards, new trade; the double presses marked "not tried" or "not finished".
- The rest of the recheck list: 2, 6, 8, 15, 16, 17, 24, 27, and the open parts of 21 to 23.
- The Trade link on a friend's wishlist card you own (B's wishlist is empty; needs one entry).
- A displayed card hidden afterwards (dimmed place with its reason, gone at the friend); a card hidden from friends inside the picker.
- Reduced motion for the new parts; the pictures of the 1440 pages have only partly been looked at.

## Could not test
- A's 1,667 cards seen by B: B's browser knows only the 50 cards of the small test set, so B sees 50. R's 741 cards were used instead.
- 50 or more friends; a second phone; Safari and Firefox.

## Left behind
- **A:** four or more extra decks "... (from SweepBeg4vgLongNameX)"; the last run stopped midway at 1440 and may have added one more. Displayed cards saved.
- **B:** Iron Gambit 39, Ember Gambit 35 and Hollow Gambit 38 are hidden from friends. Friends: A and R. Three open trades with A.
- **C:** no friends, no cards, no decks; two finished trades stay in its history.
- **R:** two copies of Disintegrate fewer (one was foil), three displayed cards, friend of B.

## Good
- A trade's new state shows at once at the other person, also on an open Collection page.
- The review says which deck a card comes from and that the deck will miss it.
- Accept says before and after what leaves, what arrives and where it lands.
- A friend's large Collection scrolls smoothly and keeps its place.
- Leaving a half-made trade asks first, also with the browser's Back.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2143 | F1 | 1, double press: Remove friend and Cancel trade happen unseen, no Undo; the other places in the table |
| H-2144 | F2 | 2, trade banner comes back after the trade was answered |
| H-2145 | F3 | 3, older trades: Back loses the place |
| H-2146 | F4 | 4, older trades: focus after the last page |
| H-2147 | F6 | 6, offline: a tab not opened yet does nothing (App shell) |
| H-2148 | recheck | 13 of 2026-12-25, "card hidden" said twice |

Row for the board (the bookkeeper files it):

| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |
|---|---|---|---|---|---|---|---|---|---|
| H-2148 | P3 | spec-writer | todo |  | ui-sweep 2026-12-26 | A friend's deck with a hidden card says it twice, on the tile and on the deck page: "1 card hidden" and "Legality not shown: 1 card hidden". FRND-053 (b) keeps both lines (default, proposed; the legality line itself is RJ's, H-915). Default, proposed: drop the separate count line when the legality line shows. Then a builder row | FRND-053 says it; at 390 and 1440 the number of hidden cards stands once on the tile and once on the deck page | 0 | [[07-Loop/UI Sweep/2026-12-26/Friends]] |
