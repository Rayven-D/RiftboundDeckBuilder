---
type: test-note
commit: b10ba97f
date: 2026-12-26
---
# Retest by hand on b10ba97f

The fixes of release 0.0.10, tried by hand on the emulators with throwaway accounts. Report: [[Sweep 2026-12-26]].

## Filters, Select all, Hide from friends

Result: H-2177, H-2182 and H-2184 passed. No card was lost that should have stayed. Two small new remarks at the end (R1, R2), neither loses data. Presses were real touch events at 390 and real mouse events at 1440.

### H-2177, Filters sheet at 390

Each try: chip, number on Filters, count line and address checked 0.9 s after Show; the count was compared with the number on Show.

| Check | Lists | Result |
|---|---|---|
| Three filters in a row, each with its own Filters and Show | own Collection, Decks, Wishlist; friend's Collection, Decks, Wishlist | passed, 6 of 6 lists. All three stayed. On the friend's Decks the third choice was "All" (which changes nothing), so there it is two filters in a row |
| Filter 1 s after a search | the same six | passed, 6 of 6 |
| Filter after a sort | the same six | passed, 6 of 6; on the friend's lists twice each (0 and 1 s extra wait) |
| Filters pressed 21 to 137 ms after the last letter | the same six | passed, 6 of 6; text and filter both stayed, also on Decks |
| The same, sheet closed without Show | friend's Decks (Back, Escape), friend's Collection (Back) | passed, 3 of 3; the text stayed, no filter was added |
| Reload | all six | passed; filters, search and sort were still there |
| Back once (SEARCH-053: one Back leaves the page) | own three, friend's three | passed; the page before (Friends) showed, with no filter in its address |
| Back while the sheet is open | own Collection, Decks | passed, 2 of 2; only the sheet closed, the filters stayed |

**Friend's Collection and Wishlist, the exact steps, 5 fresh loads each.** Loaded address always empty; after Back always Friends.

| List | Wait set / measured (ms) | 150 ms still running when Filters was pressed | Address at the press | Address with the sheet open | Address after Show | Filter kept |
|---|---|---|---|---|---|---|
| Collection | 0 / 26 | yes | empty | q=Gambit | q=Gambit, cat=unit | yes |
| Collection | 100 / 126 | yes | empty | q=Gambit | q=Gambit, cat=unit | yes |
| Collection | 500 / 526 | no | q=Gambit | q=Gambit | q=Gambit, cat=unit | yes |
| Collection | 1000 / 1027 | no | q=Gambit | q=Gambit | q=Gambit, cat=unit | yes |
| Collection | 5000 / 5029 | no | q=Gambit | q=Gambit | q=Gambit, cat=unit | yes |
| Wishlist | 0 / 25 | yes | empty | q=Warden | q=Warden, cat=unit | yes |
| Wishlist | 100 / 137 | yes | empty | q=Warden | q=Warden, cat=unit | yes |
| Wishlist | 500 / 524 | no | q=Warden | q=Warden | q=Warden, cat=unit | yes |
| Wishlist | 1000 / 1027 | no | q=Warden | q=Warden | q=Warden, cat=unit | yes |
| Wishlist | 5000 / 5027 | no | q=Warden | q=Warden | q=Warden, cat=unit | yes |
| Collection, sort in place of the search | 0 and 1000 extra | no text typed | sort=name | not read | sort=name, cat=unit | yes, 2 of 2 |
| Wishlist, sort in place of the search | 0 and 1000 extra | no text typed | sort=name | not read | sort=name, cat=unit | yes, 2 of 2 |

An earlier round with the same ten waits, without reading the address at the press, also kept the filter 10 of 10. This shows that the build is right now; it does not explain why the sweep saw a loss on a2915d2c, which was not run again. The friend's wishlist had only 2 cards.

### H-2182, Select all

Large test data, 1,667 cards. Numbers are the same at 390 and 1440.

