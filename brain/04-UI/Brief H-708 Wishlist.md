---
title: Brief H-708 - Wishlist tab, Add missing to wishlist, "Needed for" chip, desktop card sidebar (builds H-728, H-729)
status: ready (final brief, 2026-11-29). Behaviour is RJ's and the spec's; the visual design is the ui-engineer's recommendation. Items marked "default, proposed" are not RJ's words.
board: H-708 (brief); builds H-728 (Wishlist page, tab, details) and H-729 (Deck detail button)
source: "[[Direction H-708 Wishlist]] (draft, input only); [[Wishlist]] SPEC-016 v0.1.2 (current: WISH-001…095; pin-only 2026-11-30, H-742: WISH-004 (b) and WISH-020 now say the count line is the polite live region, as this brief's §3.1); [[Your Decks Ownership View]] OWN-152; [[Accounts and Sync]] SYNC-150 (g)/(h) (tabs), SYNC-161/162 (notices); RJ's answers (H-709, 2026-11-28, chat) in [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] §4 and 'RJ answers' part 1 items 3 and 5, part 2 item 8; [[Brief H-698 Card Dialog Mobile]] (the sheet chrome this reuses); [[Design Direction]]; [[Decks Components]] §4, §11, §12"
date: 2026-11-29
tags: [ui, brief, rj-requested, wishlist, final]
---

# Brief H-708: Wishlist tab, Add missing to wishlist, "Needed for" chip, desktop card sidebar

> **H-725 (RJ 2026-11-30, chat):** the place formerly "Not in a folder" is now the system folder **Card Inbox** (SPEC-015 COPY-009); the strings below are updated. The specs win over this note.

