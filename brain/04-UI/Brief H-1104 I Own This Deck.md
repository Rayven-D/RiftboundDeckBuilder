---
title: Brief H-1104 - I own this deck
status: ready (2026-12-25). RJ approved only what is quoted in §0; everything else is "default, proposed". Where a spec and this brief disagree, the spec wins.
board: H-1104
source: "RJ 2026-12-25 (§0); [[Adding Cards Options]] option 5; [[Your Decks Ownership View]] OWN-051, OWN-111, OWN-143, OWN-152, OWN-161; [[Physical Copies and Folders]] COPY-030 to COPY-036; [[Collection Import]] IMP-048, IMP-072 to IMP-075; [[Dialog Conventions]]; [[Brief H-1101 Set Checklist]] §3 (the tile); code read, not run"
date: 2026-12-25
tags: [ui, brief, rj-requested, decks]
---

# Brief H-1104: I own this deck

> **Summary.**
> - One button, **I own this deck**, at the top of the Missing area, above the missing list, at every width. Not in the ⋮ menu.
> - It opens one review: a grid of card pictures with a count tag on each. **Add 32 copies** adds them to the collection and fills this deck in one write. Then the usual notice with **Undo**.
> - A card can be lowered, down to 0, never raised above what the deck lacks. Nobody has to touch anything if they own it all.
> - No "Fill your decks?" step. Other decks are not touched.
> - Reuses the plain dialog frame (a bottom sheet on phones) and the checklist's tile. No new tokens.

## 0. RJ's words (2026-12-25, chat)
Asked: '"I own this deck": on a deck, one tap adds the cards you're missing to your collection. My pick: only the missing copies, not the whole list.' RJ: **"your picks on both"**.

Everything below is *default, proposed*.

## 1. The button
**Place.** `shared/deck-detail/deck-missing.ts`, first thing in the block, before the list.
- **Phone and tablet (below 64rem):** inside the Show / Hide block, first row, full width at 40rem and below, content width above. The list can be 30 lines long, so a button under it would not be found.
- **Desktop (from 64rem, the 320 px panel):** first in the column under the "Missing" heading, above Copy missing list. Full panel width.
- **Look:** `matButton="filled"`, 44 px tall, icon `check_circle` 18 px, `--radius-control`. It is the only filled button in the area. Copy missing list and Add to wishlist stay outlined, Fill with free copies stays tonal and stays where it is.

**Why not the ⋮ menu:** that menu acts on the deck itself (copy, rename, delete). This acts on what is missing, so it belongs beside the missing cards. A second way in would also be a second thing to keep right.

**When it shows**

| State | Button |
|---|---|
| The deck lacks copies that no free copy covers | Shown |
| Nothing missing | Absent; "All cards available" as today |
| Free copies cover everything missing | Absent; Fill with free copies already does it |
| Locked or read-only deck | Absent, like Fill with free copies |
| Collection, folders or card data unreadable | Absent; the page's banner already says why |
| Guest (signed out, test data) | Absent, like Add to wishlist |
| Signed in with test data loaded | Shown; the press opens the same test data question as adding on Collection |

## 2. The review
Title "I own this deck", one line of text, the pictures, two buttons.

```
390 (bottom sheet)                1440 (dialog, large 40rem)
+-----------------------------+   +--------------------------------------------+
|            ----             |   | I own this deck                            |
| I own this deck             |   | These go into your collection and this     |
| These go into your          |   | deck. 6 free copies go in too.             |
| collection and this deck.   |   |                                            |
| 6 free copies go in too.    |   | [art ] [art ] [art ] [art ] [art ]         |
| [ art  ] [ art  ] [ art  ]  |   | [-  x3][-  x3][-  x2][-  x1][-  x3]        |
| [-   x3] [-   x3] [-   x2]  |   | Name   Name   Name   Name   Name           |
| Name     Name     Name      |   | [art ] [art ] [art ] [art ] [art ]         |
|          3 in other         |   | ...                       (this scrolls)   |
|          decks              |   |--------------------------------------------|
| ...        (this scrolls)   |   |                  Cancel  [ Add 32 copies ] |
|-----------------------------|   +--------------------------------------------+
|     Cancel  [Add 32 copies] |
+-----------------------------+
```

- **Frame:** `DialogShell`, `dialogConfig('large')`. On phones `AppDialog` makes it a sheet that fits its content, at most `--sheet-height`. Title and buttons stay put, the middle scrolls.
- **Text line:** `--font-size-sm`, `--color-text-muted`, `--space-3` below. The free copies sentence shows only when there are some.
- **Grid at 390:** 3 columns, gap `--space-2`, tile about 114 x 159 px plus text. **At 1440:** 5 columns, gap `--space-3`, tile about 109 x 152 px plus text.
- **Order:** the missing list's order (deck sections). One tile per card, also when it is missing in two sections; the counts add up.
- **Tile:** the checklist's tile ([[Brief H-1101 Set Checklist]] §3): green count tag at the bottom right, − at the bottom left. The **−** takes one off. Tapping the card puts one back, up to what the deck lacks. At 0 the picture is dimmed and the tag is a slate +.
- **Under the picture:** the full name (`--font-size-xs`, weight 600, wraps, never cut off). Then, only when true, one muted line: "3 in other decks" or "3 excluded from decks".
- **Picture:** the one the deck page shows for the card. No card number is shown, because a deck doesn't say which printing it uses (open question 1).
- **Long names:** wrap in the tile; the longest today, "Illaoi, Prophet of the Great Kraken", takes 3 lines at 114 px.
- **40 or more cards:** about 14 rows of 3 on a phone, 8 rows of 5 on desktop. Everything is listed; no "show more". Pictures load lazily.