| Check | 390 | 1440 | What was seen |
|---|---|---|---|
| Search on | passed | passed | 510 tiles, 1,275 copies; the same as counted in the database |
| Filter on | passed | passed | 4,961 tiles, 12,402 copies |
| Search and filter | passed | passed | 501 tiles, 1,254 copies |
| In a folder | passed | passed | 3 tiles, 6 copies (all the folder has) |
| In decks | passed | passed | 134 tiles, 317 copies (all of the place) |
| Card Inbox | passed | passed | 4,875 tiles, 12,178 copies |
| Deselect all | passed | passed | 0 selected in every place |
| Filter added after Select all | passed | passed | 510 became 501; hidden tiles are deselected |
| Search changed after Select all | passed | passed | 5,002 became 465 |
| Filter, then search taken off | passed | passed | stays 501; nothing is added; the button reads Select all again |
| No match | passed | passed | Select all, not disabled, a press selects nothing |
| Double press, 130, 250, 130 ms | passed, 3 of 3 on and 3 of 3 off | passed, 3 of 3 on and 3 of 3 off | The other word of the same button lay under the second press. One press about 1 s later worked |
| Keyboard | passed | passed | Enter, Space, and Enter twice; focus stays on the button |
| Selection bar fits | passed at 390 and 320, light and dark | looked at, dark | Nothing cut, overlapping or outside. At 320 Move to… and Delete go to a third row |
| Hide, and show again | passed | passed | 170 cards hidden, then 0 hidden, read in the database |
| Move to a folder, then Undo | passed | passed | 1,264 copies moved, 11 in locked decks stayed. After Undo no place differs from before, compared copy by copy in the database. The state between Move and Undo was read in the database at 390 only |
| Delete, question, cancel | passed | passed | Asks for 1,264 copies, focus on Cancel. Enter (after 130 ms) and Cancel (after 250 ms) keep all 510 selected. A double press on Delete leaves the question open, 2 of 2 per size; nothing pressable lay under the second press |
| Delete for real, once | passed | not tested | Account B, search "Recruit", Select all: 75 copies selected, 42 of them in locked decks. "Delete 33 copies?", then 376 copies became 343. In the database only Recruit cards changed; both locked decks are the same. Same after a reload |

### H-2184, double press on Hide from friends

| Where | 390 | 1440 | Under the second press |
|---|---|---|---|
| Selection bar, one card | passed, 3 of 3 (130, 250, 130 ms) | passed, 3 of 3 | Show to friends (would have undone it) |
| Selection bar after Select all, 170 cards | passed, 3 of 3 | passed, 3 of 3 | Show to friends. The database had 170 hidden |
| Selection bar, double press on Show to friends after Select all | passed, 3 of 3 | passed, 3 of 3 | Hide from friends |
| Card details, near the button's lower edge | passed, 4 of 4 | passed, 3 of 3, see right | 390: Show to friends. 1440: only the text "Hidden from friends." |
| Card details, middle or top of the button | passed, 5 of 5 | passed, 1 of 1, see right | Plain text only |

One press later worked after every try. In details the button moves down 29 px at 390 and 55 px at 1440. At 1440 no place was found where something pressable lies under the second press, so those 4 tries show that the card stays hidden, not that a press underneath is stopped.

### New remarks

| # | Sev | Where | What | Default |
|---|---|---|---|---|
| R1 | P3 | Collection, Select mode, 1440, keyboard | Select cards, open the Type menu, press Escape once: the menu closes and Select mode ends too, so the whole selection is gone (2 of 2, fresh loads). A press outside the menu keeps the selection. Older than 0.0.10: the same line of code is in a2915d2c. It hurts more now that Select all and filters are used together | Escape closes only the menu while one is open |
| R2 | P3 | Selection bar and delete question, both sizes | Large numbers have no comma ("12501 copies", "Delete 1264 copies?"), while the count line, the Move button and the notice write "1,264". Select all makes such numbers common | Write them with the comma |

Also seen: after confirming a Move, the console logged "AbortError: Transition was skipped" once per Move (2 of 2). Nothing was wrong on the screen.

Not tested: a real Delete at 1440; large text; a real phone with its on-screen keyboard.

## Double presses

Result: no copy, tag, deck, friend, trade or gift was lost by a fast double press with finger or mouse. Every listed place that could be tried with something pressable under the second press passed. Four remarks (N1 to N4; rows H-2193, H-2191, H-2192, H-2191 in [[Sweep 2026-12-26]]), three of them about Enter or Space pressed twice; N4 can cost a second copy if the user answers the same question twice.

