---
title: Brief H-707 - Collection folders, places and moving copies (build H-723)
status: ready (final brief, 2026-11-29; behaviour is the specs' and RJ's, the visual design and anything marked "default, proposed" is ui-engineer's recommendation)
board: H-707 (brief), H-723 (build)
source: "[[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] §3 and 'RJ answers' parts 1 and 2 (RJ 2026-11-28, chat); [[Physical Copies and Folders]] SPEC-015 0.1.3 (COPY-001…026, 040…044, 070…076, 094, 104; pin-only 2026-11-30, H-742: COPY-021 and COPY-041 (b) now agree with this brief); [[My Collection]] SPEC-007 0.21 (COLL-101, 103, 111…119; the earlier pin "0.20.2" named a version that does not exist); [[Card Search and Filters]] SPEC-014 0.4.2 SEARCH-035 and SEARCH-038 (the "Excluded from decks" chip); draft [[Direction H-707 Collection Folders]]; [[Design Direction]]; [[Collection Components]]; [[Brief H-698 Card Dialog Mobile]]; [[Brief H-706 Search and Deck Editor]] (shared search, Part A)"
date: 2026-11-29
tags: [ui, brief, rj-requested, collection, folders]
---

# Brief H-707: Collection folders, places and moving copies

> **H-725 (RJ 2026-11-30, chat):** the place formerly "Not in a folder" is now the system folder **Card Inbox** (SPEC-015 COPY-009); the strings below are updated. The specs win over this note.

## Summary
- **Final build brief for H-723** (Collection places UI). Behaviour is SPEC-015 and SPEC-007 0.20.2; this brief fixes the layout, components, states, copy and checks.
- **Places, not filters.** Every physical copy is in exactly one place: **Card Inbox**, a **folder** (Binder, Box or Top loader) or a **deck** (RJ, ADR-0010 §3.3, §3.4). **Master collection** is everything, not a place (RJ §3.1). Collection gets a **location rail** on desktop and a **location button** on tablet and phone: Master collection · Card Inbox · In decks · each folder · New folder (COPY-075; "In decks" is RJ's, H-707 Q6).
- **Folder header** under the Collection H1: icon + name (H2), "84 copies of 61 cards", **Used for decks** / **Not used for decks** (icon + text) and ⋮ (Rename, Change icon, Use for decks, Delete folder) (COLL-113).
- **New folder dialog:** Name (1–40 characters, duplicates allowed with a warning), Icon as three radio tiles, and "Use cards in this folder for decks", **on** by default (RJ, H-707 Q3, Q8).
- **Card dialog:** in a folder it leads with "In this folder: n copies" and the actions **Move…**, **Remove from folder** and **Delete from collection** (RJ: both actions, H-709 part 1 #1). Then **"Where your copies are"** (RJ §3.9) and **"Decks that need this card"** (RJ, H-707 Q5).
- **Moving is physical** (RJ §3.3): the Move dialog picks printing, number and destination; decks show "needs n more"; locked decks are frozen.
- **Tag beats folder** (RJ §3.7): an excluded copy says "Not used for decks: tagged `<tag>`" in its row; a folder header counts them.
- **Deleting a folder** moves its copies to Card Inbox, with Undo (RJ, H-707 Q2).
- No new colour tokens, no new dependencies; the shared search from [[Brief H-706 Search and Deck Editor]] Part A runs **inside** the chosen place.

### Where the draft and the specs differ (specs win)
1. Draft §5/§7 used **"Delete from this folder"**; RJ and COPY-071…073: two separate actions, **Remove from folder** (copy stays owned, goes to Card Inbox) and **Delete from collection** (copy is gone).
2. Draft §4.1 listed every deck in the Move dialog's To list (locked ones disabled); COPY-021: only decks that **need** the card are listed, each "`<deck>` · needs `<m>` more"; locked and read-only decks are listed disabled only when they would otherwise appear.
3. Draft §2.1 had a Location filter via the shared search's More menu; SEARCH-035: the rail **is** the location, there is no Location filter group or chip.
4. Draft §5 said "Where your copies are" sits "before Could fit in"; COLL-117 renames that section **"Decks that need this card"** and keeps it after "Where your copies are", before Keywords.
5. Draft §1 icon table is kept as the glyph choice (default, proposed); the specs only name the three icon kinds.

## 1. Places and icons
| Place | Rail label | Glyph (Material Symbols, via `app-icon`) | Notes |
|---|---|---|---|
| Master collection | Master collection | `stacks` (the Collection tab icon) | default, no `in` in the URL |
| Card Inbox | Card Inbox | `inbox` | the remainder, never stored (COPY-003) |
| In decks | In decks | `playing_cards` (the Decks icon) | every copy any deck holds |
| Folder: Binder | folder name | `menu_book` | default, proposed |
| Folder: Box | folder name | `inventory_2` | default, proposed |
| Folder: Top loader | folder name | `crop_portrait` | default, proposed |
| A deck (in dialog rows) | deck name | `playing_cards` | links to the deck |
- Glyphs are our own Material Symbols, no product art. Wording: **copies** for physical cards, **cards** for distinct cards ("84 copies of 61 cards").

## 2. Layout
### 2.1 Desktop ≥ 64rem
```
Collection                                                         [⇩ Export CSV]
1,204 copies of 412 cards
┌ rail 14rem, sticky ──────┐ ┌ toolbar (shared search, H-706 Part A) ─────────────────┐
│ ▣ Master collection 1,204│ │ [⌕ Search by name ......]  [Select]  Sort [Set & no. ▾] │
│ ⊡ Card Inbox     300│ │ [Domain▾][Type▾][Rarity▾][Cost▾][Might▾][Set▾][Kw▾][More▾]│
│ ▤ In decks            124│ └─────────────────────────────────────────────────────────┘
│ FOLDERS                  │  📖 Main binder                                   [⋮]   (h2)
│ 📖 Main binder        612│  612 copies of 380 cards · ✓ Used for decks
│ 📦 Bulk box           160│  ┌────┐┌────┐┌────┐┌────┐┌────┐
│ ▯ Showcase  ⊘           8│  │ ×4 ││    ││ ×2 ││    ││ ×3 │   grid, one column fewer
│ [+ New folder]           │  └────┘└────┘└────┘└────┘└────┘
└──────────────────────────┘
```
- Grid `14rem minmax(0, 1fr)`, gap `--space-5`. The rail is a `nav` with `aria-label="Collection places"`, `position: sticky; top: calc(var(--header-height) + var(--space-3))`, own scroll when taller than the viewport.
- **Rail row** (44 px, `--radius-md`, a link `<a>` with `routerLink` + `queryParams`): icon 20 px · name (`--font-size-sm`, one line, ellipsis; full name in `title` and the accessible name) · count right-aligned (`--font-size-xs`, muted, `tabular-nums`). Active row: `aria-current="page"`, `--color-surface-raised` background, a 3 px `--color-accent` bar on the left edge and 600 weight (not colour alone). Hover: `--color-surface-raised` at 60 %.
- A folder **not used for decks** shows a 14 px `block` glyph after its name; the accessible name gains ", not used for decks" (COPY-075).
- "FOLDERS" is a small muted heading (`.eyebrow`), shown only when at least one folder exists.
- **New folder**: text button with `add` icon at the end. At 100 folders: `aria-disabled` with "You can have up to 100 folders." as helper text (COPY-016).
### 2.2 Tablet 40–64rem and phone ≤ 40rem
```
Collection                                       [⋯]
[📖 Main binder ▾]
612 copies of 380 cards · ✓ Used for decks
┌ sticky toolbar (search + Filters) ─────────────┐
```
- **Location button** under the H1: outlined, 44 px, icon + place name + `expand_more`, max width 100 %, name ellipsised. Accessible name "Place: Main binder" (default, proposed), `aria-haspopup`.
- Tablet: opens a `mat-menu` with the same rows as the rail (icon, name, count), a divider before folders, and **New folder** last. Phone: opens an H-698 sheet titled **"Show"** with the same rows (52 px each) and **New folder** at the bottom (COLL-112).
- Folder actions move to the page ⋯ menu (top right) while a folder is selected (Rename, Change icon, Use for decks, Delete folder). In Master, Card Inbox and In decks the ⋯ holds only Export CSV (as today).
### 2.3 URL and title
- `/collection` = Master; `?in=none`, `?in=decks`, `?in=<folderId>`; unknown id → Master + the COLL-062 notice. The search keys sit beside `in` and Clear all never removes it (SEARCH-035).
- Document title: "`<place>` · Collection · Rift Builder" (COLL-113). Changing place resets scroll to the top and moves focus to the place heading (H2), with no route animation beyond the existing `<main>` cross-fade.

## 3. Place header (COLL-113)
| Place | Header |
|---|---|
| Master collection | no H2; the existing count line under the H1 |
| Card Inbox | H2 "Card Inbox" + "300 copies of 210 cards" |
| In decks | H2 "In decks" + "124 copies of 80 cards" |
| Folder | H2 icon + name; line "612 copies of 380 cards · `check_circle` Used for decks" or "· `block` Not used for decks"; ⋮ (desktop) at the right of the H2 row, `aria-label="Folder actions for Main binder"` |
- **Tag line** (COPY-041 (b)), only in a deck-allowed folder holding excluded copies: muted, `info` icon, "3 copies here aren't used for decks because of a tag." + text button **Show** (narrows the grid to those copies; default, proposed: shows as a removable chip "Excluded from decks" in the chip row so the user can undo it like any filter).

## 4. New folder / Edit folder dialog (COPY-010…013)
```
New folder
Name   [ Trade binder                    ]   12 / 40
       You already have a folder called Trade binder.        ← only on a duplicate (warning, not error)
Icon   ┌────────┐ ┌────────┐ ┌────────┐
       │  📖 ✓  │ │   📦   │ │   ▯    │   96 × 88 radio tiles, icon over label
       │ Binder │ │  Box   │ │Top loader│
       └────────┘ └────────┘ └────────┘
[●━] Use cards in this folder for decks
     Decks can take free copies from this folder.
                                        [Cancel] [Create folder]
```
- Material dialog (phone: a tall sheet of the shared height, SPEC-005 OWN-163 (was full screen like Import deck, H-1300); default, proposed), width 28rem.
- **Name:** Material outlined field, autofocus, `maxlength="40"`, a character counter. Empty → **Create folder** `aria-disabled` with "Give the folder a name." A longer paste is cut to 40 with the polite status "Names can be up to 40 characters." Duplicate (case-insensitive) → the warning line above, muted text with a `warning` icon, never red (it isn't an error; Create stays enabled) (COPY-011).
- **Icon:** a `radiogroup` "Icon"; arrow keys move; Binder preselected (default, proposed). Selected tile: 2 px `--color-accent` border **and** a `check` corner mark; unselected: 1 px `--color-border-strong`. Tile 96 × 88, icon 32 px, label `--font-size-sm`.
- **Switch:** `mat-slide-toggle`, on by default (RJ). Help line under it follows the state: on "Decks can take free copies from this folder." / off "Decks won't use copies in this folder. Copies already in decks stay there." linked by `aria-describedby`.
- **Edit folder** (from Rename or Change icon) uses the same dialog titled "Edit folder" with **Save**; the "Use for decks" switch in ⋮ is a `menuitemcheckbox` that toggles at once with the notice "Main binder is now used for decks." / "Main binder is no longer used for decks." (default, proposed copy).
- After **Create folder**: the dialog closes, the rail gains the folder at the end (creation order, COPY-014), the app navigates to it (empty state, §8) and a success notice "Folder created." (default, proposed).

## 5. Delete folder (COPY-015)
- Confirm dialog: "Delete Trade binder? Its 84 copies move to Card Inbox." (empty: "Delete Trade binder?") · **Cancel** (default focus) · **Delete folder** (danger).
- After: navigate to **Card Inbox** (*default, proposed*; COPY-015 does not say where to go), notice "Folder deleted." with **Undo** (10 s, top). Undo restores the folder and moves back what is still in Card Inbox.

## 6. Tiles per place (COLL-115, COPY-076)
- **Master:** badge = all copies of the printing (as today); the old lock band becomes a **deck band** on the printing tile decks hold: `playing_cards` 14 px + "2 in Jinx Aggro" / "3 in 2 decks", same `--lock-scrim`, text `--font-size-xs` 600, one line with ellipsis (full names in the accessible name: ", 2 in Jinx Aggro").
- **Folder / Card Inbox:** badge counts copies **there**; no band. A printing with no copy in the place has no tile.
- **In decks:** badge counts copies in decks; the band names the deck(s).
- Tiles otherwise stay COLL-101 (image only, no name). Rename `app-lock-band` to `app-deck-band` (or add a variant) rather than a second component.

## 7. Card dialog (COLL-116, COLL-117, COPY-070…074)
Order of sections (desktop dialog and the H-698 phone sheet):
1. Art, ban label (unchanged).
2. Entry details line "OGN-012 · 3 copies" + set / number / rarity (unchanged).
3. **Place block** (new):
   - In a folder: "In this folder: 2 copies" (`--font-size-md` 600) for the opened printing; actions row: **Move…** (outlined) · **Remove from folder** (outlined) · **Delete from collection** (text, danger colour).
   - Card Inbox: "Card Inbox: 2 copies"; **Move…** · **Delete from collection**.
   - Master: no lead line; **Move…** · **Delete from collection…**.
   - In decks: **Move…** only.
   - Buttons 44 px, wrap on phones; nothing pinned to the sheet bottom.
4. "You own N across all printings" lines (COLL-104, unchanged).
5. **Where your copies are** (h3), always shown when at least one copy exists:
```
Where your copies are
⊡ Card Inbox                      1   [Move]
📖 Main binder                         2   [Move]
📦 Bulk box · OGN-012a Showcase        1   [Move]
   ⓘ Not used for decks: tagged Exclude from decks
🂠 Jinx Aggro                          2   🔒 Locked  ›
🂠 Kennen Tempo                        1   [Move]  ›
```
   - Order: Card Inbox, folders in creation order, then decks in Decks list order (COPY-070). One row per (place, copy key) when the card has several printings there; the printing label follows the name.
   - Row: 44 px min, icon 20 px, name `--font-size-sm`, count right-aligned `tabular-nums`, **Move** as a small text button (accessible name "Move copies from Main binder"). Deck rows: the name is a link to `/decks/:id` with a trailing `chevron_right` (H-698 S3 pattern for rows that leave the dialog); a locked deck shows `lock` + "Locked" text and no Move.
   - Excluded copies: a muted second line with `info` icon, "Not used for decks: tagged `<tag label>`" (COPY-041 (a)).
6. **Decks that need this card** (h3): rows "`<deck name>` · needs 2 more" linking to the deck; empty "None of your decks need more of this card." (COPY-074).
7. Keywords (unchanged, last).
- The old "Locked in" and "Could fit in" sections are removed.

## 8. Move dialog (COPY-020…023)
```
Move Ion Arc
From      Main binder · 2 copies                 ← fixed text when opened from a row; a select in Master
Printing  [OGN-012 · 2 copies ▾]                 ← only when From holds several printings of the card
Copies    [−] 1 [+]  of 2
To        ( ) ⊡ Card Inbox
          ( ) 📦 Bulk box
          ( ) ▯ Showcase  ⊘ not used for decks    ← still a valid destination; the note is information
          ( ) 🂠 Jinx Aggro · needs 1 more
          (–) 🂠 Kennen Tempo · Locked, complete   ← aria-disabled, reason as text (a locked deck is complete and never "needs", COPY-074; it is listed only if it holds the card)
                                         [Cancel] [Move 1 copy]
```
- Material dialog (phone: H-698 sheet with the action buttons in a sticky footer), width 30rem.
- **To** is a `radiogroup` "Move to", 44 px rows; disabled rows keep their reason as visible text ("Locked", "Read-only", "Tagged Exclude from decks", and the From place itself reads "Here now") (COPY-021, COPY-042). Decks that don't need the card are not listed.
- The stepper max follows the From count and, when a deck is chosen, its missing count; when the cap drops below the current value the value clamps and a polite status says "Jinx Aggro needs 1, so 1 copy will move." (default, proposed).
- Primary button names the result: "Move 1 copy" / "Move 3 copies"; `aria-disabled` until a destination is chosen.
- **Notice:** "Moved 1 copy of Ion Arc to Bulk box." with **Undo** (10 s, top); out of a deck adds " Jinx Aggro is now 1 copy short." (COPY-023).

## 9. Remove from folder and Delete from collection
- **Remove from folder** (COPY-072): no confirmation. With n > 1 copies of that printing there, it first shows a small inline stepper popover "Remove how many? [−] 1 [+] of 2 · [Remove]" (default, proposed: a `mat-menu`-anchored panel, not a dialog). Notice "Moved 1 copy of Ion Arc to Card Inbox." with Undo.
- **Delete from collection** (COPY-073): confirmation dialog "Delete 1 copy of Ion Arc from your collection?" with a stepper when n > 1, **Cancel** (default focus) / **Delete** (danger). From Master it also shows **From** (a select of Card Inbox and folders holding that printing, never decks; COPY-066). Notice "Deleted 1 copy of Ion Arc." with Undo (10 s).
- The two labels are always distinct and the danger colour is only on Delete, so no one deletes a card by tidying a binder.

## 10. Select and Move to… (COLL-118, SHOULD)
- **Select** (text button with `checklist` icon in toolbar row 1; icon-only 44 × 44 named "Select cards" on phones).
- In selection mode each tile shows a 24 px checkbox top-left on a scrim circle (44 px hit area); the whole tile toggles; Space toggles the focused tile; Escape leaves.
- The toolbar row is replaced by the **selection bar** (same sticky place): "5 cards selected · 9 copies" (`role="status"`) · **Move to…** (filled) · **Cancel** (text).
- Move to… opens the Move dialog in multi mode: one row per selected printing with its own stepper (default = all its copies in this place), one To list; decks listed only when every selected card is one they need (COPY-024). The notice says how many moved.
- Tile selected state: 2 px `--color-accent` outline **and** the filled checkbox (not colour alone).

## 11. States (COPY-017, COPY-094, COPY-104, COLL-119)
| State | Shows |
|---|---|
| No folders yet | rail (or sheet): Master, Card Inbox, In decks, then muted "Group your copies into binders, boxes and top loaders." and **New folder** |
| Empty folder | grid area: deck mark + "Nothing in Trade binder yet" + "Move copies here from a card's details." (no button) |
| Empty Card Inbox / In decks | "No copies here." (default, proposed) with the same deck mark |
| Search finds nothing in a place | "No cards in Trade binder match these filters." + **Clear all** + text button **Search Master collection** (keeps the query, switches to Master) |
| Folders record unreadable | banner "Your folders couldn't be read. Copies are shown in Master collection only."; rail shows Master only; Move, Remove, Delete from collection and folder edits are unavailable with "Your folders couldn't be read, so copies can't be moved right now." |
| Migration done (once) | info notice "Your decks now hold their own copies. Cards that didn't fit stay missing." + per deck that lost its lock "'`<deck>`' is no longer locked: it didn't have all its copies." |
| Loading | rail skeleton rows (three, no shimmer) beside the existing grid skeleton |
| 100 folders | New folder `aria-disabled` + "You can have up to 100 folders." |

## 12. Accessibility
- Rail: `nav` landmark "Collection places", links with `aria-current="page"`; counts are part of the link's text ("Main binder, 612 copies"; default, proposed accessible text, the visible count stays numeric).
- Place change moves focus to the place H2 (or the H1 in Master) so screen readers hear where they are.
- All rows, buttons and radio tiles ≥ 44 px on touch; the icon radio tiles ≥ 88 px.
- "Used for decks" / "Not used for decks", "Locked", excluded lines: always icon + text.
- Contrast: muted counts on `--color-surface` and on the active row's `--color-surface-raised` ≥ 4.5:1 in light and dark (measure; `--color-text-muted` on raised is the tightest pair).
- Notices use `noticeOptions()` (top, SYNC-161); Undo is reachable by keyboard within its 10 s.

## 13. Motion
- Rail active bar slides between rows using a view transition on the bar only (`--dur-med`, `--ease-out`) where `startScopedTransition` is available; otherwise it jumps. Grid content does not animate on place change (data stays still, [[Brief H-733 Motion Fluidity]] §1).
- Dialogs and the sheet use the existing enter motion. Everything rests under reduced motion.

## 14. Copy (new strings)
| String | Source |
|---|---|
| Master collection · Card Inbox · In decks · New folder · Folders | COPY-075 |
| New folder · Name · Icon · Binder · Box · Top loader · Use cards in this folder for decks · Decks can take free copies from this folder. · Decks won't use copies in this folder. Copies already in decks stay there. · Cancel · Create folder · You already have a folder called `<name>`. · Give the folder a name. · Names can be up to 40 characters. · You can have up to 100 folders. | COPY-010, 011, 016 |
| Rename · Change icon · Use for decks · Delete folder · Delete `<name>`? Its `<n>` copies move to Card Inbox. · Folder deleted. | COPY-013, 015 |
| Used for decks · Not used for decks · `<n>` copies here aren't used for decks because of a tag. · Show · Not used for decks: tagged `<tag>` | COLL-113, COPY-041 |
| In this folder: `<n>` copies · Move… · Remove from folder · Delete from collection · Where your copies are · Locked · Decks that need this card · needs `<m>` more · None of your decks need more of this card. | COPY-070…074 |
| Move `<card>` · From · Printing · Copies · To · Move 1 copy · Move `<n>` copies · Moved `<n>` copies of `<card>` to `<place>`. · `<deck>` is now `<m>` copies short. · Undid part of the move: some copies had moved again. · Delete `<n>` copies of `<card>` from your collection? · Deleted `<n>` copies of `<card>`. | COPY-021, 023, 073 |
| Select · `<n>` cards selected · `<c>` copies · Move to… | COLL-118 |
| Edit folder · Save · Folder created. · `<folder>` is now used for decks. · `<folder>` is no longer used for decks. · Place: `<name>` · Show (sheet title) · Here now · No copies here. · Remove how many? · Jinx Aggro needs 1, so 1 copy will move. · Select cards · Excluded from decks (chip) | default, proposed |

## 15. H-723 acceptance (reviewer checks)
1. 1440: a 14rem sticky rail with Master, Card Inbox, In decks, FOLDERS, folders in creation order with counts, New folder; the active row has `aria-current="page"` and the accent bar; the grid lost one column (COPY-075).
2. 1024 / 768: location button opens a menu; 390: it opens an H-698 sheet titled "Show"; Back closes it.
3. `?in=<id>` survives reload and Back; an unknown id returns to Master with "1 filter value not found and was ignored"; Clear all keeps the place.
4. New folder: name counter to 40; empty name keeps Create `aria-disabled` with "Give the folder a name."; a duplicate shows the warning and still creates; Binder preselected; switch on with the matching help line; arrow keys move between icon tiles.
5. Folder header shows icon + name H2, counts, "Used for decks" with icon; ⋮ offers Rename, Change icon, Use for decks, Delete folder; delete confirms with the copy count, lands on Card Inbox, Undo restores the folder.
6. Tiles: Master shows the deck band "2 in Jinx Aggro" on the printing held; in a folder badges count only that folder and no band.
7. Card dialog in a folder: "In this folder: n copies", Move…, Remove from folder, Delete from collection (danger only on Delete); "Where your copies are" in COPY-070 order, deck rows link out, a locked deck row shows "Locked" with no Move; "Decks that need this card" with "needs n more"; no "Locked in" or "Could fit in".
8. Move dialog: destinations as a radio group; decks only when they need the card; locked / read-only / excluded rows disabled with visible reasons; button text "Move n copies"; notice with Undo; moving out of a deck adds the "is now n copies short" sentence.
9. Delete from collection from Master asks From (no deck listed); Remove from folder needs no confirm and keeps the copy owned.
10. Excluded copy row shows "Not used for decks: tagged …"; a deck-allowed folder with excluded copies shows the tag line with Show.
11. Unreadable folders: banner, Master only, move actions unavailable with the COPY-026 reason.
12. Keyboard-only: rail → toolbar → grid → dialog; focus lands on the place heading after a place change; all targets ≥ 44 px at 390; light and dark contrast checks pass; reduced motion: no rail bar slide; no console errors.

## Builder notes
- **Reuse:** the Collection page and toolbar, `app-collection-tile`, `app-count-badge`, `app-lock-band` → deck band variant, `card-dialog.ts` (add the place block and the two sections; remove Locked in / Could fit in), `shared/card-sheet` + `dialog-history` (sheets, Back), `app-empty-state` + `app-deck-mark`, `app-icon` (add `inbox`, `menu_book`, `inventory_2`, `crop_portrait`, `checklist`, `block`, `info`, `chevron_right` if missing), `noticeOptions()`.
- **New components:** `app-place-rail` (rail and the menu / sheet rows share one row component `app-place-row`), `app-place-header`, `app-folder-dialog` (create / edit), `app-move-dialog` (single and multi), `app-selection-bar`.
- **Data:** everything shown comes from SPEC-015 `computePlaces()` / `PlacesView`; the UI never computes free or held itself.
- **Styleguide:** previews for the rail (no folders, three folders, one not used for decks, 40-character name), the folder dialog (duplicate warning), the Move dialog (with disabled rows), the card dialog place block in each of the four places, and the deck band.
- **Not in H-723:** the Replace import step "Where should the rest come from?" (COPY-062) belongs to the import review; when it is built, reuse `app-place-row` for its rows and the editor stepper pattern.

## Open choices for RJ (all default, proposed; build as written unless RJ changes them)
1. Glyphs: Binder `menu_book`, Box `inventory_2`, Top loader `crop_portrait`; Binder preselected.
2. "Show" in the folder tag line adds a removable "Excluded from decks" chip.
3. Phones: the New folder dialog is a tall sheet of the shared height (OWN-163, H-1300; was full screen); the Move dialog is a bottom sheet.
4. After creating a folder the app opens it (empty state) with "Folder created."
5. Remove from folder with several copies asks how many in a small popover, not a dialog.