> **Summary.** A fifth phone tab and a fourth desktop tab, one Wishlist page of **full-colour** tiles ("Want 2", a "Needed for" chip), one **shared card-details content** shown in three containers (the H-698 bottom sheet on phones, today's centred dialog on tablets, a sticky 22rem sidebar from 64rem), and one **Add to wishlist** button in Deck detail's Missing area. Nothing new in colour or type: every value below is an existing token.

## 0. How to read this brief
- **RJ's words** appear in quotes only where [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] records them. Everything else that RJ did not decide is labelled *default, proposed*.
- **Where the spec and the Direction draft differ, the spec wins** (one line each in §11). The strings below are the spec's.
- Reuse before adding: `.card-dialog-panel`, the H-698 sheet chrome, the Deck detail panel shell (OWN-111), `app-card-search` (H-706), the shared sign-in panel, the notice service (SYNC-161), tile and chip tokens from [[Decks Components]] §2-§3. New components: `app-wishlist-tile`, `app-needed-for-chip`, `app-wishlist-details` (the shared content), `app-wishlist-stepper`. Extract the dialog content so it can render in a panel; do **not** copy or change the Collection or Deck detail dialog content (WISH-031).

## 1. Jobs (for the reviewer)
| Job | Success |
|---|---|
| "What do I still need to buy or trade for?" | One list, full colour, counts, which deck needs each |
| "Put everything Jinx Aggro is missing on my list" | One click on the deck, one notice, Undo |
| "I want the Showcase one" | Pick the printing in the details; the tile art and label follow |
| "I just opened packs" | Import; counts go down by themselves; one sentence in the import notice |

## 2. Navigation (WISH-001, WISH-002)
### 2.1 Phone bottom bar (five equal cells)
```
 390px   [ ▦ Decks ] [ ▤ Collection ] [ 🔖 Wishlist ] [ 🏆 Events ] [ ◯ Sign in ]
 cell = 1fr, grid-template-columns: repeat(5, minmax(0, 1fr)), height unchanged (64 px)
```
- Order: **Decks · Collection · Wishlist · Events · Account** (RJ, part 1 item 3). "Events" is the **phone label only**; it keeps the trophy icon and opens `/tournaments`; the page title and the desktop tab stay "Tournaments".
- Icon `bookmark`: outlined when idle, **filled when active**, the same active treatment as the other tabs (`font-variation-settings: 'FILL' 1`, accent colour, as today). RJ chose `bookmark` (part 2 item 8).
- Account stays last. Signed out: "Sign in" with the person icon. Signed in: the letter avatar alone (SYNC-150 (g)). The reserved empty Account cell behaviour stays.
- Label measure (Direction, live site at 360, 12 px): Decks 32, Collection 55, **Wishlist 43**, **Events (not measured, estimated about 38, shorter than Tournaments' 71)**, Sign in 37 px. Each cell has about 65 px of text room at 360 and 60 px at 320, so every label fits with the 2 px side padding unchanged. **Check:** no label shows an ellipsis at 320, 360, 390.
- Targets: each cell at least 64 x 64 px. Active cell: the same accent text plus the filled icon plus the existing indicator; never colour alone (the fill change is the second signal).
- **Account tab at 320**: the avatar is centred in its cell, as before.

### 2.2 Desktop and tablet top tabs (above 40rem)
Decks · Collection · **Wishlist** · Tournaments. Route `/wishlist`. Same tab style, `bookmark` icon before the label, outlined and filled when active (WISH-002 "Icon `bookmark` on both tab bars"; spec wins, see §11). The other desktop tabs stay as they are.

### 2.3 Gate (WISH-003)
Signed out (and guest test data): heading "Wishlist" followed by the **shared sign-in panel**, same wording as Collection. No search bar, no sidebar, no Add cards button.

## 3. Wishlist page
### 3.1 Layout per breakpoint
```
Desktop >= 64rem (1440: content 1152)
Wishlist                                                          [+ Add cards]
23 cards · 41 copies wanted
┌ app-card-search (Wishlist host, WISH-020) ──────────────────┐ ┌ sidebar 22rem, sticky ───┐
│ [⌕ Search by name…] [Domain▾][Type▾]…[More▾]   Sort [Recently added▾] │ │ Ion Arc            [✕] │
└─────────────────────────────────────────────────────────────┘ │  art + ban label         │
┌────┐┌────┐┌────┐┌────┐   4 columns beside the sidebar       │ Want [−] 2 [+]           │
│    ││    ││    ││    │                                       │ Printing [Any printing ▾]│
└────┘└────┘└────┘└────┘                                       │ Needed for …             │
Ion Arc  …                                                     │ You own …                │
Want 2 · OGN-012a Showcase                                     │ Card …                   │
[▤ Needed for Jinx Aggro]                                      │ Remove from wishlist     │
                                                               └──────────────────────────┘
Tablet 40-64rem (768): no sidebar; 4 columns; tile opens the centred dialog.
Phone < 40rem (390): title row [Wishlist ........ (+)], count line, search + Filters button, 2 columns; tile opens the H-698 bottom sheet.
```
- **Title row:** `h1` "Wishlist" (same size as Collection's page title). **Add cards** is an outlined button with the `add` icon; on phones it is **icon-only** (44 x 44, accessible name "Add cards"). **No floating button** (the five-tab bar sits at the bottom; one primary action in the title row is enough).
- **Count line:** "23 cards · 41 copies wanted" (singular: "1 card · 1 copy wanted"), `--font-size-sm`, `--color-text-muted`, and it follows SEARCH-050…055 (WISH-020): it is the page's polite live region (SEARCH-055) and updates as the search or filters change. Hidden when the list is empty.
- **Search bar:** the shared `app-card-search`, Wishlist host settings from WISH-020 (groups: shared groups, **Owned**, **Variant**, **Ban status**; text search by name). Chips, **Clear all**, and the phone **Filters** sheet are the shared ones. **Sort** select next to the search: Recently added (default) · Name · Set & number · Deck (WISH-006), in the URL as `?sort=`.
- **Grid:** `grid-template-columns: repeat(auto-fill, minmax(var(--tile-min, 9rem), 1fr))` with `--tile-min: 9rem`; gap `--space-4` (`--space-3` on phones). Columns: 4 at 1440 beside the sidebar, 3 at 1024, 4 at 768, 2 at 390.
- DOM order: title row, search, grid, **then the sidebar**. A "Skip to card details" link follows the grid while a card is selected (WISH-032 (f)).

### 3.2 Tile, `app-wishlist-tile` (WISH-005)
```
┌──────────────┐
│              │  art.thumbnailUrl, full colour (never the ownership fill), 63:88 reserved,
│              │  loading="lazy", alt = card name
└──────────────┘
Ion Arc                 --font-size-sm, 600, 2 lines max then ellipsis
Want 2 · OGN-012a Showcase   --font-size-xs, muted; printing label only for a SPECIFIC entry
[▤ Needed for Jinx Aggro]    chip: --font-size-xs, outlined
```
- The **whole tile is one button** (≥ 44 px; the art alone is already larger). Accessible name: "Ion Arc, OGN-012a Showcase (or 'any printing'), want 2, needed for Jinx Aggro (or 'needed for 2 decks'), banned (only when banned in Standard)". No ban text on the tile face.
- "Want 1" is shown at 1 as well. `font-variant-numeric: tabular-nums`.
- **Selected state (desktop, ≥ 64rem):** a 2 px `--color-accent` ring with 2 px offset around the tile, plus `aria-current="true"`. The ring is the only visual signal and is a shape (thickness and offset), not just a hue; accent on the surface is 5.47:1 light, 5.82:1 dark (measured, WCAG relative luminance). It sits with the normal focus ring: when a selected tile is also focused, the focus ring is the existing 2 px `--color-focus` ring drawn outside the selection ring.
- **Art fallbacks:** missing URL shows the COLL-006 text placeholder (`--color-art-placeholder`, card name centred); a card no longer in the card data shows "Card no longer in the card data" and its stored key (WISH-082 (b)).
- **Hover** (fine pointer): the same lift as the Collection tile (`--dur-fast`, `--ease-out`, `translateY(-2px)`), none under reduced motion.

### 3.3 "Needed for" chip, `app-needed-for-chip` (WISH-060, RJ ADR-0010 §4.5: "a chip or small subtext naming the deck")
- **Text plus a deck icon** (`style` or the app's deck mark at 14 px, `aria-hidden`). One deck: "Needed for Jinx Aggro" (the name truncated with an ellipsis at the chip's `max-width: 100%`; the full deck name is in the chip's accessible name and in its tooltip, and in the tile's accessible name, WISH-060). Two or more: "Needed for 2 decks". None: no chip, and no reserved gap (tiles end at the printing line). **Narrow tiles (SPEC-016 0.2.8 WISH-060, H-1067, *default, proposed*; as built in H-1052):** under 12rem tile width the words "Needed for " are hidden and the chip shows the icon plus the deck name (or "2 decks"); the full text stays in the tooltip and the tile's accessible name.
- Look: `--font-size-xs`, weight 500, `--color-text` on `--color-surface`, 1 px `--color-border-strong` outline, `--radius-sm`, `min-height: 24px`, padding `0 --space-2`, `gap: --space-1`. Contrast: text 16.60:1 light, 11.79:1 dark; outline 3.55:1 light, 3.45:1 dark (measured; both at or above 3:1).
- **Not interactive** on the tile (the tile stays one target). The sidebar and sheet list the decks as links (§4).
- It is live (WISH-062): it appears, changes or disappears as decks change. No animation on change (the text just updates); the tile's accessible name updates with it.

### 3.4 States (WISH-080…084)
| State | What shows |
|---|---|
| Signed out | the sign-in panel (§2.3) |
| Loading card data | the shared Collection loading skeleton tiles (same grid) |
| Card data not loaded | Collection's card-data-unavailable state (COLL-090); Add cards `aria-disabled` with the COLL-090 reason |
| Empty (no entries) | deck mark (existing empty-state illustration), `h2` "Your wishlist is empty", "Add cards or a deck's missing cards." (updated H-1423, 2026-12-13; was "Add cards you're looking for, or add a deck's missing cards from the deck page."), a filled **Add cards** button. No count line, no search bar, no sidebar |
| Filters match nothing | "No matches." with **Clear all** (keeps the typed text); the count line is hidden at 0 (updated H-1423, 2026-12-13; was "No wishlist cards match these filters.") |
| Unreadable record | banner "Your wishlist couldn't be read." (warning style used by the other record banners), no tiles; Add cards disabled |
| Ban data not loaded | tile name has no "banned"; details read "Ban status unknown"; the Ban status filter group is hidden |
| A deck in "Needed for" was deleted | its chip text drops; the entry keeps its count |
| Entry's printing no longer resolves | default printing's art; details line "Printing no longer found: `<printingId>`" |

### 3.5 Add cards (WISH-021, WISH-022)
- Opens the shared search in **add mode** over the whole catalog ([[Brief H-706 Search and Deck Editor]] A6): a **dialog** on desktop and tablet, a **full-height bottom sheet** (H-698 chrome: handle, title "Add cards", Close) on phones. Results are per card, default printing art in **full colour**.
- Each result: art, name, and an **Add** button (outlined, `add` icon, ≥ 44 x 44 on touch, accessible name "Add `<card name>` to wishlist"). A card already wanted shows a badge "Want 2" (text, `--font-size-xs`, outlined like the chip).
- Pressing Add adds 1 to the card's **Any printing** entry, keeps the search open, and announces "Added `<card name>`." through a polite status (no toast). At 99: the button is `aria-disabled` with "Max 99." (help text under the result; updated H-1423, 2026-12-13; was "You can want up to 99 copies."). At 2,000 entries (new card): `aria-disabled` with "Wishlist full (2,000)." (was "Your wishlist is full (2,000 cards).")
- Closing returns focus to **Add cards**. The Owned filter group is offered.

## 4. Card details: one content, three containers (WISH-030…034)
| Width | Container | Opens | Closes |
|---|---|---|---|
| < 40rem | **H-698 bottom sheet** (shared chrome, no fork) | tap a tile | Close, swipe down, system Back (stays on `/wishlist`), backdrop strip, Escape |
| 40rem to < 64rem | today's centred card dialog (`.card-dialog-panel`) | press a tile | Close, Escape, backdrop |
| >= 64rem | **sticky sidebar**, 22rem, not a dialog | **selecting** a tile | ✕ in the sidebar (clears selection) |

All three render `app-wishlist-details`, the same sections in this order (WISH-033):
1. **Art** (`art.fullUrl` of the entry's printing, full colour). Width: sheet `min(60vw, 15rem)`; dialog `min(100%, 18rem)`; sidebar `min(100%, 15rem)`, centred, reserved 63:88, thumbnail then full image with no layout shift. **Ban label** `--space-2` below, centred: "Banned since Nov 23, 2026" / "Banned" / "Banned from `<date>`" / "Ban status unknown" (WISH-033 (a)); shield icon plus text.
2. **Name** (`h2` in the sidebar, the dialog/sheet title).
3. **Want** stepper (§4.1).
4. **Printing** select (§4.2).
5. **Needed for** (§4.3).
6. **You own** (§4.4).
7. **Card** facts: type · category, domains, stats, rules text (`pre-line`), keywords.
8. **Remove from wishlist** text button (§4.5), last, separated by a rule.

**Section style (all three containers):** each section after the art block starts with a 1 px `--color-border` rule, `--space-4` above, `h3` at `--font-size-sm`, 600, `--color-text-muted`, `--space-2` below (the H-698 S3 rhythm). Rows ≥ 44 px, hairlines between rows, link text `--color-accent-text` with no underline inside lists, trailing `chevron_right` only on rows that leave the page.

### 4.1 Want stepper, `app-wishlist-stepper` (WISH-040)
`[ − ]  2  [ + ]` in one row under the heading "Want", 44 x 44 buttons (visual 36, hit 44), value `--font-size-md` 600, tabular (updated H-1423, 2026-12-13: the visible value is the number only; it was "Want 2"; keeping the heading is *default, proposed*). The value is announced "Want 2" and has `aria-live="polite"` only on change. Each press saves at once. **At 1 the minus becomes Remove** (`delete` icon, accessible name "Remove `<card name>` from wishlist", same action as §4.5). **At 99** the plus is `aria-disabled` and the line "Max 99." shows under the stepper (`--font-size-xs`, muted; updated H-1423, 2026-12-13; was "You can want up to 99 copies.").

### 4.2 Printing select (WISH-012)
Label "Printing". A 44 px select showing "Any printing" first, then every printing in `printingSortKey` order labelled with the printing label (e.g. "OGN-012a Showcase"; until H-020, the code only). Native `<select>` on phones (system picker), Material select above. Changing it updates the tile art and label at once. If the change merges two entries, the info notice "Combined with your other `<printing label or 'Any printing'>` entry." shows and the details stay open on the merged entry. No help text under it (updated H-1423, 2026-12-13: "Any printing counts." is removed; the select already says it).

### 4.3 Needed for (WISH-061)
Rows "Jinx Aggro · needs 2" (deck name left, `needs 2` right with `tabular-nums`), each a link to `/decks/:id` with a trailing chevron, 44 px. Empty: the section is hidden (updated H-1423, 2026-12-13; was the muted line "None of your decks need this card right now."). Never ranked or reordered by anything but Decks list order (WISH-063).

### 4.4 You own (WISH-033 (f))
"You own 1" (md, 600) then one row per place with copies: "Main binder" . "1" (Card Inbox first, then folders, then decks; shared row style from [[Direction H-707 Collection Folders]] §5, no Move action here). A specific entry leads "You own 1 of this printing · 3 in all". No copies: "You don't own any yet". Text and numbers, never colour alone.

### 4.5 Remove from wishlist (WISH-042)
Text button, `--color-danger` text (7.07:1 on white, 5.66:1 on the dark raised surface, 6.51:1 on the dark surface, measured), `delete` icon, 44 px. **No confirmation.** Result: the tile leaves; notice "Removed `<card name>`." with **Undo** for 10 s (updated H-1423, 2026-12-13; was "Removed `<card name>` from your wishlist.").

### 4.6 Sidebar specifics (WISH-032), the new host
- Width `22rem`; `position: sticky`, `top` = the offset the Deck detail panel uses under the sticky headers; `max-height: calc(100dvh - top - var(--space-4))`; `overflow-y: auto`; `overscroll-behavior: contain`. It reuses the **Deck detail panel shell** (OWN-111): `--color-surface`, 1 px `--color-border`, `--radius-lg`, padding `--space-4`. Grid and sidebar sit in a two-column layout `minmax(0, 1fr) 22rem` with `--space-5` gap.
- Header row: the name as `h2` (`--font-size-lg`, Archivo, tabindex -1) and a 44 x 44 **✕** (`close`, accessible name "Clear selection"). No grab handle, no backdrop, no focus trap.
- On load the **first entry in the current order is selected** (WISH-032 (b); the Direction draft showed the hint first, the spec wins). ✕ clears it and the sidebar is left blank, with no hint text (updated H-1423, 2026-12-13; it showed the muted hint "Select a card to see its details."; the quiet area keeps its height so the layout doesn't jump).
- Pressing a tile selects it. **Enter or Space moves focus to the sidebar heading; a mouse click or tap leaves focus on the tile.** `[` and `]` step to the previous or next entry in the current order (they work only when focus is in the grid or the sidebar, not while typing).
- A selected entry that leaves (removed, merged, counted to zero) clears the sidebar and announces "That card left your wishlist." (polite).
- Content swap uses the existing art `animateChange` only; nothing else animates. The sidebar content scrolls back to the top when the selection changes.
- The sidebar is **Wishlist only** for now (RJ, part 2 item 8). Collection and Deck detail keep their containers.

### 4.7 Sheet and dialog specifics
- **Phone sheet:** the H-698 chrome unchanged: handle, title row, Close, divider on scroll, swipe and Back rules, `overscroll-behavior: contain`, a fixed **step bar** at the bottom with "Previous" and "Next" (accessible names "Previous card" / "Next card", 44 x 96 minimum), stepping through the entries in the current order, body scrolls to the top on step. Focus goes to the sheet container on open.
- **Tablet dialog:** the existing centred panel. Previous and Next sit in its head as in the deck dialog; `[` and `]` work. Focus goes to Close on open.
- An entry that leaves while a sheet or dialog is open closes it and shows the notice "That card left your wishlist." (WISH-034).
- Notices raised while the sheet is open still show above it, at the top (SYNC-161).

## 5. Deck detail: "Add to wishlist" (OWN-152, WISH-050…056)
```
Desktop >= 64rem, the Missing panel:
 Missing · 7 cards                          [Copy missing list] [+🔖 Add to wishlist]
 …missing rows…

Tablet / phone: under the missing list
 [Copy missing list] [+🔖 Add to wishlist]      (wrap together, right-aligned when the row is too narrow)
```
- Outlined button, `bookmark_add` icon, label **Add to wishlist**, accessible name **"Add missing cards to wishlist"**, 44 px high. Same size and weight as **Copy missing list**; neither is the page's primary action. Order: Copy missing list, then Add to wishlist. When both don't fit on the heading row they wrap **under the heading together**, right-aligned (OWN-152 (a)).
- **Shown** only when at least one card has missing >= 1 and ownership is available. Hidden on a complete or locked deck. It works on **read-only** decks.
- **One click, no dialog.** While the write is in flight (a few ms, local) no spinner. Success notice (top, SYNC-161): **"Added 11 copies of 7 cards."** (updated H-1423, 2026-12-13; on Deck detail "Added 7 cards."; was "... to your wishlist.") with **Undo** for 10 s ("1 copy", "1 card"). The spec's WISH-054 has **Undo only, no View action**. Optional sentences follow in this order: " 2 missing copies weren't added because you already have them free." / " 1 card isn't in the card data and wasn't added." / " 3 cards didn't fit: your wishlist is full."
- Nothing new to add: info notice "Already on your wishlist." (updated H-1423, 2026-12-13; was "Your wishlist already has every missing card from Kennen Tempo.")
- Undo that can't restore everything: "Partly undone." (updated H-1423, 2026-12-13; was "Undid part of it: some cards had changed since.")
- **Disabled reasons** (`aria-disabled="true"`, stays focusable, pressing shows an info notice): "Wishlist unreadable." (updated H-1423, 2026-12-13; was "Your wishlist couldn't be read, so cards can't be added right now."); the COPY-026 folders reason; the COLL-090 card-data reason.
- The tiles on Deck detail get **no** wishlist glyph (Direction §5; the spec lists it as out of scope).
- Focus stays on the button after the click. Never moves the page.

## 6. Automatic update (WISH-070…077)
- The import commit's own notice (SPEC-003, keeps its Undo) gains one sentence: " 3 cards removed from your wishlist: you have them now." ("1 card removed from your wishlist: you have it now."; updated H-1759, 2026-12-25). Count-downs are silent. **No separate wishlist notice** (spec; the Direction draft had one).
- Page open while entries change: it updates in place, keeps scroll; a leaving tile fades over `--dur-fast`; under reduced motion it disappears at once. Tiles after it do not animate their reflow (kept calm, *default, proposed*).
- The import's Undo restores the entries; they reappear without animation.

## 7. Copy (all strings; spec strings quoted from WISH-xxx; *p* = default, proposed)
| Where | String |
|---|---|
| Tabs | "Wishlist"; phone label "Events" |
| Title, count | "Wishlist"; "23 cards · 41 copies wanted"; "1 card · 1 copy wanted" |
| Page buttons | "Add cards" |
| Tile | "Want 2"; "Want 2 · OGN-012a Showcase"; "Needed for Jinx Aggro"; "Needed for 2 decks" |
| Details | "Want"; "Printing"; "Any printing"; "Needed for"; "Jinx Aggro · needs 2"; "You own 1"; "You don't own any yet"; "Remove from wishlist" (updated H-1423, 2026-12-13: "None of your decks need this card right now." and "Select a card to see its details." are removed; the stepper value is "2") |
| Deck detail | "Add to wishlist"; aria "Add missing cards to wishlist" |
| Notices (updated H-1423, 2026-12-13) | "Added 11 copies of 7 cards." (Deck detail: "Added 7 cards."); "Already on your wishlist."; "Removed Ion Arc."; "Combined with your other OGN-012a Showcase entry."; "That card left your wishlist."; "3 cards removed from your wishlist: you have them now." (updated H-1759, 2026-12-25); "Max 99."; "Wishlist full (2,000)." |
| States (updated H-1423, 2026-12-13) | "Your wishlist is empty"; "Add cards or a deck's missing cards."; "No matches."; "Your wishlist couldn't be read." (the banner; the disabled-button reason is "Wishlist unreadable.") |

American spelling throughout. Reading level: short, plain, no jargon.

## 8. Motion (existing tokens only)
| Moment | Motion |
|---|---|
| Sheet open/close, drag | H-698 Motion table, unchanged |
| Sidebar content swap | the art `animateChange` only |
| Tile selection ring | appears at once (no transition) |
| Tile leaves | opacity 1 to 0 over `--dur-fast`, `--ease-out` |
| Tile hover | lift over `--dur-fast`, fine pointers only |
| Everything under `prefers-reduced-motion` | rests, sheet appears with no slide, tiles vanish at once |

## 9. Accessibility
- **Targets:** tiles, stepper buttons, Printing select, Add buttons, rows, Remove, Close, ✕ all ≥ 44 px on touch; step bar 44 x 96.
- **Order:** Title row > search > grid > skip link > sidebar. Sheet: Close > body controls > Previous > Next.
- **Names:** tile name as in §3.2; sidebar heading is the card name; the sidebar region is `role="complementary"` labelled "Card details" (not a dialog).
- **Colour:** nothing depends on colour alone. Chip is text, Want is text, selection is a ring with an `aria-current`, the ban label is icon plus text. Existing tokens only; measured values in §3.2, §3.3, §4.5.
- **Live regions:** polite status for "Added `<card>`." and "That card left your wishlist."; notices use the SYNC-161 region.
- **Forced colors:** the selection ring uses `Highlight`; the chip outline `CanvasText`.
- **Screen readers:** the five-tab bar announces "Wishlist, tab 3 of 5" (the existing nav semantics); "Events" keeps the accessible name "Events" but its link `title` and the page `h1` read "Tournaments".

## 10. Acceptance (reviewer and validator)
Check at **1440, 1024, 768, 390 and 320** wide, dark and light, signed in with test data (see [[Collection Test Data]]) and a few entries added.
1. At 320, 360 and 390: the bar shows five equal cells (Decks, Collection, Wishlist with the `bookmark` icon, Events, Account), no label is truncated, each cell ≥ 64 x 64 px, the active tab's icon is filled. Events opens `/tournaments` titled "Tournaments". At 1440: the tabs read Decks · Collection · Wishlist · Tournaments.
2. Signed out: heading plus the shared sign-in panel; no network request to the wishlist.
3. Tiles are full colour with the name, "Want n", the printing label only for a specific entry, and the chip (one deck: name; several: "Needed for 2 decks"; none: no chip). Accessible name matches §3.2.
4. Grid columns: 4 / 3 / 4 / 2 at 1440 / 1024 / 768 / 390.
5. At 1440 the first entry is selected on load (ring and `aria-current`), ✕ leaves the sidebar blank (updated H-1423, 2026-12-13; it showed "Select a card to see its details."), Enter on a tile moves focus to the sidebar heading, a mouse click doesn't, `[` / `]` step; no focus trap; the sidebar is sticky and scrolls on its own when taller than the viewport.
6. At 768 a tile opens the centred dialog with Previous / Next in the head. At 390 it opens the H-698 sheet (handle, swipe closes, Back closes and the URL stays `/wishlist`, step bar at the bottom).
7. Details sections are in the §4 order in all three containers; art, ban label, stepper (− becomes Remove at 1, + disabled at 99), Printing select, Needed for rows linking to decks, You own rows, Card facts, Remove.
8. Remove shows the notice with Undo; Undo restores the same entry. Deck detail Add to wishlist adds the right counts, a second press says the "already has" notice, and two decks sum (Want 4).
9. The button sits beside Copy missing list (heading row at 1440, under the list below 64rem), is absent on a complete deck, present on a read-only deck, has the 44 px target and the accessible name "Add missing cards to wishlist".
10. After an import that satisfies entries, the import notice has the sentence and Undo; the open page updates in place and a leaving tile fades (instant under reduced motion).
11. States: empty, no match, card data missing, unreadable record, deleted deck chip.
12. Contrast: chip text 16.60:1 light / 11.79:1 dark, chip outline 3.55:1 / 3.45:1, selection ring 5.47:1 / 5.82:1, danger text ≥ 5.66:1.
13. Console clean; Tab order as §9; reduced motion respected; lint, build and web tests green; Collection and Deck detail containers unchanged at all widths.

## 11. Spec vs draft: conflicts and how they were settled
- Draft §4 started with no selection (hint only); **spec WISH-032 (b): the first entry is selected on load**. Spec wins.
- Draft §6 gave a separate "left your wishlist" notice with View; **spec WISH-074: one sentence in the import notice**. Spec wins.
- Draft §5 notice offered **Undo and View**; **spec WISH-054: Undo only**. Spec wins.
- Draft §2.2 made the desktop tabs text only; **spec WISH-002: `bookmark` icon on both tab bars**. Spec wins.
- Draft §3.3 added no tooltip on the "Needed for" chip; **spec WISH-060: the full deck name is in the accessible name and tooltip**. Spec wins.
- Draft §3.1 set the count line `aria-live` off; **spec WISH-020 / SEARCH-055: the count line is the polite live region**. Spec wins.
- Draft "Want 2 more" progress wording and the "Any printing is fine" switch were dropped: **the spec counts down ("Want 2") and puts "Any printing" first in the Printing select**. Spec wins.
- Draft Q1…Q7 are answered by RJ (ADR-0010 part 1 item 3, part 2 item 8): "Events", `bookmark`, Wishlist-only sidebar, count down, live chip, free copies.

## 12. Notes for builder
- Build the shared `app-wishlist-details` first and host it in the sheet, the dialog and the sidebar; H-728 can ship the sheet and dialog on the H-698 chrome and add the sidebar in the same PR.
- Reuse the Deck detail panel shell for the sidebar; do not create a new elevation or border treatment.
- Unit-test the string builders for the chip, count line and notices against §7.