How: real touch events at 390, real mouse events elsewhere, twice at the same point. A listener in the page recorded the true time between the presses (131 to 150 ms for "130", 252 to 269 ms for "250"), what lay under the second press, and whether that press got through. "Pressable" means that a button, link, field or the area beside a dialog (which closes it) lay there. "Proves nothing" means only text or empty page lay there. Saved data was read in the emulator database after each group.

### Group 1, loss of data: nothing was lost

| Check | Sizes | Tries with something pressable under the second press | What lay there | Result |
|---|---|---|---|---|
| H-2126, Delete from collection… in a card's details | 1366 x 650, 1366 x 700, 1280 x 720 | 7 of 7 | the question's Delete | passed. Still 5 copies |
| the same | 390 | 2 of 2 | More copies | passed. The question's own Delete, pressed twice at 250 ms over Next card, removed one copy, not two; Undo brought it back |
| the same | 1366 x 768, 1536 x 730 | 0 of 6 | text of the question | question stays; proves nothing |
| H-2127, Delete of a tag, five tags | 1440 x 900 | 11 of 15 | the question's Delete tag (2), beside the dialog (9) | passed. All five tags were still there |
| the same | 390 | 2 of 6 | beside the dialog | passed; the other 4 prove nothing |
| H-2137, Delete in the deck menu | 1440 x 900 | 4 of 4 | the question's Delete (2), beside the dialog (2) | passed. The deck is still there |
| the same | 1366 x 650, 700, 768 and 390 | 8 of 8 | beside the dialog | passed |
| H-2143, Remove friend, second column | 1440 x 760 | 4 of 4 | the question's Remove (2), beside the dialog (2) | passed. Both friends still there |
| the same, other sizes and first column | 1440 x 900, 1366 x 650, 1366 x 768, 390 | 10 of 14 | beside the dialog | passed; the 4 in the first column at 1440 prove nothing |
| H-2143, Cancel trade, second column, button at half height | 1440 x 900 | 2 of 2 | the question's Cancel trade | passed. The trade still waits |
| the same, first column and other sizes | 1440 x 900, 1366 x 650, 1366 x 768, 390 | 14 of 14 | beside the dialog | passed |

### H-2137, H-2139, H-2143, H-2151: the other places

