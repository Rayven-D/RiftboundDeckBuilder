---
title: Brief H-1101 - Set checklist
status: ready (2026-12-25). RJ approved only what is quoted in §0; everything else is "default, proposed". Where a spec and this brief disagree, the spec wins.
board: H-1101
source: "RJ 2026-12-25 (§0); [[Adding Cards Options]] option 2; [[My Collection]] COLL-131 to COLL-134, COLL-135; [[Card Search and Filters]] SEARCH-065 to SEARCH-069; [[Collection Import]] IMP-081, IMP-082; [[Dialog Conventions]]; [[Collection Components]]; code read, not run"
date: 2026-12-25
tags: [ui, brief, rj-requested, collection]
---

# Brief H-1101: Set checklist

> **Summary.**
> - A fifth entry in the Collection Add menu, **Set checklist**. It opens straight on a set, no "pick a set" screen: the set is a menu at the top.
> - Every printing in number order as a grid of pictures. **Recommended direction A: tap the card to add one.** The tag on the card turns from + to ×1, and a − appears in the other corner.
> - Next to the set is a small **No.** box: type 131 and the list jumps to card 131. Enter adds it.
> - One footer row: **Show list** and **Add 12 copies**. Show list turns the grid into only the cards you tapped. That is the review; there is no extra step.
> - The list keeps its cards when you change set. Closing asks "Discard your list?" as Search for a card does.
> - Reuses the Add cards frame, the count tag, the list, the save, the fill step and the notice. New: the tile and the number box.

## 0. RJ's words (2026-12-25, chat)
Asked: 'Set checklist: pick a set, see every card in number order, and tap + or - on each. My pick: it only adds cards, it never lowers what you have.' RJ: **"your picks on both"**.

Everything below is *default, proposed*.

## 1. Way in
- `ADD_MENU_ITEMS`: Paste, Import, Search for a card, **Set checklist**, Scan cards. Icon `checklist` (already in `icon.ts`). Scan cards stays last, nearest the thumb.
- Same guards as Search for a card: not for guests, the test data question first, the card data error as a notice.
- Five pills need about 356 px above the bottom edge plus the tab bar. On a phone held sideways the top pill can leave the screen: let the stack scroll.

## 2. Two directions

| | **A. Tap the card (recommended)** | B. − n + bar under every card |
|---|---|---|
| Add | The whole card, 114 x 159 px | A 42 px button |
| Take back | − in the corner, only after the first tap | − always there, greyed out at 0 |
| Seen at once at 390 x 844 | about 10 cards | about 8 cards |
| Height of Unleashed (288) on a phone | about 18,000 px | about 22,600 px |
| Buttons on screen at rest | the cards | two more per card |

**A**, because this screen is hundreds of quick taps: the target is as big as it can be, the pictures stay the main thing, and a card you didn't touch has no controls but a small +. That + is what tells people they can tap. B is the safer read of "tap + or -" and needs no learning, but it puts nearly 600 buttons on Unleashed.

## 3. Direction A

```
390 x 844 (tall sheet)              1440 (dialog 64rem x 90vh)
+-------------------------------+   +--------------------------------------------------+
|             ----              |   | Set checklist                                 [x]|
| Set checklist              [x]|   | [ Origins       v ] [ No.    ]                   |
| [ Origins        v ] [ No.  ] |   |--------------------------------------------------|
|-------------------------------|   | [art ] [art ] [art ] [art ] [art ] [art ]        |
| [ art  ] [ art  ] [ art  ]    |   | [   +] [   +] [- x1] [- x2] [   +] [   +]        |
| [     +] [-  x2 ] [     +]    |   | 001    002    003    004    005    006           |
| 001      002      003         |   | Own 3                Own 1                       |
| Own 3                         |   | [art ] [art ] [art ] [art ] [art ] [art ]        |
| [ art  ] [ art  ] [ art  ]    |   | ...                              (this scrolls)  |
| ...            (this scrolls) |   |--------------------------------------------------|
|-------------------------------|   | Show list                      [ Add 12 copies ] |
| Show list   [ Add 12 copies ] |   +--------------------------------------------------+
+-------------------------------+
```

### Phone, 390
- **Frame:** `AddCardsShell` (`--sheet-height`, handle, title, Close 44 x 44).
- **Bar:** in the shell's `[addCardsTop]` slot, which doesn't scroll, so nothing has to stick. 60 px: set menu (fills the row) and No. box (112 px), both 44 px tall, gap `--space-2`, `--color-border-strong`, `--radius-control`. A 1 px `--color-border` line under it.
- **Grid:** 3 columns, gap `--space-2`, side padding `--space-4`. Only the grid scrolls. Every card of the set is in it, no Show more.
- **Footer:** one row, 73 px plus the safe area. Left: Show list (text button, 44 px). Right: Add 12 copies (filled, 48 px). No Close button here; the ✕ is enough.

