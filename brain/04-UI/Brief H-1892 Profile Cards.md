---
title: Brief H-1892 - Your Displayed Cards
status: ready (2026-12-25). RJ decided the way in, the source and the default (§0); everything else is "default, proposed".
board: H-1892
source: "RJ 2026-12-25 (§0); [[Brief H-1883 Friends Pages]] §1.2 (the friend tile); [[Friends and Visibility]] SPEC-018; [[Collection Components]]; [[Card Search and Filters]] SEARCH-061, SEARCH-066 to SEARCH-069; shared/add-cards and pages/trades/trade-picker.ts (read, not run)"
date: 2026-12-25
tags: [ui, brief, rj-requested, friends]
---

# Brief H-1892: Your Displayed Cards

> **Summary.**
> - A **⋮ menu** in the Friends page header has the entry **Your Displayed Cards**. It opens a picker over the cards you own.
> - Your 1 to 3 cards stand at the top in order. Press a card below to add or remove it; press one at the top to move or remove it. No dragging. Save writes them.
> - Nothing picked: friends see your decks' Legends; no Legends: your initial.
> - The entry goes away only when the server refuses it, never because the network is slow or off.

## 0. What RJ decided
Verbatim, 2026-12-25, relayed by the Session Orchestrator, in this order:
- "i like it. since we're showing cards/decks now - allow each user to pick the 3 cards they want to show on thier "profile""
- "and users can choose up to 3. by default, it'll just show their initial (like Kai in the photo). the stack can have 1 to 3 cards, but no more than 3. The user can change their displayed card any time they want"
- "actually i lik that better. if they have no choices on the cards, just show their decks. and if they have no decks, just show the initial" (this replaces the default in the line above it)
- "only let them pick cards they own. on the friends screen, there will be a 3 dot menu where they can select "Your Displayed Cards" where they can select their cards they want to display from their colletion"

**Everything below is *default, proposed*.**

## 1. The way in
```
390                                      1440
Friends                 [👤+] [ ⋮ ]      Friends                          [👤+ Add friend] [ ⋮ ]
Your username: SweepA752e3  [⧉ Copy]     Your username: SweepA752e3  [⧉ Copy]
                ┌──────────────────────┐
                │ Your Displayed Cards │  <- exactly these words and capitals
                └──────────────────────┘
```
- **Where:** last in `.page-actions` (`friends-page.html:4`), on both tabs and at every width: a 44 × 44 `matIconButton` with `more_vert`, named "More actions" (as on a deck), `mat-menu` with `xPosition="before"`. At 390 Add friend (44) and ⋮ (44) fit beside the title.
- The entry opens the picker. When the picker closes, focus goes back to ⋮ (the menu item is gone by then).
- With no username there is no menu, as there is no Add friend. "Your username" with Copy stays as it is.
- **No tile of your own on the page.** It isn't needed in the picker either: the cards at the top are what friends see, in the same order, and a line says what they see when nothing is picked (§2.1).

## 2. The picker
```
390 (tall sheet)                              1440 (dialog 64rem x 90vh)
┌──────────────────────────────────────┐      ┌───────────────────────────────────────────────┐
│ Your Displayed Cards             [✕] │      │ Your Displayed Cards                      [✕] │
│ [▮1][▮2][╌3╌]                        │      │ [▮1][▮2][╌3╌]                                 │
├──────────────────────────────────────┤      ├───────────────────────────────────────────────┤
│ [⌕ Search         ] [Filters] [Sort] │      │ [⌕ Search    ] Domain Type Rarity ... Sort by │
│ 306 copies of 49 cards               │      │ 306 copies of 49 cards                        │
│ [▮ ✓] [▮  ] [▮  ]                    │      │ [▮ ✓][▮  ][▮ ✓][▮  ][▮  ][▮  ]                │
│ [▮  ] [▮  ] [▮ ✓]                    │      │ [▮  ][▮  ][▮  ][▮  ][▮  ][▮  ]                │
├──────────────────────────────────────┤      ├───────────────────────────────────────────────┤
│                     Cancel  [ Save ] │      │                              Cancel  [ Save ] │
└──────────────────────────────────────┘      └───────────────────────────────────────────────┘

The top row:  nothing picked                        1 picked           2 picked        3 picked
[╌1╌][╌2╌][╌3╌] No cards picked: friends   [▮1][╌2╌][╌3╌]   [▮1][▮2][╌3╌]   [▮1][▮2][▮3] Remove one
                see your decks.                                                          to add another.
How friends see it (H-1883 §1.2), first card at the left, on top:
3 picks ▮▯▯     2 picks ▮▯     1 pick ▮     no picks: Legends ▮▯▯     no picks, no Legend: the letter
```
**Reuse:**
- Frame: `AddCardsShell` with `footer`, `addCardsDialogConfig()`, `CardSheet`, opened as `trade-editor.ts:407` does. New file `pages/friends/displayed-cards-picker.ts`. The shell gets one new slot, `[addCardsTop]`, between the head and the scrolling body, so your cards stay in view.
- Search, filters, results: `AddCardsBody` fed as Collection feeds its bar: `searchItems`, `buildGroups` with host `'collection'` (Your tags included: these are your tags), `matchItems`, `sortTiles` with `SORTS` (Set & number, Name, Copies). No price filter, price sorts or place rail. No-match words come with the body.
- Tiles: `app-collection-tile` in its Select look: `[selecting]="true" [selected]="picked"`, `[ribbon]="true"`, `(open)` toggles. One press picks, one press removes, as in Collection's Select mode, so there is nothing to learn. Stand-in chip and ×N come with it.
- **One tile per printing you own:** build the view without foil and promo marks. Copies with no printing are left out: there is no exact card to show. Battlefields can be picked; two printings of one card too.
- **Hidden cards** are listed with their `visibility_off` mark and no check. Pressing one picks nothing; the top line reads "Hidden from friends". This also covers a card whose copies are all in hidden decks or folders (work it out with `buildFriendView()` from `shared/friend-view.ts` on your own records, so it always agrees with the server).