| Place | 390 | Desktop |
|---|---|---|
| Lock | passed, 2 of 2, beside the dialog | passed, 4 of 4 (1440, 1366 x 650), beside the dialog |
| Lock in (question) | passed, 2 of 2; at 250 ms the account tab lay there | locked once; proves nothing (4) |
| Unlock | passed, 2 of 2, Lock deck lay there | passed, 4 of 4, same |
| Delete deck (question) | passed, 2 of 2; at 250 ms the account tab | deleted once; proves nothing (1) |
| Rename opens; Save | opens: proves nothing (2). Save: passed, 2 of 2, beside the dialog | opens: passed, 2 of 2. Save: passed, 1 of 1, the other proves nothing |
| Hide from friends in the deck menu | passed, 2 of 2, Edit cards lay there | done once each; proves nothing (2) |
| Duplicate | one copy each, 2; proves nothing | one copy each, 2; proves nothing |
| I own this deck; Add n copies | opens: a switched-off button lay there. Add: passed, 1 of 1, Friends lay there at 250 ms; added once, Undo complete | opens: passed, 2 of 2. Add: added once, 2 of 2; proves nothing |
| Fill with free copies | passed, 2 of 2, a card lay there | filled once, 2; proves nothing |
| Add missing cards to wishlist | passed, 2 of 2, the same button. Undo stays, tried at 130 ms | passed, 2 of 2 |
| Version history, New deck from this (H-2139) | list: one deck for each double press, by the deck count (2). Sheet: passed, 1 of 1, Friends lay there | passed, 1 of 1, the same button lay there. Before that, 2 more by the deck count |
| Restore; its question | opens: proves nothing (2). Question: passed, 2 of 2; at 250 ms the account tab | opens: passed, 4 of 4 (1440, 1366 x 650). Question: restored once, 2; proves nothing |
| Test draw opens; Close | opens: proves nothing (2). Close: passed, 2 of 2; at 250 ms Collection | opens: passed, 2 of 2 at 1440; 1366 x 650 proves nothing |
| Card details, X | passed, 2 of 2; at 250 ms the theme button | not tested |
| Filters, Show n decks | passed, 2 of 2; at 250 ms Friends | no such button |
| Add deck; New deck in its sheet | passed, 4 of 4 and 2 of 2; New deck, Import deck and a deck lay there | not tested |
| Import deck, Continue; Save deck | passed, 2 of 2 each. Save deck lay under Continue; no deck was saved without its review | passed, 2 of 2 each |
| Guide: Start over, Discard, another Legend | passed, 6 of 6 | passed, 6 of 6 |
| Their questions | Start over: passed, 1 of 1, Friends lay there. Discard: proves nothing | not tested |
| Full editor, Discard; its question | passed, 2 of 2; question: proves nothing | passed, 2 of 2; question: proves nothing |
| Accept trade, Decline (open the question) | question stays, 4; proves nothing | passed, 6 of 6 (1440, 1366 x 650) |
| Accept, Decline, Cancel trade, Remove (questions) | passed, 4 of 4 at 250 ms, a tab lay there; each done once | Decline: once; proves nothing. Others not tested |
| Counter | passed, 2 of 2 at 330 and 390 ms, "sends nothing (a gift)" lay there and stayed off. At 130 and 250 ms the page was still empty | passed, 2 of 2 at 330 and 390 ms, a card lay there |
| Review trade | proves nothing (2) | passed, 2 of 2 |
| Show older trades | passed, 2 of 2, a trade lay there | passed, 2 of 2 |
| Add to my decks (H-2151) | one deck each, 2; proves nothing | passed, 2 of 2, Trade with the friend lay there; one deck each |
| Your Displayed Cards (H-2151) | passed, 2 of 2, Search lay there | passed, 4 of 4 (1440, 1366 x 650) |
| Send request, Cancel request | sent once | once each |
| Wishlist, Add cards opens; X | opens: 1 of 2 with something pressable. X: passed, the theme button lay there | opens: passed, 2 of 2 |

A second press about 1 s later worked: a tag was deleted, a deck was deleted, the gift box was ticked, a card opened. Once, right after a keyboard test, the question for a tag still stood after the second press; what lay under it was not recorded, and the same steps worked when repeated.

Enter twice, 130 ms apart: the tag question stays; at 390 card Delete and Cancel trade are cancelled. No data changed. Space twice: the same for the tag and Cancel trade. See N2 and N3.

### H-2122, H-2123, H-2124, H-2128, H-2131, H-2132

