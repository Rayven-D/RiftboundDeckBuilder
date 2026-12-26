---
tags: [loop, ui-sweep]
area: Collection, part 1 (adding cards)
date: 2026-12-26
commit: f4d3e058 (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Collection, adding cards

## Covered
Quick sweep of `/collection`, the Add menu and all five ways to add, 390 x 844 (touch) first, then 1440 x 900, account R (real cards), light theme. Dark theme with reduced motion at 390 for the scanner, Set checklist and Search for a card. Scanner with the fake camera and the real text reader. About 45 elements, about 80 scenarios. The full page probe was not run; button sizes were measured in the three add screens at 390 (dark). Console: no errors; only Angular's development warning NG0956, which the Editor note already has.

The collection went from 1,108 to 1,144 copies during the run, all from the adds below. "Sweep Ahri 40 needs copies" was not touched (25 held, unchanged). "Sweep Jinx unfinished ..." got 2 Fury Runes through finding 1 and now holds 11.

## Must-checks
**M7, adding works everywhere, no false error, nothing twice: passed at 390 and 1440 for the count.** No error notice was seen in any run. But a quick second press does something else the user did not ask for: findings 1, 2 and 3.

| Way | Size | Pressed twice (130 ms apart unless noted) | Closed right after pressing | After a reload |
|---|---|---|---|---|
| Set checklist | 390 | 1,116 to 1,117, 1,118, 1,119 (60, 150, 250 ms): one each | X lands on Undo, so the add is undone (finding 3) | same |
| Set checklist | 1440 | 1,135 to 1,136 | Escape: 1,136 to 1,137 | same |
| Search for a card | 390 | 1,120 to 1,122 (list of 2) | Escape: 1,122 to 1,123; X after 500 ms: undone (finding 3) | same |
| Search for a card | 1440 | 1,137 to 1,138 | Escape: 1,138 to 1,139 | same |
| Pasted list | 390 | 1,123 to 1,130 (list of 7) | not done with a pasted list; with a CSV file, which uses the same review, Escape: 1,130 to 1,133 | same |
| Pasted list | 1440 | 1,139 to 1,141 (list of 2, one foil) | Escape: 1,141 to 1,142 | same |
| Scanner review | 390 | 1,114 to 1,115 | Escape: 1,114 to 1,115 | same |
| Scanner review | 1440 | 1,133 to 1,135 (list of 2) | not tested | same |

The count of the card itself matched the total each time, foil and promo marks included. At the end the cloud copy was read once: 1144 copies, Wielder of Water 6 with one promo foil; this browser showed 1,144 and 6.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | ux | `/collection` · 390, 1440 | "Add N copies" (Set checklist, scanner), "Add cards" (paste review) | Put a card a deck is short of on the list. Press the Add button twice, 130 to 150 ms apart. For the scanner: any list | One press, one step: the second press does not answer a question the user has not seen. Scanner: "Import review first" (RJ, IMP-084 (a)) | The next step's button is in the same place and takes the second press. Set checklist at 390 and 1440, and paste at 390: "Fill your decks?" is answered with "Add and fill decks" and copies go into a deck. Scanner at 390 (mouse and real touch): the review is skipped and the cards are added. Scanner at 1440, and once at 390 with a faster double press: the review opens and closes again without a word, the list stays. Undo puts it back. Default: a new step ignores presses for the first 400 ms or so | colladd-checklist-390-doubletap.jpg, colladd-scan-390-doubletap.jpg |
| 2 | P2 | ux | `/collection` · 390 | "Add N copies" in Set checklist and Search for a card | Put a card no deck needs on the list, press Add twice (60, 150 and 250 ms apart) | UX judgement: the user stays on Collection and sees the new cards | The sheet is gone at the first press and the second one lands on the bottom bar: the app goes to Friends, or opens the account menu when pressed further right (real touch). The cards are added once. Default: the closing sheet keeps taking presses until it is gone, plus a short moment | colladd-checklist-390-doubletap-friends.jpg |
| 3 | P2 | ux | `/collection` · 390 | X of the sheet, and Undo of the notice | In Set checklist or Search for a card press Add, then X (at once, or 500 ms later) | SEARCH-078 (d): closing while saving still finishes the add | The sheet has already closed and the notice's Undo is where X was, so the press undoes the add ("Import undone."). Escape is fine. Default: the notice takes no presses for its first 600 ms or so | none |
| 4 | P3 | layout | `/collection` Search for a card · 390 | Show list, a line's count buttons | List Adaptatron and Mask of Foresight, Show list | The same layout on every line (UX judgement) | With the longer name the count buttons and "Remove line" drop below the name; on the shorter one they stand beside it, so the buttons don't line up. Default: on the phone always put them on their own row | colladd-search-390-list.jpg |

## Checked and fine
- **Scanner, one screen at 390 x 844:** top bar 0 to 56, message 56 to 104, guide box 163 to 628, Foil / Promo tab 648 to 688, strip with price 687 to 767, tray 779 to 844. Nothing overlaps, also with the stand-in line.
- **Same card again:** "Card already scanned. Adding an extra copy in 2 seconds." with Pause; the copy came about 2.1 s later; Pause stopped it and showed "When you're ready, click this". After 3 extra copies the question "Add Wielder of Water x3 to scanned list?" came; Escape did nothing, typing 5 and three presses on minus added exactly 2, a double press on Add added them once, focus went to Resume scanning.
- **Foil and Promo** ticked on one copy: its own row, foil price ($19.35 against $8.45), PROMO chip and the word "Foil"; both marks reached the collection.
- **"Not right?"** to the Alt Art printing, "None of these" on an added card, a mismatched card with search and Skip, "Scan anyway" offered, remove and Undo, close with a list (Keep adding), reload ("Earlier list kept (4 cards)."), Back from the review.
- **Camera refused** and **reader blocked:** clear message, Search instead and Try again; Try again works for both.
- **Set checklist:** Enter in the number box adds 1, "No card 999 in this set.", minus moves focus to the card, Hide list returns to the same place (3,718 px), a second set keeps the list, Back from the fill step keeps it, "Add without filling" fills nothing.
- **Search for a card:** 60 more cards at each end of the list (60 to 300), a new query shows its result.
- **Paste:** every bad line named with its reason, a near miss offered as best match, foil mark kept, Escape with text asks "Discard your list?". **Import:** a CSV with a foil line is read; a picture is refused with "photo.png can't be imported. Use a .txt, .csv or .xlsx file."

## Inventory additions
- Set checklist, Search for a card, Add dialog, scanner · final button pressed twice quickly (with and without a short deck), and X right after Add · 390 and 1440
- Search for a card · at 390 a first press on a card only shows "Add 1", the second adds; in Set checklist the first press adds (SEARCH-076 (d))

## Could not test
- Torch, choosing between cameras, chime, vibration, focus and real reading of foil cards: need a real phone.
- The empty number box in the "x3" question: my check read it too early, so whether Add is off is not known from this run.
- Replace your collection, the 99 limit, xlsx files, and saving while offline: not part of this quick run.
- Scanner review at 1440 closed right after Add: not done.

## Good
- The scanner keeps everything on one phone screen and says at each moment what it is doing.
- Undo after an import also takes the copies back out of the deck.
- Show list and Hide list keep the exact place in a long set.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2122 | C1 | 1, double press on Add answers the next step |
| H-2123 | C2 | 2, double press lands on the tab bar |
| H-2124 | C3 | 3, X after Add hits Undo (raised to P2) |
| H-2125 | C4 | 4, count buttons in Show list do not line up |
