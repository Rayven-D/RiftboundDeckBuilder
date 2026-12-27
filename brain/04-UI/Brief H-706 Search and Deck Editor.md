---
title: Brief H-706 - Card search with filters, the deck editor and New deck (build H-710, H-711)
status: ready (final brief, 2026-11-29; behaviour is the specs' and RJ's, the visual design and anything marked "default, proposed" is ui-engineer's recommendation)
board: H-706 (brief), H-710 (search on Collection), H-711 (deck editor and New deck)
source: "[[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] §1, §2 and 'RJ answers' parts 1 to 6 (RJ 2026-11-28, chat); [[Card Search and Filters]] SPEC-014 0.4.2 (pin-only 2026-11-30, H-742: SEARCH-060, SEARCH-070 and AC 13 now agree with this brief's Cost rows and `energy=` keys); [[Deck Import]] SPEC-006 0.24 sections P and Q (pin-only, H-742, H-746); [[Your Decks Ownership View]] SPEC-005 0.25.1 (OWN-122…128, OWN-138, OWN-140…149; pin-only); [[Physical Copies and Folders]] SPEC-015 0.1.3 (COPY-035, COPY-077; pin-only); draft [[Direction H-706 Search and Deck Editor]]; [[Design Direction]]; [[Collection Components]]; [[Decks Components]]; [[Brief H-698 Card Dialog Mobile]]; [[Brief H-733 Motion Fluidity]]"
date: 2026-11-29
tags: [ui, brief, rj-requested, search, deck-editor]
---

# Brief H-706: card search with filters, the deck editor and New deck

> **H-725 (RJ 2026-11-30, chat):** the place formerly "Not in a folder" is now the system folder **Card Inbox** (SPEC-015 COPY-009); the strings below are updated. The auto-fill notice now has **Undo** (SPEC-015 COPY-035). The specs win over this note.

## Summary
- **Final build brief** for two builder items: **H-710** builds the shared search component `app-card-search` and puts it on Collection (Part A); **H-711** builds the deck editor at `/decks/:id/edit` and `/decks/new`, its entry points and the Edited chip (Part B). Part C (version history and fork view) is for whichever item builds SPEC-006 section Q; it can ride with H-711 or be its own item (coordinator's call).
- **One search, three hosts.** `app-card-search` owns the name field, the filter buttons, the chips, the count line, the phone Filters sheet and the no-match state. The host decides the result unit, the groups shown, the sorts, the tile and where the query lives (SEARCH-001). Collection keeps its image-only tile; the editor gets a full-colour tile with **Add**.
- **Cost is one group with an Energy row and a Power row** (RJ: "Cost means the energy and power costs"; one group with two rows: RJ, "Yes to 717"). Might is its own group. Number chips, not sliders.
- **Editor = draft + explicit Save** (RJ: "explicit Save, no autosave"; "leaving while editing shows a warning"). Desktop: search left, deck panel right (sticky). Tablet: two tabs **Find cards** / **Deck (n)**. Phone: the deck is the page and **Add cards** opens the search as a full-height sheet.
- **Full colour while searching** (RJ, ADR-0010 §1.4); the fill returns on Deck detail. Ownership in results is plain text: "Own 3 · 2 in deck", plus " · 1 free" when it differs (RJ, H-706 Q6).
- **Live legality never blocks Save** (RJ §1.2). The deck panel leads with the format selector (Standard / 2v2), the verdict line and one status chip for the other format.
- **Locked decks:** Edit cards stays visible; pressing it shows "Can't edit cards. This deck is locked." (DECK-123). Locks are per deck only (RJ, H-709 part 1 #2).
- **No new colour tokens, no new dependencies.** Motion uses the existing tokens and rests under reduced motion.

## 0. What is decided where
| Source | What it fixes |
|---|---|
| RJ (ADR-0010 §1, §2, answers parts 1–6) | any card can be added; live legality, illegal decks may be saved; full-colour results; Edited label; per-deck locks freeze cards only; explicit Save + leave warning; name search with an "Include rules text" toggle; Collection search stays owned-only; New deck as a title-row button on phones; "Own 3 · 1 free"; a new deck's name follows its Legend; no "Reset to the tournament list"; one main format per deck with status chips; Cost = energy and power; Clear all keeps the typed text; version history (15 versions, restore on top, no restore when locked, fork from any version) |
| Specs | everything with an ID below. Strings in the specs marked as the ui-engineer's draft are kept here unless this brief says otherwise |
| This brief | layout per breakpoint, component anatomy, tokens, motion, tab order, and every item marked **default, proposed** |

### Where the draft and the specs differ (specs win)
1. Draft §2.2 had one Cost row `0…7+`; spec SEARCH-026: Cost has **Energy and Power rows**, `0…6` plus `7+`, chips name the row ("Energy 2–4").
2. Draft §2.2 put **Location** under More; spec SEARCH-035: Location is the Collection **location rail** ([[Brief H-707 Collection Folders]]), not a filter group, chip or sheet row.
3. Draft §4.5 offered **Undo** after auto-fill; spec COPY-035 now has it (RJ 2026-11-30, chat, H-725): the save notice has **Undo** when copies moved.
4. Draft §5 / Q8 allowed per-card-name locks; RJ and DECK-123 / COPY-050: **per-deck locks only**, so there are no frozen rows in the editor.
5. Draft §4.3 wrote "Own 3 · 1 free"; DECK-125 / COPY-077: the full text is "Own `<N>` · `<M>` in deck · `<F>` free" (the "in deck" part is always there, "free" only when F ≠ N).
6. Draft §7 listed Deck detail sources per folder ("1 from Main binder"); OWN-142: "In this deck: held of need" lists **one line per printing held** ("2 × OGN-012"). That screen is not built by H-711; noted for the Deck detail item.
7. Spec-internal: SEARCH-060 still lists "Energy, Power" under the editor's More, which SEARCH-026 removed. This brief follows SEARCH-026 (no Energy / Power under More). Follow-up for spec-writer.

---

# Part A. Shared search, `app-card-search` (build H-710 on Collection; H-711 reuses it)

## A1. Purpose
Find cards by name and attributes with as few taps as possible, on a phone at the table and on a desktop. "Find all my Fury units that cost 2" should be two filter taps and no typing.

## A2. Anatomy
```
Desktop and tablet (> 40rem), inside the host's column, sticky under the header
┌──────────────────────────────────────────────────────────────────────────────┐
│ [⌕ Search cards by name .............................. ✕]       Sort [Name ▾] │ 40 px controls
│ [Domain ▾] [Type ▾] [Rarity ▾] [Cost ▾] [Might ▾] [Set ▾] [Keywords ▾] [More ▾] │ 36 px buttons, wrap
│ (Fury ✕) (Energy 2–4 ✕) (Unit ✕) (Rules text ✕)   Clear all                     │ only while active
│ Showing 42 of 1,180 cards                                         role=status  │
└──────────────────────────────────────────────────────────────────────────────┘

Phone (≤ 40rem)
┌──────────────────────────────────────────┐
│ [⌕ Search cards by name ...... ✕] [⚲ 3] [⇅] │ 44 px; ⚲ = Filters, badge = active count; ⇅ = Sort
│ (Fury ✕) (Energy 2 ✕) (Unit ✕) Clear all →  │ one row, scrolls sideways
│ Showing 42 of 1,180 cards                  │
└──────────────────────────────────────────┘
```
- **Sticky bar:** reuse the Collection toolbar rule ([[Collection Components]] §2): `top: var(--header-height)`, translucent slate + blur like the header, bottom border fades in once stuck (`--dur-fast`, `--ease-out`). In the editor on desktop the bar is sticky inside the search column only.
- **Name field:** `<input type="search">`, visible placeholder and `aria-label` **"Search cards by name"** in card-level hosts, **"Search by name"** on Collection (SEARCH-010). Leading `search` icon (decorative); trailing clear `close` button only while there is text, `aria-label="Clear search"`. 16 px text (`--font-size-md`, no iOS zoom). 150 ms debounce. `/` focuses it when focus isn't in a text input; Escape with text clears, Escape when empty blurs (*default, proposed*; SEARCH-012 only specifies Escape clearing text).
- **Filter buttons** (desktop / tablet): outlined Material buttons, 36 px visual, 44 px hit area on touch (pad the hit box, not the look), label + `expand_more`. A button with an active value shows the count in the label: "Domain · 2", and its border uses `--color-accent` (the text count is the signal, not the colour). `aria-haspopup="menu"`, `aria-expanded`.
- **Filters button** (phone): icon `tune` (44 × 44), a small count badge when n > 0. Accessible name **"Filters"**, or **"Filters, `<n>` active"** (SEARCH-053).
- **Sort:** desktop `mat-select` with visible label "Sort by"; phone a `sort` icon button opening a `mat-menu` of `menuitemradio` items (as Collection today). Options per host (A6).
- **Count line:** `--font-size-sm`, `--color-text-muted`, `tabular-nums`, `role="status"` `aria-live="polite"`. The **only** live region of the search (SEARCH-055).

## A3. Filter groups
Main row: Domain, Type, Rarity, Cost, Might, Set, Keywords. Everything else is under **More**. **A group whose field has no values in the base set is not rendered at all** (no button, menu, sheet section or chip; SEARCH-004). On the live data most groups are hidden until H-020; build and test on the fixture (SEARCH-007), and check the `/styleguide` preview with invented values.

| Group | Desktop menu content | Chip text | Spec |
|---|---|---|---|
| Domain | a two-option segmented control at the top: **Any of** (default) / **Fits these domains**; then checkbox rows, one per domain name, then **No domain** (not offered in Fits mode), then **Unknown** last. Editor only, when the draft has a Legend with known domains: a text button **Fits my Legend** under the segmented control | "Fury" each; in Fits mode one chip "Fits: Fury, Calm"; "No domain"; "Unknown domain" | SEARCH-020, 021, 022 (MAY), 054 |
| Type | checkbox rows: Legend, Champion, Unit, Spell, Gear, Rune, Battlefield (Token on Collection only), Unknown | "Unit" | SEARCH-023 |
| Rarity | checkbox rows, alphabetical, Unknown last | "Rare" | SEARCH-025 |
| Cost | two labelled rows of number chips: **Energy** `0 1 2 3 4 5 6 7+` and **Power** `0 1 …`; a row is hidden when it has no values, `7+` only when a value ≥ 7 exists, otherwise `0` to the largest value; **Unknown** at the end of each row | "Energy 2", "Energy 2–4" (a contiguous run is one chip), "Power 1", "Power 7+" | SEARCH-026 |
| Might | one row of number chips, same rules | "Might 3" | SEARCH-026 |
| Set | checkbox rows "`<set name>` (`<CODE>`)", newest first | "Origins (OGN)" or the code when space is short | SEARCH-027 |
| Keywords | a filter field at the top of the menu ("Filter keywords"), then checkbox rows; a segmented **Has any** (default) / **Has all** | keyword verbatim; Has all: "All of: Shield, Tank" | SEARCH-028 |
| More | sections in this order: Owned (editor, Wishlist), Ban status, Include rules text (switch), Champion Unit, Signature, Preview, Champion tag, Variant and Artist (Collection, Wishlist), Card tags, Card type as printed | "Not owned", "Owned"; "Hide banned", "Banned only"; "Rules text"; "Champion Unit: yes"; "Variant: Showcase"; "Card tags: …" | SEARCH-011, 024, 029…034, 036 |

- **Number chips** (Cost, Might): 36 × 36 visual on desktop, 44 × 44 on touch, `--radius-sm`, 1 px `--color-border-strong`; selected = `--color-accent` fill with `--color-accent-contrast` text **plus** a 10 px `check` corner mark (the number stays centred), so selection isn't colour alone. Each is a `role="checkbox"` button with name "Energy 2" and `aria-checked`. Rows are a `group` labelled "Energy" / "Power" / "Might".
- **Option counts** (SEARCH-042, SHOULD): each option row shows the base-set count right-aligned, muted, `tabular-nums` ("Fury 112"). These are the user's own counts, never meta data.
- **Desktop menus:** Material `mat-menu` (not a dialog), rows 44 px, changes apply at once, the menu stays open on toggle (stop propagation) and closes on Escape / outside click; focus returns to its button. Max height `min(28rem, 70vh)` with its own scroll. Number rows sit inside the menu as a grid of chips.
- **Unknown** option is listed last and only when some result has that field Unknown (SEARCH-041).

## A4. Chips, Clear all, no-match
- **Chip:** `mat-chip`-like button, 32 px visual (44 px hit on touch), `--radius-sm`, `--color-surface-raised` background, 1 px `--color-border-strong`, text `--font-size-sm`, trailing `close` icon. Accessible name **"Remove filter: `<chip text>`"** (SEARCH-050). Removing a chip moves focus to the next chip, or to Clear all, or to the name field when none is left.
- **Clear all:** a text button after the chips. It resets every filter and mode to the defaults and **keeps the typed name** (RJ, H-715 "Yes to all"; SEARCH-050). On Collection it never changes the place (SEARCH-035). Focus goes to the name field after.
- **Desktop:** chips wrap. **Phone:** one row scrolling sideways with a 24 px fade on the cut edge (the same overflow cue as the Deck detail section bar) and Clear all as the last item.
- **No match with a filter:** inside the results area, centred: "No cards match these filters." + **Clear all** (outlined). The chips stay visible above (SEARCH-052).
- **No match with only name text:** editor: "No cards match “`<q>`”." + **Clear search**; Collection keeps COLL-108 (e) "No cards match “`<q>`”." + **Clear search**.
- **Value dropped from the URL** (SEARCH-043): the existing notice "1 filter value not found and was ignored" (info, top).

## A5. Phone Filters sheet
```
┌ handle ──────────────────────────────────┐
│ Filters                          [Close] │  H-698 sheet chrome (app card-sheet shell)
│──────────────────────────────────────────│
│ Domain   (Any of | Fits these domains)   │
│ (Fury) (Calm) (Mind) (No domain) (Unknown)│  chips wrap, 44 px
│ Type     (Legend) (Champion) (Unit) …    │
│ Rarity   …                               │
│ Cost  Energy (0)(1)(2)(3)(4)(5)(6)(7+)   │
│       Power  (0)(1)(2)…                  │
│ Might    (0)(1)(2)…                      │
│ Set      [checkbox rows]                 │
│ Keywords [Filter keywords…] rows         │
│ More ▸ (a disclosure, closed by default) │
│──────────────────────────────────────────│
│ [Clear all]              [Show 42 cards] │  sticky footer, safe-area padding
└──────────────────────────────────────────┘
```
- Shell: the H-698 bottom sheet (`shared/card-sheet`: grab handle, swipe down and system Back close it, `dialog-history` for Back). Title **"Filters"**.
- Selections in the sheet change a **pending** query only; the grid behind does not move. **Show `<n>` cards** (filled, 48 px) applies it; its number updates live; at 0 it reads **"No cards match"** and is `aria-disabled` (SEARCH-053). Close, Back or swipe without Show keeps the old query.
- **Clear all** in the footer clears the pending query (text kept). Section headings are `h3`; each section is a `group` with that label.
- The sheet opens with focus on its title; Tab order is top to bottom, footer last.

## A6. Hosts
| Host | Unit | Base set | Groups | Sorts (default first) | Tile | Query lives in |
|---|---|---|---|---|---|---|
| Collection (H-710) | entry (per printing) | the user's entries in the chosen place | as editor + Variant, Artist (MAY); **no Owned** | Set & number · Name · Copies | today's image-only tile with `×N` (COLL-101, COLL-115) | URL (SEARCH-070) + remembered per browser (SEARCH-071) |
| Deck editor (H-711) | card | whole catalog minus tokens and SAMPLE-only | main row + More (Owned, Ban status by the draft's format, Include rules text, flags); no Variant, no Artist | Name · Set & number | editor result tile (B5) | editor state only, empty at each open, kept while the phone sheet closes and reopens (SEARCH-072) |
| Wishlist add mode | card | whole catalog incl. tokens | per SEARCH-062 / [[Wishlist]] | per WISH-021 | per [[Direction H-708 Wishlist]] brief | dialog state |

## A7. Collection host details (H-710)
- **Toolbar row 1:** name field (flex 1, max 28rem) · on the right **Select** (text button, from H-723; leave the slot) · Sort. **Row 2:** filter buttons. **Row 3:** chips. Then the count line (COLL-010 wording, "Showing X of Y" with the place's counts from H-723).
- **Rail coexistence (≥ 64rem):** once H-723 adds the 14rem location rail, the toolbar spans the grid column only, not the rail. H-710 can ship before the rail; nothing in the toolbar may assume the full width.
- **URL** example (SEARCH-070 AC 13): `/collection?domain=Fury,Calm&domainMode=fits&cost=2,7plus&ban=hide`. Defaults omitted. `in=` (the place) sits beside these keys and Clear all never removes it.
- **Empty collection:** no toolbar (COLL-108 (e), COLL-094 (g)); unchanged.
- **Loading** (card data not in yet): the field and buttons render disabled at 50 % opacity (existing toolbar state); no skeleton chips.

## A8. Accessibility (all hosts)
- Every control ≥ 44 px on touch (SEARCH-055). Focus ring is the global `--color-focus` ring, never animated.
- Reading / Tab order: name field → clear → (phone: Filters → Sort) / (desktop: Sort) → filter buttons left to right → chips → Clear all → results.
- Domains and every other value are text; no domain symbols (replaced 2026-12-24, SPEC-022), no colour-only coding (SEARCH-054, WCAG 1.4.1).
- Live regions: the count line only (and the editor's verdict line, B4). No announcement per tap or per add.
- Forced colours: selected number chips and checkboxes keep a visible border and the check mark.

## A9. H-710 acceptance (reviewer checks)
1. 1440 / 1024 / 768: one sticky toolbar with the name field, Sort and the filter buttons; only groups with fixture values appear (hide one field in the fixture: its button disappears, its URL key is ignored with no notice) (SEARCH-004, AC 6).
2. 390: one Filters button named "Filters" / "Filters, 2 active"; the sheet uses the H-698 shell (handle, swipe down, Back closes); tapping chips doesn't change the grid; "Show 12 cards" applies; Back after a change keeps the old query; 0 matches → "No cards match", `aria-disabled` (AC 11).
3. Cost menu shows an Energy row and a Power row; selecting 2, 3, 4 makes one chip "Energy 2–4"; adding Power 1 narrows with AND (AC 3, 3a).
4. Domain Any of vs Fits: chip "Fits: Fury, Calm"; No domain is absent in Fits mode (AC 2).
5. Chips are buttons named "Remove filter: …"; Clear all keeps the typed name and the place (AC 12).
6. "Include rules text" is under More, off by default; on shows a "Rules text" chip (AC 10).
7. No Owned group, no Location group on Collection (SEARCH-061, SEARCH-035).
8. URL round-trip and reload keep the query; an unknown set code shows "1 filter value not found and was ignored" (AC 13).
9. Keyboard only: `/` focuses the field; every menu opens with Enter, toggles with Space, closes with Escape and returns focus to its button.
10. Count line is the only polite live region (check the accessibility snapshot); light and dark contrast of chips, muted counts and the selected number chip ≥ 4.5:1 (text) and ≥ 3:1 (borders).
11. No console errors; reduced motion: menus and the sheet appear without movement.

---

# Part B. Deck editor and New deck (build H-711)

## B1. Entry points
| Where | Control | Behaviour | Spec |
|---|---|---|---|
| Decks title row, every width | **New deck**, outlined, `add` icon, at the right end of the title row (Import deck stays the floating button) | opens `/decks/new`; shown only while the sign-in gate is open | OWN-123 (RJ, H-706 Q4) |
| Decks empty state | **New deck** (outlined) next to **Import deck** (filled) in the centred action row | same | OWN-123 (RJ, H-715) |
| Deck detail, ≥ 40rem | **Edit cards**, outlined, `edit` icon, in the title row's right-hand group **before ⋮** (the lock toggle stays right after the name, OWN-010 (g)); the name wraps, the right group never does | opens `/decks/:id/edit` | OWN-122 |
| Deck detail, < 40rem | **Edit cards** as a full-width outlined button (44 px) under the summary lines, above the Missing area | same | OWN-122 (placement: this brief) |
| Deck detail, locked deck | Edit cards **stays visible and focusable**; press → info notice "Can't edit cards. This deck is locked." (top), no navigation | DECK-123, OWN-122 |
| Deck detail, read-only deck | `aria-disabled` with the OWN-119 (c) reason as visible helper text under it on phones and as the tooltip + `aria-describedby` on desktop | DECK-110 |
| Deck tile and Deck detail header, tournament copy with `cardsEditedAt` | outlined chip **Edited** (`edit` icon, `--font-size-xs`, `--color-border-strong`, `--radius-sm`) right after the source line; accessible text "Edited after adding from the tournament" | OWN-124 |

## B2. Layout
### Desktop ≥ 64rem (content max 72rem)
```
← Back to Kennen Tempo                                      Unsaved changes  [Discard] [Save]
Kennen Tempo                                                                   (h1)
┌ search column  minmax(0, 1fr) ───────────────────────┐ ┌ deck panel 24rem, sticky ─────────┐
│ [⌕ Search cards by name ......]          Sort [Name ▾]│ │ Format [Standard ▾]               │
│ [Domain▾][Type▾][Rarity▾][Cost▾][Might▾][Set▾][Kw▾][More▾]│ │ ⛔ Not legal in Standard · 3 problems ▸│
│ (chips)                                               │ │ 2v2: legal                        │
│ Showing 42 of 1,180 cards        [Skip to deck]       │ │───────────────────────────────────│
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐                           │ │ Legend                            │
│ │ ×2 │ │    │ │    │ │    │   full colour             │ │  ▯ Kennen, …                 [⋮]  │
│ └────┘ └────┘ └────┘ └────┘                           │ │ Chosen Champion                   │
│ Ion Arc  …                                            │ │  No cards yet                     │
│ Own 3 · 2 in deck                                     │ │ Main Deck · 37 / 40               │
│ [+ Add]                                               │ │  ▯ Ion Arc        [−] 2 [+]  [⋮]  │
│                                                       │ │  …                                │
│                                                       │ │ Battlefields · Runes · Sideboard  │
└───────────────────────────────────────────────────────┘ └───────────────────────────────────┘
```
- Grid: `grid-template-columns: minmax(0, 1fr) 24rem; gap: var(--space-5)`. The deck panel is `position: sticky; top: calc(var(--header-height) + var(--space-3))`, `max-height: calc(100dvh - header - space)`, scrolls inside, `--color-surface`, 1 px `--color-border`, `--radius-lg`.
- Results grid: `repeat(auto-fill, minmax(var(--tile-min), 1fr))`, four to five across at 1440.
- **Page header row:** back link ("Back to `<deck name>`", or "Back to Decks" for a new deck) · right group: muted "Unsaved changes" (only while changed, DECK-120) · **Discard** (text) · **Save** (filled). The title is the `h1` below it.
### Tablet 40–64rem
- One column. Under the title, the verdict line (B4) stays visible, then two Material tabs **Find cards** / **Deck (52)** (52 = all copies in the draft). Adding from Find cards bumps the tab count; no tab switch. The tab panel keeps its own scroll position.
### Phone ≤ 40rem
```
← Back                     Unsaved  [Save]
Kennen Tempo                         (h1, sm display size)
[Standard ▾]  ⛔ Not legal · 3 problems ▸
2v2: legal
Legend
 ▯ Kennen, …                         [⋮]
Main Deck · 37 / 40
 ▯ Ion Arc            [−] 2 [+]      [⋮]
 …
┌ sticky bar above the tab bar ─────────────┐
│ [+ Add cards]                    [Discard]│  Add cards filled 48 px, flex 1
└───────────────────────────────────────────┘
```
- **Add cards** opens the search as a full-height sheet (H-698 shell, title "Add cards", Close). At the bottom of the sheet, a sticky tray: "Main Deck 37 / 40 · 52 cards" (muted, `tabular-nums`, not a live region) and **Done** (filled). Adding keeps the sheet open. Close, Done, swipe or Back all close it; the query is kept (SEARCH-072).
- The phone tab bar stays; the sticky bar sits on top of it (`bottom: calc(var(--tabbar-height) + env(safe-area-inset-bottom))`), and the page reserves that height at the bottom so the last row is never hidden.

## B3. Deck rows (`app-editor-row`, new)
`[thumb 32 × 45, --radius-sm] Name (--font-size-sm 600, one line, ellipsis) · [−] n [+] · [⋮]`
- Row height 52 px; thumbnail full colour (DECK-126), lazy, reserved aspect ratio, alt = card name; the text placeholder for missing art.
- **Steppers:** 36 px visual, 44 px hit. Names "Remove one Ion Arc" / "Add one Ion Arc". At 1 the minus becomes `delete` named "Remove Ion Arc" (DECK-116). Plus disabled at 999 with no tooltip needed. The number is `tabular-nums`, min-width 2ch, not a live region.
- **Single slots** (Legend, Chosen Champion): no stepper, only ⋮ (DECK-115).
- **⋮ menu** (Material menu, 44 px rows), in this order: **Move to `<zone>`** for each allowed other zone (DECK-114; zone labels Legend, Chosen Champion, Main Deck, Battlefields, Runes, Sideboard, as in `detail-view.ts`), **Move 1 to `<zone>`** when qty > 1, divider, **Card details**, **Remove from deck** (danger text colour). Accessible name of the trigger: "More actions for Ion Arc".
- **Zone headings** (`h2` inside the panel, `--font-size-sm` 600, sentence case): "Main Deck · 37 / 40" where the target comes only from SPEC-002 format data; without a target just "Main Deck · 37" (DECK-117). Empty zone: muted "No cards yet" (DECK-116 proposal). All six zones always show, Riot order.
- **Newly added row:** appended at the end of its zone (DECK-112); on add it gets a 1 s `--color-surface-raised` background that fades out (`--dur-slow`) so the user sees where it went; nothing under reduced motion. The panel does **not** scroll to it automatically (it would yank the user's eye from the results); the problems link (B4) does scroll.
- Name or thumbnail activates **Card details** (B6).

## B4. Legality and formats (top of the deck panel)
- **Format selector:** `mat-select`, aria-label **"Deck format"**, two options "Standard" and "2v2" (DECK-118). Changing it is a change ("Unsaved changes" appears) but not a card change.
- **Verdict line** (icon + text, never colour alone; OWN-004 / DECK-051 labels): `check_circle` "Legal in Standard" · `block` "Not legal in Standard · 3 problems" · `help` "Not fully checked". `role="status"` `aria-live="polite"`, and it only re-renders its text when the verdict or the format changes, so the problem count alone doesn't re-announce (DECK-117). Debounce ~150 ms after the last change.
- **Problems ▸:** a disclosure button after the verdict (`aria-expanded`). Desktop / tablet: expands an inline list under the line inside the panel (max 12rem, own scroll). Phone: opens the existing Rule check dialog / sheet ("Rule check: Standard", OWN-151). Each problem that names a card is a button that scrolls the deck to that row and focuses its first control; DECK-107 "Show cards" disclosures for long lists.
- **Other-format chip:** one chip "2v2: legal" / "2v2: not legal" / "2v2: not checked" (or "Standard: …" when the deck is 2v2). A failing chip is a button that opens that format's Rule check, accessible name "`<chip text>`. Open rule check for `<Format>`" (OWN-149 (c) reading); a legal chip is plain text. Never changes the format.
- Saving an illegal deck needs no extra step; no warning dialog.
- 2v2 team check, teammate picker and the sideboard-overflow warning are **not built** (RJ shelved them, answers part 6).

## B5. Result tile (`app-editor-result`, new; full colour)
```
┌──────────────┐
│          ×2  │  copies already in the draft, any zone; hidden at 0 (reuse app-count-badge)
│   card art   │  full colour, always (no ownership fill, no dimming)
└──────────────┘
Ion Arc                        --font-size-sm 600, two lines max
Own 3 · 2 in deck · 1 free     --font-size-xs muted; "Not owned" when N = 0
[+ Add]                        text button, 44 px, full tile width on phones
```
- Art: `defaultPrintingId` thumbnail, `loading="lazy"`, reserved `--card-aspect-ratio`, alt = card name, text placeholder on failure.
- **Add** puts one copy into the card's default zone (DECK-113): accessible name **"Add `<name>` to `<zone label>`"**. Feedback: the `×n` badge counts up with a scale bump 1 → 1.15 → 1 over `--dur-fast` (`--ease-out`); the deck panel's count and row update. No notice per add (default, proposed).
- **Adding a Legend when one is set** replaces it; polite status "`<new name>` is now the Legend." (DECK-113). Use a visually hidden `role="status"` region owned by the editor (separate from the verdict line).
- The tile body (art + name) is one button that opens **Card details** (B6); **Add** is a separate button after it in the Tab order.
- Ban: when `banStatus` for the draft's format is banned, a small "Banned" status label under the name (reuse `app-status-label`), text + icon.
- No copy cap: a fourth copy is allowed and shows as a legality problem (DECK-112).

## B6. Card details in the editor
- Reuse the Deck detail card dialog (desktop centred dialog; phone H-698 sheet) with the OWN-112 content, **full colour**, plus an **editor block** at the top under the art: "In this deck" with one row per zone the card is in (`<zone>` · stepper, or the single-slot label), and a **Add to `<zone>`** select + button for allowed zones (DECK-114) when it isn't in a zone yet. Changes apply to the draft at once (same as rows).
- No Move here / Fill with free copies / lock controls in the editor (those are Deck detail, saved-deck actions).

## B7. Save, Discard, leaving
| Moment | What shows | Spec |
|---|---|---|
| Save, existing deck, card change | writes, closes onto `/decks/<id>`; notice COPY-035: "Deck saved. 8 copies moved in from Main binder and 1 other place." (+ " 2 copies went back to Card Inbox." when any were released); "Deck saved." when nothing moved (no Undo). **Undo** when copies moved (COPY-035) | DECK-119, COPY-035 |
| Save with no change | closes, no write, no notice | DECK-119 |
| Save while saving | Save shows a 16 px progress ring in place of its label, `aria-busy="true"`, all editing controls stay usable but Save and Discard are disabled until it returns (default, proposed) | — |
| Save error (`DECK_LIMIT`, `DECK_TOO_LARGE`, `STORAGE_FULL`) | the editor stays, draft intact, error notice (danger) with the existing DECK-092/093 text | DECK-119 |
| Changed in another tab | dialog "This deck changed in another tab. Overwrite or reload?" **Overwrite** / **Reload**; Reload reopens the editor on the stored deck | DECK-094, DECK-119 |
| Locked on another device while open | Save refused: notice "Can't save card changes. This deck is locked."; draft kept until Discard | DECK-123 |
| Discard or any in-app navigation with changes | dialog title "Discard your changes to `<deck name>`?", actions **Keep editing** (default focus, outlined) and **Discard changes** (danger filled) | DECK-120 |
| Closing / reloading the browser tab with changes | the browser's own prompt (`beforeunload`) | DECK-120 |
| Discard, no changes | leaves at once (existing → Deck detail; new → Decks) | DECK-120 |
- The phone tab bar, the header nav, the back link and the system Back all go through the same guard. When the Add cards sheet is open, system Back closes the sheet first (H-698 B1), and only the next Back reaches the guard.

## B8. New deck (`/decks/new`)
- Same screen with an empty draft; every zone shows "No cards yet".
- **Title:** "New deck" until a Legend is added, then the Legend's full name, until the user types one (RJ, H-706 Q7; DECK-124). For a new deck only, the `h1` has a small `edit` icon button "Rename deck" that swaps it for a 40 px text field (1–80 characters after trimming; empty restores the default; Enter or blur commits, Escape cancels). Existing decks are renamed from Deck detail ⋮, not here.
- **Save** is `aria-disabled` until the draft has one card, with the visible helper "Add at least one card to save." under the header row on desktop and above the sticky bar on phones, linked with `aria-describedby` (DECK-124). Pressing it while disabled moves focus to the search field (desktop) or opens Add cards (phone) (default, proposed).
- **Empty results start state:** the search shows all cards by Name; on phones the deck page shows a centred empty state (deck mark) "Start with a Legend or any card." + **Add cards** (default, proposed copy).
- After Save: Deck detail of the new deck with the COPY-035 notice.

## B9. Deck stats in the editor (DECK-145; placement is owned by [[Brief H-731 Deck Stats Chart]] §5.2)
- **Defer to Brief H-731 §5.2 for everything about Deck stats in the editor.** It sits **at the top** of the deck panel (desktop), at the top of the Deck tab (tablet) and at the top of the deck list screen under the format row and legality line (phone), directly under the legality block and above the zone list, closed by default, with the live summary line while closed. It is not drawn in the diagrams above. This brief does not restate or change it.
- For this brief's layout the only effect is that the legality block is followed by that one disclosure row, then the zones.

## B10. States
| State | Shows |
|---|---|
| Sign-in gate closed | the gate panel, nothing read (DECK-110) |
| Loading (> 200 ms) | title placeholder, a skeleton toolbar and four skeleton tiles; the panel with six zone headings and no rows; no shimmer |
| Deck not found | the OWN-119 (b) page |
| Card data not loaded | the search area shows "Card search needs the card data, which isn't loaded." (default, proposed) with the existing retry pattern; the deck list still renders from the draft by name |
| Ban data not loaded | Ban status group hidden; the host notice "The ban list couldn't load, so ban status is unknown." |
| Every group hidden (live data before H-020) | the name field, Sort and the count line only; no empty filter row |

## B11. Tab order (desktop)
Back link → Discard → Save → (new deck: Rename deck) → search field → clear → Sort → filter buttons → chips → Clear all → **Skip to deck** (visible on focus, jumps to the format selector) → results (per tile: body, then Add) → deck panel: format → verdict → Problems → other-format chip → Deck stats disclosure (Brief H-731 §5.2) → zones (rows: name, −, +, ⋮). Tablet: the tabs come after the verdict line. Phone: header → format → verdict → Deck stats (Brief H-731 §5.2) → rows → Add cards → Discard.

## B12. Motion
Only: the badge bump (B5), the row highlight fade (B3), the H-698 sheet slide and the existing route cross-fade. Inline problem list opens with the existing `::details-content` pattern where supported. Everything rests under reduced motion. No motion on recounts.

## B13. Copy (new strings; RJ's words where marked, otherwise the specs' or default, proposed)
| String | Source |
|---|---|
| New deck · Edit cards · Add · Add cards · Find cards · Deck (n) · Done · Deck stats · Skip to deck · Rename deck | this brief / draft (default, proposed) |
| Search cards by name · Showing x of y cards · No cards match these filters. · No cards match “q”. · Clear search · Clear all · Filters · Show n cards · No cards match · Remove filter: … · Include rules text · Rules text · Any of · Fits these domains · Fits my Legend · Has any · Has all | SPEC-014 |
| Own N · M in deck · F free · Not owned · Add `<name>` to `<zone>` | DECK-125, COPY-077 |
| Unsaved changes · Discard your changes to `<deck>`? · Discard changes · Keep editing · Add at least one card to save. · Can't edit cards. This deck is locked. · Can't save card changes. This deck is locked. · `<name>` is now the Legend. · Edited · Edited after adding from the tournament | DECK-120, 123, 124, 113, OWN-124 |
| Deck saved. n copies moved in from … · n copies went back to Card Inbox. | COPY-035 |
| Start with a Legend or any card. · Card search needs the card data, which isn't loaded. | default, proposed |

## B14. H-711 acceptance (reviewer checks)
1. Decks shows **New deck** in the title row at 1440 and 390 and in the empty state; Deck detail shows **Edit cards** before ⋮ at ≥ 40rem and full width under the summary at 390 (OWN-122, OWN-123).
2. Locked deck: Edit cards is focusable; pressing it shows "Can't edit cards. This deck is locked." and the URL doesn't change; visiting `/decks/:id/edit` lands on Deck detail with the same notice (DECK-123). Read-only: `aria-disabled` with its reason.
3. 1440: two columns, deck panel sticky and scrolls inside; 1024 and 768: Find cards / Deck (n) tabs with the verdict line above; 390: deck is the page, Add cards opens a full-height sheet with the tray and Done; adding keeps it open.
4. Every result tile is full colour (owned or not) with "Own N · M in deck" text, " · F free" only when F ≠ N, "Not owned" at 0 (DECK-125; COPY-077 examples).
5. Add goes to the DECK-113 zone; Champion Units go to Main Deck; a second Legend replaces the first with the status "… is now the Legend."; a fourth copy is accepted and shows as a problem.
6. ⋮ offers only DECK-114 zones; Move 1 to … appears at qty > 1; − at 1 is a delete icon named "Remove …"; no confirm on removal.
7. Format selector "Deck format" switches Standard / 2v2 live; one other-format chip; verdict line announces only when the verdict changes (screen reader or snapshot check); Save works on an illegal deck with no extra step.
8. "Unsaved changes" appears on the first change; Discard, a tab tap, the back link and system Back all show the DECK-120 dialog with Keep editing focused; reload shows the browser prompt; no prompt without changes.
9. Save: lands on Deck detail with the COPY-035 notice (with **Undo** when copies moved); a no-change Save writes nothing.
10. New deck: title "New deck" → the Legend's name after adding a Legend; rename in place; Save `aria-disabled` with "Add at least one card to save." until a card is in.
11. Deck stats disclosure is placed as Brief H-731 §5.2 says (top of the panel, Deck tab and deck list screen, under the legality block), closed by default, and shows the same figures as Deck detail for the same cards.
12. Edited chip on a tournament copy's tile and header after a card Save; not on imported or new decks.
13. Keyboard-only run through B11 order; all targets ≥ 44 px at 390; contrast ≥ 4.5:1 for "Own …" muted text on `--color-surface` in light and dark; no console errors; reduced motion: no badge bump, no row fade.

---

# Part C. Version history and fork (SPEC-006 section Q; OWN-127, OWN-128)

- **Entry:** Deck detail ⋮ → **Version history** on every deck, locked and read-only included (OWN-127).
- **Where (default, proposed):** its own route `/decks/:id/history` (Back works, a link can return to it, the fork notice's "page stays" is natural), with the same back link pattern ("Back to `<deck>`"). Spec-writer to record the route (follow-up).
- **List:** newest first. Each version is a row card: "Version 7 · Current" (the Current tag is an outlined chip), date and local time (OWN-090 format), up to 3 change lines ("Added 2 Ion Arc to Main Deck", "Moved 1 Gust from Main Deck to Sideboard"), then "and n more" as a disclosure (DECK-130, DECK-131). The oldest kept version is labelled "Oldest kept version" (DECK-137 (a)). Version 1 labels: "Imported", "Added from `<event>`", "Created", "Duplicated from `<name>`", "Before version history", "Forked from `<name>`, version `<N>`" (DECK-136, 143).
- **Row actions:** **View** (text button) and **New deck from this version** (text button, `call_split` icon, 44 px, accessible name "New deck from version `<N>`", OWN-128).
- **Desktop ≥ 64rem:** list left (minmax(0, 1fr)), the opened version on the right in a 24rem sticky panel like the editor's deck panel: zones read-only (the SPEC-005 List view rows, no fill), then **Restore this version** (outlined) and **New deck from this version**. Current version: no Restore. **Below 64rem:** View opens the version in the H-698 sheet (phone) or a dialog (tablet).
- **Restore:** confirm "Restore version `<n>`? Your deck's cards will match it." **Restore** / **Cancel**; after: "Restored version `<n>`." + the COPY-035 sentences (DECK-132). Locked deck: Restore stays focusable, press → "Can't restore. This deck is locked." (DECK-135). Read-only deck: `aria-disabled` with the OWN-119 (c) reason.
- **Fork:** no confirmation; notice "New deck created from version `<N>`." with **Open** (10 s), the page stays (DECK-144). Never disabled by a lock.
- **Accept:** history reachable from ⋮ on a locked deck; list shows numbers, times, ≤ 3 change lines + "and n more"; restore adds a new top version labelled "Restored version n"; fork works on a locked deck and shows the Open notice; 390 layout uses the sheet; all actions ≥ 44 px.

---

## Builder notes
- **Reuse:** `shared/card-sheet` (H-698 shell, swipe, Back), `dialog-history`, `app-count-badge`, `app-status-label`, `app-empty-state`, `app-icon` (add only the glyphs used: `tune`, `call_split`, `delete`, `edit`, `add`, `block`, `check_circle`, `help`), `card-art` lazy image rules, the Collection toolbar sticky rule, `deck-card-content.ts` for B6, `detail-view.ts` zone labels, `scoped-transition.ts` / motion tokens, `noticeOptions()` for every notice.
- **New components:** `app-card-search` (field, groups, menus, chips, count line, phone sheet; inputs: host, base set, groups to show, sorts; output: `CardSearchQuery`), `app-number-chips` (Cost / Might rows), `app-editor-result`, `app-editor-row`, `app-deck-editor` page, `app-version-history` page (Part C).
- **Search logic** is the pure `searchCards(input, query)` of SPEC-014; the component never filters on its own.
- **Tokens:** no new colours. Possibly one size token `--editor-panel-width: 24rem` (default, proposed).
- **Styleguide:** add previews for the search bar with every group populated (fixture values), the phone Filters sheet, an editor result tile in each ownership-text case, and an editor row (stepper, single slot).
- Quick check list for every screenshot: 1440, 1024, 768, 390; dark and light; reduced motion; keyboard Tab order; console.

## Open choices for RJ (all default, proposed; build as written unless RJ changes them)
1. Deck stats in the editor as a closed-by-default disclosure at the top, as [[Brief H-731 Deck Stats Chart]] §5.2 decides (B9).
2. No notice per Add; the badge and the deck panel are the feedback (B5).
3. Version history as its own page `/decks/:id/history` (Part C).
4. New deck empty-state line "Start with a Legend or any card." (B8).
5. A newly added row flashes once in the deck panel but the panel doesn't auto-scroll (B3).