| Place | 390 | 1440 x 900 |
|---|---|---|
| H-2122, Set checklist and Search for a card, Add, card a deck is short of | passed, 4 of 4, Add and fill decks lay there; the question stays, nothing added | passed, 4 of 4, same |
| H-2122, Paste: Continue, then Add cards | passed, 4 of 4, Add cards and Add and fill decks lay there | passed, 4 of 4, beside the dialog and Add and fill decks |
| H-2122, scanner, Add 2 copies | passed, 2 of 2, Add cards lay there; the review stays, nothing added | passed, 2 of 2, beside the dialog; the review stays |
| H-2123, Add for a card no deck needs, checklist and search | passed, 4 of 4; the account tab lay there 3 times. One copy each | one copy each, 3; passed 2 of 2 with something pressable |
| Scanner review, Add cards | passed, 1 of 1; two copies added once | added once; proves nothing |
| H-2124, Add, then X after 30, 300 or 500 ms | passed, 5 of 5 (checklist 3, search 2), Undo lay there; the add stays | not listed as faulty |
| H-2128, Filters, Show n cards | passed, 2 of 2; at 250 ms Friends | no such button |
| Create folder; Edit folder, Save | passed, 1 of 1 (the other proves nothing) and 2 of 2; at 250 ms the account tab | done once; proves nothing |
| Move n copies | passed, 2 of 2; at 250 ms Friends; moved once | moved once; proves nothing |
| Selection bar, question's Cancel and Delete | passed, 1 of 1 each at 250 ms, Wishlist and Friends lay there; five copies deleted once | Cancel: selection stays; proves nothing. Delete not tested |
| Delete folder (question) | passed, 2 of 2; at 250 ms Friends | not tested |
| Tags, Add to 2 cards | passed, 2 of 2; at 250 ms Friends | not tested |
| Delete tag (question) | passed, 1 of 1, Done lay there | not tested |
| Card details, X | passed, 2 of 2; at 250 ms the theme button, theme unchanged | proves nothing |
| Card details, X, with a notice showing | passed, 3 of 3; twice Undo lay there, the deletion stays. One press on Undo 1 s after X worked | not tested |
| H-2131, selection bar: Delete, Move to… | Delete, short list: passed, 2 of 2, beside the dialog. Move to…: proves nothing | passed, 2 of 2 each, beside the dialog |
| H-2131, folder menu: Rename, Delete folder | passed, 2 of 2 each | passed, 2 of 2 each |
| H-2132, Clear all; Hide from friends in the folder menu | passed, 2 of 2 each, a card lay there and stayed closed | done once; proves nothing |
| Remove from folder, card with 2 copies | the row "Remove how many?" stays open; proves nothing, 1 try | not tested with 2 copies |

One press about 1 s after Add answered "Fill your decks?" as it should. Enter twice on Add leaves that question open.

### Shell places

| Place | 390, 250 ms | 390, 130 ms | 1440 |
|---|---|---|---|
| Undo in a notice | passed, 3 of 3. The theme button lay there each time; for 2 of them the theme was compared and did not change | passed, 1 of 1, Undo itself lay there | not tested |
| Sync now | passed, 2 of 2. A deck lay there and did not open | passed, 1 of 1, same | listed as fine |
| Sign out (question) | passed, 3 of 3. Sign in lay there; no sign-in dialog opened | passed, 1 of 1, beside the dialog | not tested |
| Choose a username, Not now (three new throwaway accounts) | passed, 2 of 2. Friends lay there; the page stayed | passed, 1 of 1, beside the dialog | not tested |
| Account button | passed, 1 of 1. The menu stays open | passed, 1 of 1 | passed, 1 of 1 at 250 ms |
| Sign in button | passed, 2 of 2. Close lay there; the dialog stays open | passed, 1 of 1 | passed, 2 of 2 |
| Account Information and Sign out in the menu | not listed as faulty | not listed as faulty | passed, 2 of 2 each |

A second press on the Account button 1 s later closed the menu, as it should. Enter twice on it opens the menu and syncs, because Sync now is the first item; no harm.

Wishlist, Remove from wishlist: passed at 390, 2 of 2, another card lay there and stayed closed; removed once, Undo works. At 1440 removed once; proves nothing.

### Gaps of the first part

| Gap | Result |
|---|---|
| Hide from friends in a card's details, mouse | Closed: passed. With the panel scrolled to its end, something pressable does lie there: a deck's link in "In decks" (6 tries) or Show to friends (2 tries). Sizes: 1440 x 900, 1440 x 700, 1366 x 768, 1366 x 650, 1280 x 720. 8 of 8 stayed hidden and opened no deck; 3 more tries prove nothing. The database had the card hidden after the last one. One press later showed it again |
| Delete from collection… in the selection bar after Select all | Closed: passed on desktop, 6 of 6 (1440 x 900, 1366 x 650, 1024 x 768). The area beside the dialog lay there, which would close the question; it stayed open, 342 copies still selected. The question's own Delete never lay there, measured at 9 window sizes from 620 to 1440 wide. At 390 x 844 and 390 x 664 only text lay there: 4 tries, prove nothing |

### New remarks