### 2.1 Your cards at the top
- Three places of 44 × 62, gap `--space-2`, `--radius-sm`, each with its number; padding as the head. Empty place: a dashed `--color-border-strong` box, not focusable.
- To their right (166 px at 390) one short text, `--font-size-sm`, muted, up to 3 lines, so the row never changes height: nothing picked: "No cards picked: friends see your decks." or, with no Legend to show, "No cards picked: friends see your initial."; at 3: "Remove one to add another."; else blank.
- **Pressing a filled place** opens a menu: **Move left**, **Move right**, **Remove**. A move swaps with the neighbor; at an end that item is disabled. It works by tap, mouse and keyboard, with no dragging.
- A new card takes the first empty place. Places don't close up until Save, so remove one, press another card, and it stands where the old one was.
- At 3, the other tiles are `aria-disabled` (a new input on the tile) and described by the text; pressing one changes nothing.
- **A saved card friends can't see now** keeps its place, dimmed, with `visibility_off`, and the reason as the menu's first line and in its name: "Hidden from friends" or "Not in your collection". It comes back for friends by itself when you show or own it again. Friends see only the others; with none left, your decks.

### 2.2 Save and changing later
- **Any time:** the entry is always in the menu, and the picker opens with your current cards in place. Removing all and saving goes back to your decks.
- **Save** (filled) writes all places at once; disabled until something changed. While it runs: "Saving…", `aria-busy`, nothing else can be pressed. Then the dialog closes with the notice "Cards saved.".
- **Cancel, ✕, Escape, Back, swipe down** close without saving and without a question: at most three presses are lost.
- **Failed:** the dialog stays with your cards; "Couldn't save. Try again." at the left of the footer, `--color-danger`, `error` icon, `role="alert"`; focus stays on Save. At 390 it takes its own line above the buttons.

## 3. States
| State | Menu entry | Picker |
|---|---|---|
| Your saved cards still loading | shown | three `skeleton-block` places; tiles and Save wait (`aria-disabled`) |
| Load failed (network, timeout, server error) | shown | banner "Couldn't load your cards." with **Try again** in the top row's place; tiles and Save `aria-disabled`, because a save would overwrite cards you can't see |
| Offline, cards known | shown | opens; you can look and arrange; Save `aria-disabled`, "You're offline." in the footer, `role="status"`; Save works again when you are back, and your changes are still there |
| Offline, cards not known | shown | as load failed, with "You're offline." and no button; loads by itself when back online |
| Refused (permission denied, only then) | **not shown**; it is the only entry, so no ⋮ either | not reachable. If only Save is refused: as a failed save |
| Your collection is empty | shown | the framed block "Your collection is empty" (Collection's words), no search bar, no Save, only Close. With saved cards that are gone: the top row and Save stay, so they can be removed |
| Collection still loading | shown | tile skeletons in the grid |
| Card data missing | shown | banner "Card data not loaded. Check your connection and reload the page." |

Read your saved cards when the Friends page opens, so a refusal is known before the menu is used. A refusal counts for that visit only: after the next load the entry is there once the server part is live.

## 4. Names, keyboard, themes
- The dialog is labeled by its title; focus on open as in every Add cards dialog. Tab order: ✕, places, search, filters, tiles, Cancel, Save.
- Place: "Card 1 of 3, Ion Arc (OGN-012)", `aria-haspopup="menu"`; the places are a list named "Your Displayed Cards". Tiles keep the Select name and checkbox role of the Collection tile.
- Said politely: "Added Ion Arc." (today's words), "Removed Ion Arc.", "Ion Arc is now card 2.". After a move, focus is on the same card's new place; after Remove in the menu, on the next filled place, else the search box; after a tile press it stays on the tile.
- Every target is 44 × 44 on touch. No motion beyond the shared dialog and `--dur-fast` fades, none under reduced motion. Both themes by the tokens above. Forced colors: places keep a `CanvasText` edge.

## 5. Strings
**RJ's:** "Your Displayed Cards" (menu entry and title).
**New, on screen:** "No cards picked: friends see your decks.", "No cards picked: friends see your initial.", "Remove one to add another.", "Move left", "Move right", "Not in your collection", "Cards saved.", "Couldn't load your cards.".
**New, heard only:** "Card 1 of 3, {card} ({printing})", "Removed {card}.", "{card} is now card 2.".
**Used again:** More actions, Remove, Cancel, Close, Save, Saving…, Hidden from friends, Your collection is empty, Couldn't save. Try again., You're offline., Try again.

## 6. Accept
At 390 and 1440, both themes: ⋮ sits beside Add friend on both tabs and opens the entry; picking 1, 2 and 3 cards shows that stack, in that order, on a friend's device after a refresh; picking none shows Legends, then the initial; adding, swapping, moving and removing work with keyboard only and with touch only; each row of §3 shows as written, and with the network cut the entry stays; hiding a picked card takes it off for friends and showing it brings it back.

## 7. Open choices for RJ
One: **also show the picked cards at the top of your page when a friend opens it?** Not now (pick): RJ just asked for a shorter top there. Easy to add later.
