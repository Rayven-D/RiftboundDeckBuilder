---
tags: [loop, ui-sweep]
area: Deck editor and import
date: 2026-12-26
commit: 35310d6f (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Deck editor and import

## Covered
Quick sweep, 390 x 844 (touch) first, then 1440 x 900, account R (real cards), light theme; dark at 390 for the guide (Main Deck, Battlefields, Review) and the full editor; reduced motion on one step change; 390 x 450 (as if a keyboard were open); 200 % text on Main Deck. Routes: `/decks/new` (all six steps), `/decks/:id/edit` (guide and full editor), `?editor=full`, `?step=banana`, unknown deck id, Import deck on `/decks`. About 45 elements, about 90 scenarios. Probe: no sideways scroll, no unnamed control, no target under 44 px on the phone, one h1, no double ids.

**Decks left in account R** (for later areas):
- **"Sweep Ahri 40 needs copies"**: finished, 40 / 40, 3 battlefields, 12 runes, 3 sideboard cards, legal; 25 of 59 available, 34 copies missing. Edit cards opens the full editor.
- **"Sweep Jinx unfinished with a rather long name to see how it cuts off here"**: 13 of 40, no battlefields; 9 of 26 available. Edit cards opens the guide at Main Deck.
- **"Sweep Imported Ahri"**: imported, 40 / 40, legal, 10 of 56 available; its source text is `javascript:alert(1)` (shown as plain text, as the spec says).

## Must-checks
- **M1, Test draw when its file can't load: passed at 390 and 1440.** The file is `chunk-IH4COLYY.js` in this build. Blocked: "Couldn't load." with OK shows and no dialog opens. Unblocked and pressed again **without a reload: the dialog opens**, the browser asks for the file again. At 390 the same for an aborted request, a 404 answer and the browser offline; at 1440 for an aborted request. A reload was never needed. Only checked in Chromium 159, not in Safari or Firefox.
- **M2, Show all cards: passed at 390 and 1440.** From the true end of the Main Deck list the page goes to the top, My cards is off, has the focus and is fully visible below the step chain (390: chain ends at y 158, switch 160 to 204; 1440: 126, switch 128 to 172).
- **M3, Start over, then browser Back: passed at 390 and 1440.** Only the question closes; step (Main Deck) and deck (59 cards at 390, 2 of 40 at 1440) stay. Focus is lost afterwards, see finding 4.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | ux | `/decks/new` · 390, 1440 | Info notices in the guide | Press step 3 before a Legend is chosen, then choose a Legend, Next, choose a champion, Next. Also: press a card at 3 copies, then Next. Also: change the Legend (champion dropped), then open the full editor | UX judgement; SYNC-087 keeps an info notice until OK or until the page is left, and a step is not a page | "Choose a Legend first." still stands on Main Deck, long after a Legend was chosen; "3 copies is the limit." follows to Battlefields; "Choose a new Chosen Champion." follows into the full editor. On the phone it covers the top bar, and a two-line one also covers the top of the deck name. Default: a guide notice closes on a step change or when its reason is gone | editor-new-390-main.jpg, editor-new-390-battlefields-4th.jpg, editor-full-1440-new.jpg |
| 2 | none | withdrawn | `/decks` Import deck · 390, 1440 | Cancel, Escape, browser Back | Paste a list, press Escape, Cancel or browser Back | Closes at once, no question (DECK-102, decided by RJ on 2026-11-26) | As specified, so not a finding. The Coverage row that says it asks is wrong | editor-import-390-bad-review.jpg |
| 3 | P2 | ux | Import deck, review · 390 | "Pick the Chosen Champion." | Paste a list with sections, 40 cards under Main Deck with 3 Ahri, Alluring, no Champion section. Continue, pick Ahri, Alluring | UX judgement: naming a card that is already in the Main Deck should not add a copy; the guide moves one instead (DECK-157). DECK-034 only covers cards without a section | A fourth copy is added: "Main Deck: 41 of 40" and "4 copies ... the limit is 3 per name". The saved deck is not legal until one is taken out by hand. Default: take the copy from the Main Deck when the list has one there | editor-import-390-champion-picked.jpg |
| 4 | P2 | a11y | `/decks/new` · 1440 | Deck options: Start over, Discard | Open the menu, choose Start over (or Discard), then Escape, Keep editing or browser Back | Focus back on the Deck options button (WCAG 2.4.3; Rename deck and Escape in the menu do it) | Focus falls to the page body; the next Tab does not go on from the button. Same with the keyboard only, twice. The Legend question does return focus. Default: give the question the Deck options button as the place to return to | editor-M3-1440.jpg |
| 5 | P3 | a11y | `/decks/:id/edit` full editor · 1440 | Row's bin button; Remove from deck in the row menu | Remove the last copy of a card with the keyboard | Focus on something near, as the guide's deck list does (DECK-172 (d): the zone's heading) | Focus falls to the page body; Tab does go on with the next row, so only a screen reader loses the place. Default: focus the zone's heading | editor-full-1440-edited.jpg |
| 6 | P3 | layout | `/decks/new?step=main` · 1440 | Point of the card panel | Open a card's panel, press My cards or Show all cards so the card changes column | The point is toward the card's middle (DECK-169 (a)) | The point stays at the old column and points at another card (Arena Bar: point at x 722, card at x 357). Default: measure again when the list changes | editor-M2-1440.jpg |
| 7 | P3 | layout | `/decks/new?step=main` · 390 x 450 | Next over the card panel | In a very low window open the panel of a card | All of the panel above Next (DECK-169 (c)), without moving the card out of view | Both don't fit: Next covers the panel's − and +. Scrolling on clears it; at 844 high it never happens. Default: fold Next to its icon while a panel is open in a low window | editor-new-390x450-panel.jpg |
| 8 | P3 | layout | `/decks/new` · 390 | Rename deck | Deck options, Rename deck | No jump | The page moves down 10 px while the field is open and the field's ring touches "Unsaved". Default: keep the name line's height | editor-new-390-rename.jpg |
| 9 | P3 | ux | Import deck, review · 390 | Chosen Champion list | Open it with Ahri as Legend | UX judgement: the cards that fit the Legend first | About 185 champions in one alphabetical list; three fit. Nothing tells them apart. Default: the Legend's own champions first, the rest under a second heading | editor-import-390-champion-options.jpg |
| 10 | P3 | ux | `/decks/:id/edit` · 390 | Browser Back after Save | Decks, a deck, Edit cards, change, Save, browser Back | UX judgement: Back leaves the deck's page | The first Back shows the same deck page again, only the second goes to Decks. As DECK-165 (c) reads for the page it was opened from. Default: go back to the entry that is already there instead of adding one | none |
| 11 | P3 | ux | `/decks/new` · 1440 | Browser Back after Discard | Deck options, Discard, Discard changes, browser Back | UX judgement | Opens an empty New deck at the Legend step. Nothing is lost. Default: leave the step addresses behind as Save does | none |
| 12 | P3 | strings | Import deck, review · 390, 1440 | "Rune Pool 12" | Continue with a list | The same word as the rest of the app; the review shows the parser's label (DECK-099) | "Rune Pool" here, "Runes" in the guide and the editor. Default: "Runes" | editor-import-1440-review.jpg |
| 13 | P3 | runtime | `/decks/new` · 390, 1440 | Console | Choose a Legend, open the panel | No warnings | Angular warning NG0956 again and again (a list of one item is made anew on every change). No visible effect. Default: track that list by a key | none |

## Checked and fine (the riskiest first)
- **Floating Next** at 844 high: the last card row, its corner buttons, Show all cards, the price line and the footer all scroll clear on Main Deck and Battlefields; it folds on scrolling down and while the search is focused, unfolds on scrolling up, and stops above the footer. At 450 high with the search focused the last row also scrolls clear.
- **Card against corner:** 44 x 44 corner, at 200 % text two different targets still (95 px card, 44 px corner).
- **Panel on the first add:** the pressed card stays where it is; the rows below move down about 110 px.
- **Back and Forward** through the steps, Keep editing (twice), Escape on the question, Save, then Back (goes to Decks) and Forward (no step comes back).
- **Reload in the middle:** same step, same cards, "Earlier deck kept." with Start over.
- **Change of Legend:** "9 cards don't fit and will be removed.", Cancel focused, Escape and Back change nothing.
- **Deck sheet with 40 cards:** panel, move, remove to 0 (focus on the zone's heading), Card details on top; Escape closes details, panel, sheet in that order.
- **Endless list:** by touch, by wheel and with the keyboard (Show more cards puts the focus on the first new card); a new search starts at the top.
- **Full editor:** add, move, remove, Save, the question on Discard, on a tab and on browser Back. **Import:** empty, wrong list, real list, review, Save.

## Inventory additions
- Import deck · **correct a row:** Cancel, Escape and browser Back close at once, also with text (the "Discard your list?" question is only on Collection's Paste dialog).
- Import deck, review · "Pick the Chosen Champion." · a list with the champion already in the Main Deck; the champion is not in the list; Leave empty.
- Guide · info notices · after a step change; after the reason is gone; into the full editor.
- Guide · Deck options, Start over and Discard · where the focus goes after Escape, Keep editing and Back.
- Guide · card panel · My cards or a filter pressed while it is open.
- Full editor, phone · Add cards sheet · foot with "Main Deck 39 / 40", "59 cards" and Done.

## Could not test
- A real phone's keyboard, Safari and Firefox (M1 depends on the browser).
- Sign-out and change of account with a kept draft: later areas need R signed in; the emulator test new-deck-draft-h1829 covers it.
- Account A in the full editor: not opened. The card list there comes from the card data, not from the collection, and R's 1,091 cards were scrolled to 300.
- Conflict in two tabs, 200-deck limit, card or rules data not loaded, file upload in Import deck, "Ban soon", tablet widths: not run in this quick pass.

## For the App shell area
- At 390 with 200 % text (root font size) the bottom tab bar cuts "Wishlist" off behind the account tab and Friends is not visible (editor-guide-main-390-text200.jpg). Seen once, not checked further here.

## Good
- The guide is quick and clear: counts, "1 missing" and Max appear at once, nothing blocks.
- Next is filled only when a step is complete, and the chain says the same without colour.
- Review shows what is short in one look and lets an unfinished deck be saved.
- Test draw recovers from a failed load without a reload.
- Both themes hold up; nothing scrolls sideways at 390, also at 200 % text.

## IDs and board rows
Fixed before 0.0.10 on `loop/release-0.0.10-fixes` with the defaults above (decided by the orchestrator; *default, proposed*, no RJ words):

| ID | Report | Finding above |
|---|---|---|
| H-2110 | E1 | 1, guide notices outlive their reason |
| H-2111 | E2 | 3, import adds a 4th copy of the Chosen Champion |
| H-2112 | E3 | 4, focus after Start over and Discard |
| H-2113 | E4 | 5, focus after a card's last copy is removed |
| H-2114 | E5 | 6, point of the card panel |
| H-2115 | E6 | 7, Next over the panel in a low window |
| H-2116 | E7 | 8, Rename deck moves the page |
| H-2120 | E11 | 12, "Rune Pool" |

Rows for the board (the bookkeeper files them):

| ID | Pri | Owner | Status | Depends | From | Request | Accept | Tries | Link |
|---|---|---|---|---|---|---|---|---|---|
| H-2117 | P3 | spec-writer | todo |  | ui-sweep 2026-12-26 | Import deck, review: "Pick the Chosen Champion." lists about 185 champions in one alphabetical list, and nothing marks the few that fit the Legend. Default, proposed: the Legend's own champions first, the rest under a second heading. Then a builder row | The spec says the order and both headings; at 390 with Ahri as Legend her champions are the first options | 0 | [[07-Loop/UI Sweep/2026-12-26/Editor]] |
| H-2118 | P3 | spec-writer | todo |  | ui-sweep 2026-12-26 | Decks, a deck, Edit cards, change, Save, browser Back: the first Back shows the same deck page again, only the second leaves it (as DECK-165 (c) reads for the page it was opened from). Default, proposed: Save goes back to the deck page that is already in the history instead of adding one | DECK-165 (c) says it; after Save one Back lands on Decks, at 390 and 1440 | 0 | [[07-Loop/UI Sweep/2026-12-26/Editor]] |
| H-2119 | P3 | builder | todo |  | ui-sweep 2026-12-26 | New deck, Deck options, Discard, "Discard changes", then browser Back opens an empty New deck at the Legend step. Nothing is lost. Default, proposed: leave the step addresses behind, as Save does | After Discard, Back goes to the page before New deck, at 390 and 1440 | 0 | [[07-Loop/UI Sweep/2026-12-26/Editor]] |
| H-2121 | P3 | builder | todo |  | ui-sweep 2026-12-26 | New deck: Angular warns NG0956 again and again once a Legend is chosen or a card panel is open (a list of one item is made anew on every change). No visible effect. Default, proposed: track that list by a key | A walk through all six steps leaves no NG0956 in the console | 0 | [[07-Loop/UI Sweep/2026-12-26/Editor]] |