| # | Sev | Where | What | Default |
|---|---|---|---|---|
| N1 | P3 | Full editor, Save, 390 and 1440 | Two presses 330 to 405 ms apart: the deck is saved, its page opens and the second press lands there: the deck menu opens (390, 2 of 2) or Deck stats (1440, 2 of 2). At 250 ms the page is still empty. Nothing is lost | Use the rule Counter has for a page that opens |
| N2 | P3 | Trade, Accept trade and Decline, keyboard | Enter twice, 130 ms apart: the question opens twice, one on top of the other (Accept 3 of 3 fresh loads, Decline 1 of 1). At 250 ms the second Enter presses Cancel. After Accept in the first one the second still stands; accepting there too did nothing more, the trade was accepted once | Open the question only once |
| N3 | P3 | Deck menu, Delete, keyboard | Enter twice, 130 ms apart: the question opens, and the deck menu opens again as well (3 of 3). Nothing is deleted | Ignore the second key press while the question opens |
| N4 | P2 | Collection at 1440, keyboard: Delete from collection… in a card's details and in the selection bar | Enter twice, 60 or 130 ms apart: the question opens twice, one on top of the other (details 2 of 2, bar 2 of 2, once with Space). After Delete the same question still stands there, as if nothing had happened. Pressing Delete again in a card's details deletes a second copy (2 of 2, 17 to 15 and 15 to 13 in the database); the notice offers one Undo, and it brings back only the second copy (tried again later: 13 to 11, Undo, 12, and 12 to 10, Undo, 11). In the bar the second Delete did nothing more. Not at 390: there the second Enter pressed Cancel, 2 of 2. Nothing is deleted without an answer | Open a question only once; goes with N2 |

**Memory:** the browser was closed at about 1 GB in one tab. Account R (739 real cards, 17 decks), `/collection`, 390 x 844 with touch, in a loop that opened Set checklist and Search for a card in turn and pressed Add twice. The same tab had been open since the start, for accounts R, B and R again: about 45 page-code calls, several hundred presses and very roughly 240 full page loads (estimated from the console log, not counted). Mine and able to hold memory: one CDP session, never closed; two small scripts added to every page load; a list of presses in the page, emptied before each try; about 20 screenshots, written to files. The browser tool also keeps its own list of requests (numbers above 24,000), outside the page as far as I know. No request interception, no recordings, no copies of state in the page. The tab's memory was not measured along the way, so this does not show whether the app or the test holds it. Free memory of the PC went from 4.1 GB at the start to 3.1 GB in the Friends part.

After that the browser was closed and opened again after each group; the page's own script memory then read 38 to 103 MB at the end of each step, and free memory of the PC stayed between 2.5 and 4.2 GB.

Whether N1 to N4 are new in 0.0.10 is not known; an older build was not run.

Not tested: a real phone; large text; places marked "not tested" or "proves nothing" above. The first try to send a counter-offer waited about 20 s, because the emulator had to start that function; the offer was the same as the trade and was refused, so a sent counter-offer was not tried.

Changed in the test accounts: R lost a few cards, has three tags, one folder and several extra decks; B has four more decks, fewer waiting trades and is friends with R again; three new accounts without a username.

## Other fixes

Result: all 29 fixes passed. No data was lost. Five small new remarks (M1 to M5), all P3; as rows H-2165 to H-2169 in [[Sweep 2026-12-26]]. Real touch events at 390 x 844 and real mouse events on desktop, at 1440 x 900 unless another size is named.