**Why cards can be lowered.** Two common cases: someone owns all but one card, and someone already owns the card in another deck. Without −, the first person would add a card they don't have, and the second would count the same three cards twice. The "3 in other decks" line is there for the second.

## 3. Confirm, notice, Undo
- **Add 32 copies** writes the collection and the deck as one change. This deck takes its free copies and the added ones. Other short decks take nothing.
- The dialog closes and the notice reads "Added 32 copies of 14 cards." with **Undo**, 10 s, as after every add. Undo takes back both the copies and the fill.
- Wishlist counts go down as after any add. No new behaviour.
- Focus goes to the Missing heading (`tabindex="-1"`), because the button may be gone.

**States in the review**

| State | What shows |
|---|---|
| Saving | "Saving…" on the primary; both buttons disabled but still focusable; − and the cards do nothing; Escape, Back, swipe and scrim still close it and the save finishes (OWN-176 (b)) |
| Failed write | The dialog stays with every count; the existing save error above the buttons, `role="alert"`, icon `error`, `--color-danger` |
| All lowered to 0 | Primary disabled, "Add 0 copies" |
| Deck or collection changed meanwhile (sync, other tab) | Nothing is written; the grid shows the new counts with "Decks changed. Try again." and the `warning` icon |
| Cancel, Escape, Back, swipe, scrim | Closes, writes nothing, asks nothing; focus back on the button |
| Picture missing | The app's placeholder with the name |

## 4. Strings

| Where | Text | New? |
|---|---|---|
| Button, dialog title | I own this deck | new |
| Text line | These go into your collection and this deck. | new |
| Text line, free copies | 6 free copies go in too. / 1 free copy goes in too. | new |
| Under a card | 3 in other decks | new |
| Under a card | 3 excluded from decks | existing |
| Primary | Add 32 copies / Add 1 copy | existing |
| Way out | Cancel | existing |
| Saving | Saving… | existing |
| Changed | Decks changed. Try again. | existing |
| Notice | Added 32 copies of 14 cards. + Undo | existing |

## 5. Accessibility
- Order: title, text, then per card: the card button, its −, then Cancel, then the primary. Focus starts on the primary, so Enter confirms.
- Card button: "Add 1 Ion Arc" (`aria-disabled` at the most the deck lacks). −: "Remove 1 Ion Arc". The count is read with the name: "Ion Arc, 3 copies".
- Each change is announced politely, only the latest of quick taps: "Ion Arc: 2."
- − has a 44 x 44 px target. Tag text on green 4.7:1, on slate 16:1. A card at 0 shows a + as well as being dimmed, so colour is never the only sign.
- Reduced motion: no count bump, the sheet appears without sliding (global rule).
- 200 % text: names wrap, the grid keeps its columns, the buttons wrap.

## 6. Build notes
- The numbers exist: `autoFill(input, deckId)` in `core/copies/copies.ts` gives `shortBy` per card (what to add) and `taken` (free copies that go in).
- **The costly part:** `CollectionImport.commit` always plans the fill for every short deck, oldest first, and only for the added cards (`planImportFill`). This needs a fill plan for one deck that also takes free copies of cards that aren't added. Pass the deck to the commit rather than writing twice, so the one Undo still covers it.
- `listToImport` drops lines with no printing. For open question 1's pick the add goes in with a quantity and no printing.
- After a sync the review must plan again on confirm, as the fill step does (IMP-081 (e)).

## 7. Open questions
1. **Which printing do the added cards get?** **Answered, RJ 2026-12-25, after seeing the mockup pictures (relayed by the Session Orchestrator): "3)a"**, asked: ""I own this deck": a deck doesn't know which version of a card you own. How should the added cards be saved? A (my pick): as "Printing not specified", like a pasted deck list. B: as the normal printing, which is wrong if yours is an alternate art." A deck only knows the card's name. **My pick: "Printing not specified"**, the same as a deck list pasted into Paste. The other way is the base printing: neater in Collection, but it claims something the app doesn't know, and it is wrong for alternate art.
2. **Also put it in the ⋮ menu?** **My pick: no.**

## 8. Checks for the reviewer
1. 390 and 1440, both themes: the button is above the missing list and is the only filled one there; the panel does not scroll sideways.
2. The review matches §2; 40 or more cards scroll with title and buttons in place.
3. Lower one card, add: the collection and this deck gain exactly the shown copies; other short decks gain none; one Undo restores both.
4. Each row of the §1 table; a failed write keeps the counts.
5. Keyboard only, and with a screen reader: every card can be lowered and put back.