### Desktop, 1440
- `addCardsDialogConfig(false)`: 64rem x 90vh, padding `--space-5`. Set menu 260 px, No. box 112 px, left-aligned.
- Grid as Add cards has it: `auto-fill, minmax(--tile-min, 1fr)`, gap `--space-4`, 6 columns of about 149 px. Hovering a card shows a 2 px `--color-accent` line inside its edge. Tablets use this layout too.

### The tile

| Part | At 0 | From 1 |
|---|---|---|
| Card | Tap adds 1 | Tap adds 1 |
| Tag, bottom right, 4 px in | **+** on slate `#1d2126` | **×2** on the green of the shared count tag |
| −, bottom left | absent | the same tag shape in slate, target 44 x 44 px |

- The tag is the shared count tag (`count-badge.ts`: slanted, white edge, 26 px tall on phones, 24 px on desktop), in its normal corner. The slate fill is the one new colour, the same in both themes like the green. White on it is 16:1.
- AA, ON, SIG, ULT and SP chips stay where they are everywhere: 4 px above the tag.
- **Under the picture, one line:** the number (`--font-size-sm`, weight 600, tabular figures: "007a", "301*", "T01") and, only when the user owns some, "Own 3" right after it, 6 px apart (`--font-size-xs`, `--color-text-muted`; not at the right edge, where it ran into the next card's number in the pictures). No name: it is on the card, and leaving it out shows more cards. Screen readers get it.
- **Own 3** counts what is in the collection now. The tag counts only this list. − stops at 0 of this list and never lowers the collection.
- **Stand-in pictures:** the existing muted line "Stand-in picture" under the number. **No picture:** the placeholder with the name.
- **Battlefields** lie sideways: shown whole inside the upright frame, as in Collection. Use the printing's `orientation`, not the card's type: two Unleashed tokens (Baron Pit T01, Brush T03) are sideways too.
- A tap plays the count tag's existing bump, 120 ms. None under reduced motion.
- At 99 the card is `aria-disabled` and the existing message is announced and shown on the picture's bottom edge.

### Set menu
- `mat-select` with the six Riot sets, newest first, each with its number of printings in muted text ("Origins 352").
- Opens on the set picked last (kept until sign-out), else the newest (Radiance).
- Changing set keeps the list, starts at the top and empties the No. box. The footer counts all sets. No question is asked.
- Special sets (such as Secret Garden) are left out; Search for a card finds them.

### No. box
- `inputmode="numeric"`, search icon, placeholder "No.".
- Typing jumps to the exact number after the search bar's usual 150 ms, with no scroll animation: its row lands at the top of the grid, above the phone keyboard, and the card gets a 3 px `--color-accent` ring. "131" goes to 131; 131a is right beside it. A keyboard with letters can type "7a" or "R01".
- **Enter adds 1 of the ringed card** and selects the text for the next number, so a stack of opened boosters is: 131, Enter, 45, Enter.
- Tapping the box selects what is in it. No such number: "No card 400 in this set." under the bar; the list stays where it is.

**Left out on purpose:** the shared search bar and its filters. They hide cards, and a binder has them all. Search for a card is the tool for names and filters.

## 4. Show list is the review
- **Show list** swaps the grid for only the tapped cards, from every set, in set and number order, with the same tiles. Here the line reads "OGN 007a" and the name is shown under it. The bar shows "Your list" and a chip "12 copies of 7 cards". The button becomes **Hide list** and goes back to the same place in the set.
- A card taken down to 0 stays with its + until the list is hidden, so a slip can be fixed.
- **No separate review step.** Everything here is an exact printing the user tapped, so there is nothing to match or correct, unlike a scan or a paste. Search for a card works the same way, and Undo is there for 10 s. The panel Search for a card uses for its list is too small here: it shows about 5 lines on a phone, and this list can hold a whole binder.
- Run 10's two ideas (H-1846) are answered in [[Brief H-1944 Place Row and Checklist]] §2 and §3, *default, proposed*: (a) pulling **Show list** out to the cards' edge, no; (b) a regular-weight name in Your list, yes.
- **Add 12 copies** saves as Search for a card does: the "Fill your decks?" step in this dialog when short decks would take copies, then "Added 12 copies of 7 cards." with Undo.

## 5. States

| State | What shows |
|---|---|
| Nothing tapped | Footer: "Tap a card to add it." in muted text, no buttons. Same height, so nothing moves on the first tap |
| Saving | "Saving…" on the primary; everything else does nothing |
| Failed write | The existing error above the footer row, `role="alert"`; the list is kept |
| Fill step | As in Search for a card; Back returns to the grid with every count |
| Close, Escape, Back, swipe down, scrim | Empty list: closes. Otherwise "Discard your list?" with Keep adding (focused) and Discard |
| Card data can't load | A notice; the dialog doesn't open |
| Offline | Works; cards whose pictures aren't cached show the placeholder |

## 6. Strings

| Where | Text | New? |
|---|---|---|
| Menu, title | Set checklist | new |
| Set menu label (spoken) | Set | new |
| Number box | No. (spoken: "Card number. Enter adds 1.") | new |
| Number box, not found | No card 400 in this set. | new |
| Empty footer | Tap a card to add it. | new |
| Under a card | Own 3 (spoken: "you own 3") | new |
| List heading | Your list | existing, now shown |
| List chip | 12 copies of 7 cards | existing |
| Footer | Show list / Hide list, Add 12 copies, Saving… | existing |
| Closing | Discard your list? / 12 copies of 7 cards won't be added. / Keep adding / Discard | existing |
| Limit | You can add up to 99 copies of one printing at once. | existing |
| Notice | Added 12 copies of 7 cards. + Undo | existing |

## 7. Accessibility
- The grid is a list named after the set ("Origins"). Card button: "Add 1 Ion Arc, OGN 012, alt art, you own 3". −: "Remove 1 Ion Arc, OGN 012". They are two buttons beside each other in the code, not one inside the other.
- Taps are announced as in Search for a card, only the latest of quick ones: "Ion Arc: 2 on your list."
- Focus starts in the No. box on desktop, on the sheet on phones (so the keyboard stays down). Tab goes: Close, set, No., cards, footer. Nobody has to tab through 352 cards: the No. box reaches any card, and Shift+Tab from Close goes to the footer.
- When − disappears at 0, focus moves to its card. Show list moves focus to "Your list"; Hide list back to Show list.
- + and ×2 differ by sign, not only by colour. The ring marks a match the No. box also announces: "Ion Arc, OGN 012."
- 200 % text: the number line wraps; the footer row wraps with the primary last. Forced colours: the tag falls back to a bordered box, as it does now.

## 8. Build notes
- **Reused:** `AddCardsShell` (its `[addCardsTop]` and footer), `add-list.ts` (list, 99, totals, `preparedFromList`), `CollectionImport.commit`, the fill step, `CardSheet` with its close question, `makePrintingComparator`, `CardArt`, `CountBadge`.
- **Not reused:** `AddCardsBody` (search bar, 60 cards at a time) and the "Add 1 / Remove 1" overlay of `AddCardsTile` (on touch the first tap only reveals it). Make a small new tile; the "I own this deck" review uses it too ([[Brief H-1104 I Own This Deck]]).
- **The costly part is 352 tiles.** `CollectionAddDialog` rebuilds every result on each tap; here a tap must change one tile only. Give rows `content-visibility: auto` with a reserved size, and leave room for the focus ring, which it clips. The jump needs every tile in the page.
- Pictures are Riot's full-size files; there is no smaller one. Keep them lazy, and don't preload when the set changes.
- `sets[].setOrder` is by set code, not by date. For "newest", use the latest `newUntil` among a set's printings.

## 9. Open questions
1. **Direction A or B?** **Answered, RJ 2026-12-25, after seeing the mockup pictures (relayed by the Session Orchestrator): "1) a"**, asked: "How do you add a card? A (my pick): tap the card. It shows ×1, and a − appears to take it back. More cards fit on the screen. B: a − 1 + bar under every card, always there."
2. **Does Enter in the No. box add a card, or only jump to it?** **Answered, RJ 2026-12-25, after seeing the mockup pictures (relayed by the Session Orchestrator): "2) a"**, asked: "Type 131 in the "No." box and the list jumps to card 131. Should Enter also add one copy? A (my pick): yes, that's fastest for a pile of boosters. B: no, it only jumps." It is the quickest way through a pile of boosters, and the card is on screen with its new count.
3. **Keep the list if the phone closes the tab halfway?** (Not now: its own row, H-1950.) Search for a card loses it. **My pick: yes, keep it on the device** until it is added or discarded, because a binder is a lot of taps. It costs one more saved item and a line in the privacy notice, so it can also come later.

## 10. Checks for the reviewer
1. 390 and 1440, both themes, against the mockup: bar, grid and footer as in §3; no sideways scroll.
2. 50 quick taps on a phone in Origins: every tap counts, no zoom, no delay you can see.
3. "131" then Enter: card 131 is ringed near the top and shows ×1; "400" shows the message.
4. Tap cards in two sets, Show list: all are there; take one to 0 and add it back; Hide list returns to the same place.
5. Add: the collection gains exactly those printings, nothing goes down; one Undo restores it.
6. Close by ✕, Escape, Back, swipe and scrim with a list: each asks first.
7. Baron Pit, a battlefield, a SIG and a ULT card look right.
8. Keyboard only and screen reader: §7.