| H | Sizes | Result | What was seen |
|---|---|---|---|
| H-2133 | 390, 1440 x 900, 1366 x 650 | passed | 7 drags at 390 and 13 on desktop, both handles, 2 to 4 px per step at 40 to 60 ms and fast ones (4 to 6 steps, 16 ms). The handle never moved up or down (0 px in every sample) and stayed within half a stop of the pointer sideways (at most 12 px at 390, 9 px on desktop). 8 of these drags were the first ones, where the line about no price info goes: its space stays. The sheet did not scroll, also not with a slanted drag. Show, the no-price box and Escape worked afterwards |
| H-2134 | 390 x 844, 390 x 664, 1366 x 768, 1366 x 650, 1440 x 900, 1366 x 500, 1366 x 420 | passed | 2 cards per size (1 at 390 x 664). The whole row with its Remove button is in view and pressable. At 390 it ends 16 px above the Previous / Next bar. At 1366 x 650 and larger the row was in view without scrolling, so only 1366 x 500 and 1366 x 420 show the scrolling on desktop. Remove took one copy, 3 of 3; Undo pressed each time. See M1 |
| H-2110 | 390 and 1440 | passed | "Choose a Legend first." goes when a Legend is chosen (390). "3 copies is the limit." goes with Next (390). "Choose a new Chosen Champion." goes on the next step and in the full editor (1440, 1 of 1 each). It stays when the first Legend is chosen again, rightly: there is still no champion |
| H-2111 | 390, 1440 | passed | The list of the finding (40 cards with 3 Ahri, Alluring, no champion section). After the pick: Main Deck 39, champion 1, Legal in Standard. Also after another champion and back, and after Back and Continue (1440). The deck saved at 1440 has 2 in the Main Deck and 1 as champion |
| H-2112 | 390, 1440 | passed | Start over with Escape, Keep editing, Back; Discard with Escape, Keep editing: focus on Deck options, 5 of 5 at 390, 10 of 10 at 1440 (mouse and keys). Back on Discard's question also goes one guide step back or asks again; the code's test names that as intended, the deck stays |
| H-2113 | 1440, part at 390 | passed | Keys: last copy with the bin, focus on the next card, 2 of 2; menu, Remove from deck on the zone's last card: focus on the zone's heading. At 390 only one of two copies was taken off, focus stayed on the button |
| H-2114 | 1440 | passed | Panel open, My cards switched off and on, 4 cards: the point is exactly at the card's middle 12 of 12, in 2 cards after a column change. See M2 |
| H-2115 | 390 x 450 | passed | With the panel open Next is folded; Remove, Add and Card details lie free and Add and Remove work. Closed, Next has its words again at the top |
| H-2116 | 390, 1440 | passed | The heading below does not move (0 px) when Rename deck opens and closes; "Unsaved" stands beside the field and is not touched. Focus back on Deck options after Escape (390) |
| H-2120 | 390, 1440 | passed | "Runes 12" in the review |
| H-2125 | 390 | passed | Adaptatron and Mask of Foresight: the count buttons and Remove line stand under the name on both lines, in the same columns. Add 1 and Remove line work |
| H-2129 | 390, 1440 | passed | Card open, reload, card opened, Back closes it: 4 of 4 at 390, 2 of 2 at 1440. Focus on the tile, the search stays. See M3 |
| H-2130 | 390, 1440 | passed | In decks, Card Inbox and a folder (390), In decks and a folder (1440): "No cards match “zzzq”." with Clear search and Search Master collection. Clear search brings all cards back, focus in the search box, 5 of 5. With a filter too, Clear all takes the filter off and then Clear search is offered |
| H-2138 | 390 x 844, 390 x 664, 1366 x 650, 1440 x 900 | passed | 19 cards. Swipes on the bar with Cancel and Add, swipes and the wheel past the end of the cards, the wheel over the buttons: only the cards scroll, one scroll bar, the title and both buttons stay in place (0 px) |
| H-2140 | 390, 1440 | passed | Focus on the Missing heading after I own this deck, its Undo, Fill with free copies and its Undo: 6 of 6 at 390, 6 of 6 at 1440, partly with keys only. The adds were undone each time |
| H-2142 | 390 x 664, 390 x 600, 390 x 844 | passed | All four energies in view, nothing to scroll; the lowest ends 20 px above the buttons at every height. Pictures 134 px wide at 664, 156 px at 844. Also after a mulligan |
| H-2144 | 390, 1440 | passed | The finding's steps with one trade waiting: accepted from the friend's tile, no banner on Collection, also 4 s later and after a reload (390). At 1440 two trades from two friends: after both were answered no banner. See M5 |
| H-2145 | 390, 1440 | passed | 41 and 46 trades loaded at 390, 48 at 1440; the last one opened, Back: all still there, at the same place (0 px, 2 px at 1440), 3 of 3. A new visit through the tab starts with the newest 20 again |
| H-2146 | 390, 1440 | passed | After the last page focus is on the first added trade (the 42nd of 46, of 48), by touch, keys and mouse, 3 of 3. While more pages remain it stays on the button |
| H-2147 | 390, 1440 | passed | Offline, a page not opened yet: "You're offline." and the page stays, focus on the tab. 5 of 5 at 390 (Friends 2, Decks, Wishlist, Collection), 2 of 2 at 1440. Online again the tab opens the page. See M4 |
| H-2149 | 390, 1440 | passed | Hide from friends and Show to friends in card details: focus stays on the button, 8 of 8 at 390 (touch, Enter, Space), 4 of 4 at 1440; Tab goes on from there |
| H-2150 | 390, 1440 | passed | Friend's locked deck: tile and panel both "3 of 3 locked in" and "2 of 2 locked in", also in the sheet at 390. A friend's open deck still says "available", your own locked deck "locked in" (1440) |
| H-2152 | 390, 1440 | passed | Add cards, a filter and "zzzz", Clear all: focus in the search box, the text stays and Clear search is offered, 4 of 4 (press and Enter). The same in Search for a card (1440, 1 of 1) |
| H-2154 | 390 | passed | Previous onto the first card: focus on Next. Next onto the last card: focus on Previous. 4 of 4 (touch and Enter). Enter held on Next stops at the last card. On desktop the Wishlist has no Previous and Next |
| H-2158 | 390, 320, 820, 1440 | passed | A deck name of 80 characters shows in full under Needed for: 3 lines at 390, 4 at 320, 2 at 820; nothing cut, no sideways scroll |
| H-2159 | 390, 1440 | passed (small part) | What's new or Privacy notice from Home, account menu open, Back: Home shows, the menu is closed, focus on the account button, 3 of 3 at 390, 2 of 2 at 1440. It opens again normally (390). Back for every menu comes in 0.0.11 and was not tested |
| H-2160 | 390, 1440 | passed | From Home, offline after 3 and after 12 s: What's new and Privacy notice both open, 4 of 4 per size, no notice. Decks, not opened before, says "You're offline." (390, 2 of 2) |
| H-2161 | 390, 1440 | passed | "your tags: labels, colors and settings;"; "colour" is nowhere in the notice |
| H-2164 | 390, 1440 | passed | Set a new password pressed twice at one point, 130 or 250 ms apart: one email each, 3 of 3 per size, counted in the sign-in emulator. The same button lay under the second press and was switched off. Enter twice: one email (1440). One press about 3 s later sends one more, as it should. Focus stays on the button |

### New remarks

| # | Sev | Where | What | Default |
|---|---|---|---|---|
| M1 | P3 | Collection, a card in a folder, "Remove how many?", 390 and desktop | After Remove the card stays open but focus falls to the page body, 3 of 3. Age not known | Focus on Remove from folder, or the folder's heading |
| M2 | P3 | New deck, Main Deck, 1440 | With a card's panel open, changing the window's width (1440 to 1100 and back) leaves the point 21 to 65 px beside the card's middle, 2 of 2, also 1.8 s later. The next change in the list puts it right. Age not known | Measure again when the width changes |
| M3 | P3 | Collection, 390 and 1440 | After H-2129's steps (card open, reload, card opened, Back) the next Back does nothing that can be seen; the one after it leaves the page (followed to the end once at 390, the idle Back 6 of 6). The entry left by the reload is still in the history | Leave that entry out when the page loads |
| M4 | P3 | Any page, offline, 390 | "You're offline." from H-2147 stays until OK, also when the connection is back and other pages were opened, 5 of 5. On the phone it covers the top bar. New in 0.0.10 | Close it when the connection is back or a page opens |
| M5 | P3 | Trade banner, 390 and 1440 | Two trades wait, one is answered: the banner still says "You have 2 trades waiting for you.", while the Friends tab says 1. 2 of 2, right again after a reload (390). Age not known | Count again when a trade is answered |

Not tested: a real phone with its on-screen keyboard; H-2110's first two notices at 1440; H-2113 with a last copy at 390; H-2125, H-2142 and H-2154 on desktop (phone layouts); H-2115 only at 390 x 450.

Changed in the test accounts: R has two more imported decks, one of them with an 80-character name, an unsaved New deck and two Adaptatron fewer; B has those two and a few more closed trades. No trade of this part still waits.
