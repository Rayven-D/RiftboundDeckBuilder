---
tags: [ui, brief, decks]
status: accepted
date: 2026-11-25
owner: ui-engineer
for: H-251
builds: H-060 (Decks list), H-254 (Deck detail), with H-155 (engine) and H-253 (Import deck save)
specs: ["[[Your Decks Ownership View]]", "[[Shared Cards and Lock-in]]", "[[Deck Import]]", "[[My Collection]]", "[[Accounts and Sync]]"]
---
# Decks and Deck detail: design brief

> **Status: RJ answered on 2026-11-25 (H-260): all defaults, plus the additions in §13a.** The answers go to
> `spec-writer` in **H-252**, which writes them into SPEC-005 / SPEC-006 / SPEC-008 before
> `builder` starts H-060 and H-254. Until RJ answers, every recommended default below is the
> working assumption. Nothing here changes an ownership rule: the engine
> (`web/src/app/core/decks/`) stays the single source of numbers and labels.
>
> **Component spec:** [[Decks Components]] (tokens, sizes, states, accessible names, keyboard,
> motion and copy per component). Its pixel and token values win over the sketches here; this
> note wins on behavior.
>
> **Copy as built after H-1422 (RJ 2026-12-13, "Bugs + all copy as proposed"; UI sweep 2026-12-13):** no lede on
> /decks or /decks/:id/history, no signed-out subheader on /decks/:id; tile and header verdicts "Legal in Standard" /
> "Not legal in Standard" (no date, no "today"); tile line "34 of 66 available" / "66 of 66 locked in"; tile hint
> "2 free copies"; the detail header keeps "34 of 66 copies available" with the meter and the cards line, no % chip;
> the Missing panel starts at its list (counts in the header only); lock notice "Can't lock. Missing 11 copies." (the
> Missing panel's number) and no hidden "cards short" description on the toggle; "Cards and copies stay put until you
> unlock." / "Kennen Tempo unlocked."; banners "Collection couldn't be read." (list) / "Collection unreadable." (detail),
> "Locks unreadable.", "Ban list unavailable."; "Deck not found" with the back link only (no sentence, no button) on
> /decks/:id, /history and /edit; zone empty line "Empty"; "Card removed."; Rule check "Not checked" lines one per rule
> ("Signature cards not checked: 3", "Set legality not checked: 31", "Domains not checked (no Legend data).") with Show
> cards buttons named for their line; history "Restore", "New deck from this", "Oldest", "Restored.", "Deck created.",
> View buttons named "View version N"; tile names are level-2 headings on /decks. The wireframes and option lists
> below keep older wording as history; these strings win.

## Summary
- **v0.6 (H-664, RJ 2026-11-26): locks are per card name.** The per-name Lock / Unlock control is in the card dialog only; tiles and rows show a small lock icon for a locked name; a deck is locked when every name is; the "Locked · n cards short" state and its warnings are gone; removals that hit a lock show a confirmation. See §9 "Card-name locks" and §8; the older sections below are corrected where marked.
- **Decks (`/decks`)** becomes a grid of **deck tiles**: Legend art on the left (*superseded, H-321:* RJ
  picked choice 1 (c), the art **filled left to right by the deck's copies, A of R**, with the user's own
  **completion %** next to it; SPEC-005 0.11.1 OWN-100, OWN-101 (d)), then name, source line, an **ownership chip** (Ready to build /
  Partly available / None available; none on a locked complete deck) and, for a locked deck, a
  separate **lock badge** next to it (no date; RJ 2026-11-25, H-382 (2)), the copies line ("34 of 66 copies
  available"), legality and ban flags, and "Updated Nov 22, 2026". A sticky toolbar holds search,
  ownership and lock filters (SHARE-051) and sort (OWN-006). The Import deck FAB stays as built (OWN-094).
- **Deck detail (`/decks/:id`)** = header (name with the **icon-only lock toggle** right after it, source, legality, summary,
  Copy missing list, ⋯ menu; H-662, RJ 2026-11-26) and the six sections in Riot order (OWN-011) as card-tile
  grids with the full / darkened / left-to-right fill (OWN-030…036). On desktop a **sticky aside**
  holds the summary and the missing list. On phones the missing list sits under the summary and
  is collapsed when it has more than 10 lines (OWN-051).
- **Card details open in a dialog** (as on Collection), not an inline expand (choice 8). It holds the
  card info, the SHARE-043 breakdown, the owned printings (OWN-041) and the other decks.
- Locked decks: "Locked" badge with a lock icon, labels "… locked in", and "Locked · n cards
  short" in the warning color when short (SHARE-041) on the **tile**, with no date. **Deck detail shows only the
  lock icon toggle after the name, no badge and no date** (RJ 2026-11-26, H-662).
- Every state is covered (§9, §10): gate, loading, empty, no filter match, ownership unavailable,
  locks unreadable, card data not loaded, ban data not loaded, read-only, deck not found, empty
  deck, unknown card, preview card.
- **28 open choices for RJ** (§13). **Spec gaps and contradictions** for H-252 are in §14.

## 1. Purpose and user goals
Decks answers the product's main question ([[Product Vision]]): *which decks can I build right
now, which are close, and exactly which cards am I missing?* A deck is a list someone else built
that the user wants to own ([[ADR-0006 Two Imports - Collection and Decks]]).

| Goal | Where it's answered |
|---|---|
| "Which of my decks can I build today?" | Deck list: ownership chip + Ready to build filter (SHARE-051) |
| "How close is this deck?" | Deck tile copies line; deck header summary (OWN-050) |
| "What exactly am I missing?" | Deck detail missing list + Copy missing list (OWN-051…053) |
| "Which cards are contested between my decks?" | Other decks in the card dialog or panel only (SHARE-043); no line on the tile or row (SHARE-042, v0.5, H-663) |
| "I've built this one, stop counting its cards elsewhere" | Lock in / Unlock (SHARE-020…023) |
| "Is this deck legal, is anything banned?" | Legality label and ban flags on the tile; ban label per card (OWN-004/015) |

Direction A holds ([[Design Direction]]): calm, dense, slate chrome, teal accent, Archivo
headings, art as the centrepiece. **App screens stay a dense tool**: no hero, no motion on load.
Collection is all full-color art. Decks is where the darkening and the partial fill live, so the
contrast between the two pages is the point. Owned cards glow, missing ones recede.

## 2. Principles
1. **The engine speaks, the UI renders.** Every number and label comes from `DeckTileSummary`,
   `DeckOwnershipView`, `OwnershipCard`, `canLock()` and `lockCheckMessage()`. The UI never
   re-derives a count (OWN-073, SHARE-071).
2. **Ownership is never color alone** (OWN-033): every fill has a text label and a state icon.
   Every badge has an icon and text.
3. **Only the art is darkened** (OWN-031/034). Names, counts, ban labels and rules text keep full
   contrast in every state.
4. **Same patterns as Collection:** the same toolbar, count line, notice lines, banners, dialog
   shell, FAB, empty state, status label and count badge. A user who learned Collection already
   knows Decks.
5. **Counts, plus one percentage: the user's own completion** (OWN-007, OWN-054, OWN-101, ADR-0003).
   *Superseded (H-321):* this brief first said "never percentages". RJ changed that (H-260 #1,
   2026-11-25; H-320, 2026-11-25): the user's own completion % (`floor(100 × A / R)`, 1–99 unless
   empty or complete) shows in **exactly two places**, the deck tile and the Deck detail header's
   copies line ("34 of 66 copies available · 51%"), and **not** on the Missing tab, the Card tab, a
   dialog, the section bar or Collection. See [[Your Decks Ownership View]] 0.11.1 OWN-101 (d),
   OWN-010 (f), OWN-054, OWN-111 (c). Still no score, rank, sort or filter by it, and no meta
   comparison (ADR-0003). No separate progress bar (choice 3); the tile's Legend art fill is the
   only visual of it (OWN-100).

## 3. Decks list: layout
Content uses the app edges (`--content-max-width` 72rem, `--content-gutter`).
```
Desktop 1440 (content 1152px)
Rift Builder   [Decks]  Collection  Tournaments                    ☀  (T) Tester ▾
──────────────────────────────────────────────────────────────────────────────────
Decks
3 decks                                                     (count line, role=status)
┌ sticky toolbar ─────────────────────────────────────────────────────────────────┐
│ [⌕ Search decks ............]  [All] [✓ Ready to build 1] [◐ Partly 1] [○ None 0] │
│                                [🔒 Locked ▾]  [Filters ▾]          Sort [Last updated ▾] │
└─────────────────────────────────────────────────────────────────────────────────┘
 Ready to build ✕   Legal in Standard ✕   Clear filters        (active filter chips, only when any)
┌───────────────────────────────┐ ┌───────────────────────────────┐ ┌──────────────── …
│┌──────┐ Kennen Tempo          │ │┌──────┐ Kai'Sa, Daughter of…  │ │
││Legend│ 1st, Regional Champ… │ ││Legend│ Imported              │ │
││ art  │ [◐ Partly available]  │ ││ art  │ [🔒 Locked] badge only│ │
││ 63:88│ 34 of 66 copies avail.│ ││(full)│ 54 of 54 copies locked│ │
│└──────┘ Not legal in Standard │ │└──────┘ Legal in Standard as… │ │
│         ⛔ 1 banned card      │ │         Updated Nov 22, 2026  │ │
│         Updated Nov 22, 2026  │ │ (no ownership chip, no date)  │ │
└───────────────────────────────┘ └───────────────────────────────┘ └──────────────── …
                                                              [⇧ Import deck]  (FAB, as built)
```
- **Grid** (choice 4): `repeat(auto-fill, minmax(22rem, 1fr))`, gap `--space-4`: 3 columns at 1440
  (1152px), 2 at 1024 and 768, 1 on phones. Tiles in one row share a height (grid stretch).
- **Toolbar:** sticky under the header, the same translucent bar as Collection's (its rule
  reused). Desktop row 1: search (max 20rem), then the ownership segmented chips. Row 2 (or the same
  row when it fits): Lock filter, Filters menu (Legality, Source; choice 5), Sort on the right.
- **Phone < 40rem:**
```
Rift Builder                                ☾
Decks
3 decks
┌ sticky ───────────────────────────────────┐
│ [⌕ Search decks ..........] [⚲ Filters 1] [⇅] │
└───────────────────────────────────────────┘
 Ready to build ✕   Clear filters
┌───────────────────────────────────────────┐
│┌─────┐ Kennen Tempo                       │
││art  │ 1st, Regional Championship: Eu…    │
││4.5rem│ [◐ Partly available]               │
│└─────┘ 34 of 66 available                 │
│        Not legal in Standard               │
│        ⛔ 1 banned card · Nov 22, 2026     │
└───────────────────────────────────────────┘
                              [⇧ Import deck]   (collapses to icon while scrolling down)
[ Decks | Collection | Tournaments | (T) ]
```
  The Filters button opens a full-screen dialog (phone) holding Ownership, Lock, Legality and
  Source as radio groups, with "Show N decks" and "Clear filters". Sort is an icon button with a
  menu, as on Collection.
- **No virtual scroll** (at most 200 decks, DECK-092): render every tile, with
  `content-visibility: auto` and a reserved `contain-intrinsic-size` so it stays smooth (OWN-084,
  COLL-093). The scroll position is kept on Back from a deck (COLL-093). Filter or sort changes go
  back to the top.

## 4. The deck tile (OWN-002, SHARE-050/051)
```
┌──────────────────────────────────────────┐
│┌────────┐  Kennen Tempo                   │  name: --font-size-md 600, 2 lines max
││        │  1st, Regional Championship: …  │  source line: xs muted, 1 line (OWN-003)
││ Legend │  [◐ Partly available] 34 of 66  │  ownership chip + copies line (choice 1/3)
││  art   │      copies available           │  (a locked deck: lock badge next to the chip, no date)
││        │  Not legal in Standard today    │  legality label, sm muted (OWN-004)
│└────────┘  ⛔ 1 banned card              │  ban flag (choice 2)
│            Updated Nov 22, 2026          │  xs muted (OWN-002, OWN-090)
└──────────────────────────────────────────┘
```
- **Whole tile is one link** to `/decks/:id` (OWN-002 "clicking the tile opens the deck view").
  Hover: `.lift`. Focus: the global ring around the tile.
- **Legend art** (choice 1, recommended): the deck's Legend card, `app-card-art` with **that card's
  own** `state` / `fill` from the Legend section's `OwnershipCard`, decorative. So the art follows
  the page rule "cards you own are in full color". No Legend → `app-deck-mark` on
  `--color-surface-raised` in the same 63:88 box. Width 6rem on desktop and 4.5rem on phones,
  thumbnail URL only, lazy-loaded. **This needs OWN-082 changed** ("The Decks list shows no card
  images") in H-252. *Superseded (H-321):* RJ picked choice 1 (c): the art is filled by the **whole
  deck's** A / R, not the Legend card's own state, and the tile shows the user's own completion %
  ("51%", 16 px, weight 600) next to it (SPEC-005 0.11.1 OWN-100, OWN-101 (d)).
- **Ownership chip** (`app-deck-status-chip`), from `ownershipFilter`, and **lock badge**
  (`app-lock-badge`, `lockBadge`, no date, OWN-102; RJ 2026-11-25, H-382 (2)). The badge is its own
  element next to the chip, never a chip variant; the lock date is only in the Deck detail header
  (SHARE-041). Chip and badge sit in the same wrapping row, chip first:

| `ownershipFilter` | Chip | Lock badge | Copies line (verbatim `ownershipLine`) |
|---|---|---|---|
| `ready` (unlocked) | filled accent, `check_circle`, **Ready to build** | none | "66 of 66 available" |
| `partial` (unlocked) | accent outline, `contrast`, **Partly available** | none | "34 of 66 available" |
| `none` (unlocked, R > 0) | neutral outline, `radio_button_unchecked`, **None available** | none | "0 of 66 available" |
| `none` with R = 0 | neutral outline, **None available** | none (or **Locked** if locked) | "No cards to count" |
| `locked` (locked, complete) | **no chip** | `lock`, **Locked** | "54 of 54 copies locked in" |
| ~~locked + short~~ (**removed in v0.6, H-664**: a locked deck is never short; a deck with only some names locked is an unlocked row above, no badge) | | | |
| `unavailable` (after H-155) | no chip | **Locked** if the deck is locked, else none | "Ownership unavailable" |

  The chip text for `ready` / `partial` / `none` uses the SHARE-051 filter option names, so the tile
  and the filter use the same words.
- **Legality:** `legalityLabel` verbatim, `--font-size-sm` muted. `illegal` gets the `block` icon in
  `--color-danger`. `incomplete` ("Not fully checked") gets `help`, muted, never a legal color
  (LEGAL-R04, OWN-091). `legal` gets no icon and no color: "legal" is not shown as success, so it
  isn't read as an endorsement.
- **Ban flag** (choice 2, recommended): from the deck view's cards, "1 banned card" / "3 banned
  cards" (`block`, `--color-danger`) and "1 card banned from Dec 15, 2026" (`schedule`,
  `--color-warning`, earliest upcoming date). Hidden when nothing is banned or upcoming, and when the
  ban data didn't load (the page notice covers it, §9).
- **Read-only deck** (DECK-091): a small "Read-only" text tag after the name (no icon, muted).
- **Accessible name:** the link's content read in order, with the decorative art hidden. Name as
  `aria-labelledby`, everything else via `aria-describedby`, so a screen reader announces "Kennen
  Tempo, link" and then the details. See [[Decks Components]] §2.

## 5. Filters, search and sort (OWN-005, OWN-006, SHARE-051)
- **Search** "Search decks" (placeholder) / accessible name "Search decks by name": case- and
  accent-insensitive substring on the deck name, debounce 150ms, `/` focuses it, Escape clears it.
- **Ownership** (single select, segmented chips with counts, choice 6): **All** · **Ready to build**
  · **Partly available** · **None available**. URL `own=ready|partial|none`.
- **Lock** (single select menu or 3-way chip): **All decks** · **Locked** · **Not locked**. URL
  `lock=locked|unlocked`. It's independent of Ownership (a short locked deck matches both).
- **Filters menu** (choice 5): **Legality**: "Legal in Standard", "Not legal in Standard",
  "Not fully checked" (OWN-006 wording, no date); **Source**: "Imported", "From Tournaments". URL
  `legality=legal|illegal|incomplete`, `source=user|tournament`.
- **Sort:** **Last updated** (default) · **Name A–Z** · **Date added**. URL `sort=name|added`, and
  the default is omitted.
- **Count line** (`role="status"`): "3 decks" (singular "1 deck"); with any filter or search:
  "Showing 2 of 3 decks". This replaces the placeholder "3 decks saved."
- **Active filter chips** under the toolbar: one removable chip per active filter, with
  `aria-label` "Remove filter: Ready to build", then a text button **Clear filters**.
- ~~**Hint for a locked deck under Ready to build** (choice 7)~~ **removed by H-1422 (D3)**: no hint row. With no
  match, the empty card offers **Clear filters** and **Show locked decks** once each (the chip row's Clear filters
  hides while it shows, DECK-C1).
- Unknown URL values are dropped with the notice line **"1 filter value not found and was
  ignored"** (COLL-062 wording; the spec is silent for Decks, §14).

## 6. Deck detail: layout (OWN-010, OWN-011)
> Sketches updated 2026-11-26 (H-477) to match the build: header actions top-right from 40rem (H-475), the
> summary lines in the header (OWN-010 (f)), the desktop panel with Card / Missing tabs (H-260), the view toggle
> in the section bar (§13a (5)), and the reason-line alignment decided below (built in H-520).
> [[Decks Components]] §5 has the sizes.
```
Desktop 1440 (content 1152px), unlocked deck, 3 cards short  (v0.17, H-668 / H-669: no actions block)
← Decks
┌ title row (one row at every width; never wraps) ───────────────────────────────────────────────────────┐
│ Kennen Tempo (H1, Archivo xl, max 2 lines, then "…")                          [🔓 44×44] [⋮ 44×44]    │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
│ 1st, Regional Championship: Europe · Nov 6 –   │        [🔓] = Lock deck (aria-label); no visible reason line (H-670)
│ Nov 8, 2026 · ASC Evansrhim · Source ↗         │        ⋮ = Copy deck list, Download .txt, Duplicate,
│ ⛔ Not legal in Standard   Rule check           │            Rename, divider, Delete
│ 34 of 66 copies available (meter; no % chip)   │
│ 18 of 32 cards fully available                 │
└────────────────────────────────────────────────┘
┌ sticky section bar ──────────────────────────────────────────────────────────────────────────────────┐
│ Legend · Champion · Main 39 · Battlefields 3 · Runes 12 · Sideboard 10        [▦ Card view|☰ List view]│
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
Legend · 1 card · 1 available                          ┌ panel (sticky) ───────────────┐
┌─────┐                                                │ [ Card ][ Missing ]   (tabs)  │
│ art │                                                │ Card: the selected card's     │
└─────┘                                                │ info, SHARE-043 breakdown,    │
Chosen Champion · 1 card · 0 available                 │ printings, other decks        │
…                                                      │ Missing: lines per section,   │
Main Deck · 39 cards · 12 available                    │ Missing · 11 copies [⧉ Copy…▾]│  (H-669: heading row, right-aligned; wraps under the heading at 1280)
┌────┐┌────┐┌────┐┌────┐┌────┐   5 columns             └───────────────────────────────┘
│ ×3 ││    ││ ×2 ││    ││ ×3 │
│art ││art ││art ││art ││art │
└────┘└────┘└────┘└────┘└────┘
Lightning…  Hextech…
[◐ 1 of 3 available]
⛔ Banned
(H-663: no "Also in 2 other decks · 1 locked" line on a tile or row; that is in the card dialog or panel only)

Locked deck (H-662): the toggle after the name is a closed lock [🔒] = Unlock deck; no badge, no date, no reason line
│ Kennen Tempo [🔒]                                                    │      [⋮]
```
- **v0.17 (H-668 to H-671, RJ 2026-11-26, in chat; SPEC-005 0.17) supersedes the next three bullets and the phone sketch below where they differ:**
  - **Title row, every width:** name · lock toggle · ⋮ on one row that never wraps; the toggle and ⋮ are 44 × 44 and pinned right (builder default), the name takes the rest and wraps to **2 lines then an ellipsis**. When cut it is `role="button"` `tabindex="0"` `aria-expanded`: tap / Enter / Space shows the full name (the row grows, the buttons stay), blur or Escape returns to 2 lines. A name that fits is not interactive. Focus order: name (when cut), lock toggle, ⋮. There is **no actions row** and no top-right actions block (RJ: "move this menu up to match the name row … Let's utilize that space"; "wrap the long names. If the name exceeds two lines, use ellipses"; "tapping it will reveal the full name. Losing its focus will revert it back to two lines with ellipses").
  - **Copy missing list is in the Missing area, never the header:** on the Missing panel's heading row, right-aligned, from 64rem (wraps under the heading when it doesn't fit, as at 1280, where the panel is about 290 px wide; a smaller button is not asked for); below 64rem under the missing list (RJ: "This should move into the 'missing' area. Mobile already does this").
  - **No reason line:** the "Lock in needs every card available: n cards short" line is gone at every width (RJ: "Remove it to save space"); since H-1422 (DECK-C4) it is not a hidden description either when cards are missing. An incomplete deck's toggle is operable and shows the notice "Can't lock. Missing `<x>` copies." (x = missing copies, the Missing panel's number). The long H-477 reason-line argument below is history.
  - **Notices open at the top** of the page, centred: under the sticky header, and on phones with no dialog open over the top bar (SPEC-010 SYNC-161, (i)).
- **Header from 40rem (H-475, RJ 2026-11-25; superseded by the v0.17 bullet above for the actions):** a wrapping flex row (`.header-top`). Left, `.header-main`: name,
  description (if any), source line, meta row, summary lines. Right, `.actions`: Copy missing
  list + chevron · More, top-aligned with the name and flush with the content's end edge. **Since H-662 (RJ
  2026-11-26) the lock is the icon toggle right after the name, not a badge in the meta row and not in the actions.** When both sides can't fit (a
  long name or a narrow tablet, about 768 and below) the actions **wrap under the summary lines**, starting at the
  page gutter, never overlapping. The actions follow the summary in the DOM, so focus goes the lock toggle (after the name) → Rule check →
  Copy missing list → More copy options → More actions.
- **Reason line (decision, H-477, 2026-11-26): start-aligned under Lock in, at every width from 40rem.** *Superseded in
  part by H-662 (2026-11-26): Lock in is now the toggle by the name, so "under Lock in" no longer applies; where the line
  sits is SPEC-005 Open question 21 (not decided).* Its box
  spans exactly the actions row (left edge = Lock in's left edge, right edge = More's right edge); the text starts
  at the left and wraps inside the row; it adds no width to the row. Reasoning:
  1. **Proximity to its owner.** The line says why *Lock in* is disabled (`aria-describedby` ties it to that
     button). Start-aligned, its `help` icon sits straight under Lock in's `lock` icon. End-aligned, a short
     reason hangs under Copy missing list and More and reads as if it were about them; at 768 (actions wrapped to
     the left) it also floats mid-page, away from everything it belongs to.
  2. **One rule, no wrap detection.** Whether the actions sit top-right or wrap under depends on the name length
     and which buttons show, so no media query can tell the two cases apart. Start alignment is right in both and
     matches the phone layout (reason under the full-width Lock in).
  3. **Clean edges.** The actions block has a hard left edge (Lock in) and a hard right edge (More, flush with
     the content edge at 1440 / 1024). A start-aligned line in a row-wide box shares the left edge and never
     passes the right one. The built box started 8px left of the row (and of the page gutter when wrapped,
     `x = 8` at 768) because of the `-space-2` start margin, so a longer reason ("Locked decks could not be read"
     beside a lone Lock in, two lines) could show outside the gutter.
  4. **Reading.** Muted help text that wraps reads best ragged-right; end-aligned wrapped lines are harder to scan.

  Built end-aligned in H-475; H-520 changes it.
- **Desktop ≥ 64rem** (choice 12): two columns, `minmax(0,1fr) 20rem`, gap `--space-6`. The aside is
  sticky at `top: header + section bar + --space-4`, with `max-height` set to the rest of the
  viewport and its own scroll.
- **Tablet 40–64rem:** one column. The summary lines stay in the header; the missing list is its own panel under
  the header, collapsed when it has more than 10 lines (OWN-051). Copy missing list sits under that list (v0.17, H-669: not in the header).
- **Phone < 40rem:**
```
← Decks
Kennen Tempo (2 lines max, "…")  [🔓] [⋮]   title row; toggle and ⋮ 44×44, pinned right (🔒 closed when locked)
1st, Regional Championship: Europe · Nov 6 – 8, 2026 (wraps)
⛔ Not legal in Standard · Rule check
34 of 66 copies available (meter; no % chip, H-1422 DECK-C3)
18 of 32 cards fully available
(no reason line since H-670; notices open at the top of the page, H-671)
┌ Missing cards ───────────────────┐
│ ▸ Missing: 14 lines, 32 copies   │   collapsed > 10 lines
│ [⧉ Copy missing list|▾]          │   44px halves (H-461)
└──────────────────────────────────┘
┌ sticky, scrolls sideways ────────┐
│ Legend · Champion · Main 39 · Ba…│ [▦|☰]
└──────────────────────────────────┘
Main Deck · 39 cards · 12 available
┌──────┐ ┌──────┐   2 columns
│ ×3   │ │      │
└──────┘ └──────┘
[ Decks | Collection | Tournaments | (T) ]
```
  No FAB on the detail page (OWN-094 is the list only).
- **Section bar** (choice 13): in-page links to each section (`#zone-main` etc.) with counts, sticky
  under the header, sideways scroll on phones. The current section gets `aria-current="location"`
  (IntersectionObserver). Empty sections stay in the bar, muted.
- **Document title:** "<deck name> · Rift Builder".

## 7. Sections and card tiles (OWN-011…017, OWN-030…040, SHARE-040/042)
- **Six sections always, in this order:** Legend, Chosen Champion, Main Deck, Battlefields, Runes,
  Sideboard (`view.sections`, `ZONE_ORDER`). Heading `<h2>`: "Main Deck · 39 cards · 12 available",
  or "… locked in" in a locked deck (OWN-011). Counts are `section.required` and
  `section.allocated`. While ownership is unavailable, only "Main Deck · 39 cards". An empty
  section shows the muted line **"Empty"** (H-1422 E8b).
- **Card grid:** `repeat(auto-fill, minmax(var(--tile-min), 1fr))` (9rem), gap `--space-4`
  (`--space-3` on phones): 5 columns in the desktop main column at 1440, 4 at 1024 and 768, 2 on
  phones. Tiles keep the deck's stored order (OWN-012).
- **The card tile** (`app-deck-card-tile`, which replaces today's `app-card-tile`):
```
┌──────────────┐
│          ×3  │  count badge: required in this zone (OWN-040; hidden at 1, choice 10)
│    art       │  full / partial (left→right, 1px divider) / none (grayscale, 55%)
│  (63:88)     │  OWN-030…032; placeholder gets the same treatment (OWN-036)
└──────────────┘
Lightning Rush               name, sm 600, 2 lines max
Spell · Unit?                type verbatim (OWN-014); "Card no longer in the card data" for unknown
[◐ 1 of 3 available]          chip: tile label first part (OWN-033, SHARE-040)
2 of 3 in this deck          split suffix on its own muted line (only when split)
                             (H-663: no shared line; SHARE-042 MUST NOT. Remove `.shared` and its `stacks` icon)
⛔ Banned  ban label (OWN-015; H-1422 C33: no date; upcoming "Banned from Jan 5", no year), app-status-label
[Preview]                    OWN-017 flag chip, when isPreview
```
  - The whole tile is **one button** that opens the card dialog (§8). Hover `.lift`, focus ring.
  - **Chip label split:** the engine's `label` is "2 of 2 available · 2 of 3 in this deck" for split
    cards. The chip shows the part before " · ". The "2 of 3 in this deck" part is a muted line
    under it, because the full string doesn't fit a 150px tile. The accessible name keeps the whole
    label.
  - **Battlefields:** the same 63:88 box with `landscape` set from `card.category ===
    'battlefield'`, so the art is letterboxed, never cropped (OWN-081 BLOCKED on H-020; the
    `app-card-art` landscape input exists).
  - **Ownership unavailable** (OWN-062/063): full color, no chip, no split line,
    nothing darkened (`label === ''`).
- **Never** a darkened ban: a banned card you own in full is full color with the ban label (design
  decision 3).
- **Fill motion** (OWN-035): when the fill changes while the view is open (import in another tab),
  `clip-path` animates over `--dur-med` (220ms is over the 200ms cap, so use **180ms**) with
  `--ease-out`. It's instant under reduced motion and on first render.

## 8. Card dialog (OWN-014, OWN-041…045, SHARE-043)
Recommended in place of the inline expand (choice 8). It uses the same shell as Collection's
`app-card-dialog` (size, phone full screen, focus, Escape, `[` / `]` stepping through the deck's
tiles on desktop). The opener is the tile button with `aria-haspopup="dialog"`, so OWN-038's
`aria-expanded` turns into this (H-252).
```
┌ Lightning Rush                                       [‹][›] [✕] ┐
│ ┌──────────┐   Main Deck · 1 of 3 available                      │
│ │ full art │   (2 of 3 in this deck · Main Deck 2 of 2 ·          │
│ │ in full  │    Sideboard 0 of 1)          ← only when split     │
│ │ colour   │                                                     │
│ └──────────┘   This deck                                          │
│ ⛔ Banned        Owned 2 (1 excluded)          (H-1422 K3)         │
│   Nov 23, 2026  Locked elsewhere 1                                │
│                 Available 1                                        │
│                 Needs 3                                            │
│                 Locked in 3   (v0.6: when this name is locked)     │
│                 [🔒 Lock these copies]   ← v0.6, H-664: the ONLY place of the Lock / Unlock control │
│                 Available … (1 extra)            (when extra > 0) │
│                                                                    │
│                 Your printings                                     │
│                   OGN-012 ×1 ↗   (no group heading, H-1422 DECK-C7)│
│                 Owned · excluded from decks                        │
│                   OGN-012a Foil ×1 · Collector                     │
│                 (or "You don't own this card", OWN-043)            │
│                                                                    │
│                 Other decks using this card                        │
│                   Jinx Aggro · needs 2 · Locked, holds 2 ↗         │
│                   Draven Midrange · needs 3 · Not locked ↗         │
│                 (hidden when no other deck uses it, H-1422 K5)     │
│                                                                    │
│                 Card                                               │
│                 Spell · Spell   Domains: Fury   Energy 2           │
│                 <rules text, verbatim, plain>                      │
└────────────────────────────────────────────────────────────────────┘
```
- The art is in full colour (SPEC-005 0.45 OWN-171, RJ 2026-12-14, built H-1471; it was the tile's `state` / `fill`), at `fullUrl` (OWN-016), alt = card name.
- Breakdown lines are the SHARE-043 strings word for word, built from `OwnershipCard`
  (`ownedForDecks`, `ownedExcluded`, `lockedByOthers`, `available`, `cardRequired`,
  `heldByThisDeck`, `extra`, `allocationByZone`).
- Printing rows (OWN-041): `printingsOwned` / `excludedPrintings` in the given order. Each row is
  "<printingCode> <variantLabel> ×N", or **"Printing not specified"** / **"Printing no longer found
  (<code>)"**. Excluded rows add " · <tag names>". Each row links to `/collection?q=<name>` (OWN-044;
  a deep link to the printing's dialog is a later nicety).
- Other decks (SHARE-043): `otherUses` in their given order. Each row links to `/decks/:id`, which
  closes the dialog.
- **Card** section (OWN-014, OWN-060): "`type` · `category`" ("Unknown" for `category: 'unknown'`),
  "Domains: Fury, Calm" / "Domains: Unknown" / "No domain", the non-null stats in the order Energy,
  Might, Cost, Power, then `text` as plain text with line breaks kept. Unknown card: only "Card no
  longer in the card data" (OWN-061).
- Ownership unavailable: the "This deck", printings and other-deck sections are replaced by one
  line, "Collection unreadable." (H-1422 E7)
- Keywords: hidden until the glossary exists (same rule as Collection §5.5).

## 9. Header actions and lock flow (SHARE-020…026, DECK-080…085)
| Action | Look | Rules |
|---|---|---|
| **Lock toggle** (H-662, RJ 2026-11-26; replaces the Lock in and Unlock buttons) | icon-only, right after the deck name: `lock` (closed) when locked, `lock_open` when not; 44 px target; accessible name **"Lock deck"** / **"Unlock deck"**, `aria-pressed`, tooltip with the same text (the names are the builder's, SPEC-005 Open question 21) | Unlocked: `canLock()`; disabled = `aria-disabled="true"` with focus kept, plus the reason from `lockCheckMessage()` as **visually hidden** text tied with `aria-describedby` (v0.17, H-670: no visible reason line; an `incomplete` deck is not `aria-disabled` and shows the "Can't lock" notice instead). Locked: unlocks at once, no confirmation (SHARE-023); works while ownership is unavailable (SHARE-053c); disabled only when locks are unreadable (SHARE-061) |
| **Copy missing list** | outlined split button: main = copy (OWN-052); ▾ menu = "Copy as one list" (OWN-053, choice 19) | Hidden when nothing is missing or ownership is unavailable. "Missing list copied" snack |
| **⋯ More** (`more_vert`, "More actions") | menu | **Export deck**: "Copy deck list" and "Download .txt" (DECK-085) · **Duplicate** (DECK-084) · **Rename** (name, source, notes; DECK-081; choice 14) · divider · **Delete** (danger) |

**Lock in confirmation** (SHARE-021, a Material dialog like the other confirmations):
- Title: **Lock in 'Kennen Tempo'?**
- Body: **Its cards won't count toward your other decks until you unlock or delete it.**
- When other decks share cards: **2 other decks use some of these cards: Jinx Aggro, Draven
  Midrange** (3 names max, then "and 2 more").
- Buttons: **Cancel** (text) · **Lock in** (filled). Focus starts on Lock in. Escape = Cancel.
- After saving: the toggle shows the closed lock, tiles switch to "… locked in", and a success snack bar
  says **"Kennen Tempo is locked in."** (choice 16). While saving: the toggle stays `aria-disabled` (no
  "Locking in…" text on an icon-only button). A failed save shows the error notice **"Couldn't save the lock. Try
  again."** (SHARE-063) and nothing changes.
- **Unlock:** done at once, with the snack bar **"Kennen Tempo unlocked."** (H-1422 D16) No Undo (re-locking needs `canLock` and a new `lockedAt`).

**Lock status in the header (SHARE-041; changed 2026-11-26, H-662, RJ: "No need to show the date locked,
just lock/unlocked status"):** only the closed-lock toggle after the name. There is **no "Locked" badge, no
"Locked in on <date>" and no "Locked · 2 cards short" badge in the header** (v0.6: that badge no longer exists at all, a locked deck is never short). `lockedAt` stays in the data and is not shown. The **tile** badge (Decks list) is **Locked** only (v0.6: the "Locked · 2 cards short" variant in `--color-warning` is removed), no date.

**Delete confirmation** (DECK-082, SHARE-024; copy depends on choice 15): title **Delete 'Kennen
Tempo'?**, body for a locked deck adds **Its locked cards will count toward your other decks
again.**, buttons Cancel · **Delete** (danger fill). After deleting: navigate to `/decks`, snack
"Deck deleted." with **Undo** for 10 s (DECK-083; the restored deck is unlocked). Focus goes to the
list's first tile, or to the empty state's Import deck button.

**Duplicate:** creates "<name> (copy)" (DECK-084), shows the snack "Deck duplicated." with **Open**,
and stays on the page.

**Card edits while locked** (SHARE-025): if RJ keeps card editing in scope (choice 14), the editor's
card controls are disabled with **"Unlock this deck to change its cards"**. Rename stays enabled.

**Card-name locks (v0.6, H-664, RJ 2026-11-26; SPEC-008 section I, SPEC-005 OWN-121).** 
- **Where the control is:** the per-name **Lock / Unlock** button lives **only in the card dialog or panel** (§8), in the SHARE-043 breakdown, under "Available to this deck". Label **"Lock these copies"** / **"Unlock these copies"** (RJ-approved as built, 2026-11-26). Disabled (`aria-disabled`, focusable) with the visible reason below it when the name is not fully available: **"Lock needs every copy available: 2 of 3"** (proposal). **Pressing the control while locking is blocked shows an info notice at the top of the page (v0.8, SPEC-008 SHARE-096 / SHARE-097, RJ 2026-11-26):** "Can't lock. Missing 1 copy." for a name not fully available, and "Can't lock. " + the reason's sentence for read-only ("Can't lock. This deck is read-only."), locks unreadable ("Can't lock. Locked decks could not be read.") and ownership unavailable ("Can't lock. Ownership unavailable."); a press during a save is ignored. No confirmation for one name.
- **On the tile and the row (Card view and List view):** a **small lock icon** (`lock`, 16 px, `--color-text-muted`, never colour alone: it has the accessible name "Locked in this deck", part of the tile's own accessible name) next to the count label, and **no other lock text**; no Lock button, no other-deck line (H-663). The count label of a locked name reads "3 of 3 locked in" (SPEC-008 Open question 10).
- **The deck toggle** (§9) is closed only when **every** name is locked; a deck with some names locked shows the open toggle ("Lock deck") and no list badge. Pressing it on a partly locked deck locks the names still open (same confirmation). Unlocking a locked deck removes only that deck's name locks.
- **Snack bars:** locking the last open name shows "Kennen Tempo is locked in."; unlocking one name of a locked deck shows "Kennen Tempo is no longer fully locked." (RJ-approved as built, 2026-11-26); locking or unlocking one name otherwise gives none.
- **Removal confirmation (replaces the shortfall warnings, SHARE-087…089):** appears **inside** the Collection Replace import confirmation (IMP-050) and the Undo confirmation, **only when** the change would take copies a name lock holds (free copies are taken first, so most removals show nothing). Block `app-lock-removal-notice` ([[Decks Components]] §10): a `lock_open` icon, the sentence **"Some of the cards you are removing are locked in your decks. Going on unlocks them:"** (RJ-approved as built, 2026-11-26), one line per deck **"'Kennen Tempo': 3 Hextech Ray, 2 Gust"** and, for a locked deck, **"'Kennen Tempo' will no longer be locked."**. A standalone confirmation (a future edit path) is titled **"Unlock cards in your decks?"** with **Cancel** and **Unlock and continue**. Confirm applies; Cancel changes nothing, no notice.
- **Sync notice (no dialog):** after a pull from another device unlocked names, one notice **"Locks removed after a change on another device."** with one line per deck (RJ-approved as built, 2026-11-26; SPEC-010 SYNC-074).
- **No "cards short" anywhere:** the old "will be 2 cards short. It stays locked." and "is now 2 cards short." strings and the helper `shortfallWarning()` are retired.

## 10. Screen states
### Decks list
| # | State | What shows | IDs |
|---|---|---|---|
| L1 | Gate closed | Page header + `app-sign-in-panel` (as built). No FAB, no toolbar | OWN-066, SYNC-009 |
| L2 | Loading (> 200ms) | Count line placeholder, toolbar disabled, 6 skeleton tiles (art box + 3 text bars, `--color-surface-raised`, no shimmer), `aria-busy` on the list, a visually hidden "Loading your decks…" | — (spec silent) |
| L3 | Empty | As built: deck mark, **No decks yet** (no sentence, H-1422 D2), **Import deck** (the **Tournaments** button removed, H-1192, RJ 2026-12-10). No toolbar, no FAB | OWN-008 |
| L4 | Populated | Toolbar, count line, grid, FAB | OWN-001…006, OWN-094 |
| L5 | No match | `app-empty-state`: **No decks match these filters** + **Clear filters** (focus → search field). The count line reads "Showing 0 of 3 decks" | OWN-008 |
| L6 | Ownership unavailable | `role="alert"` banner **Collection couldn't be read.** (H-1422 D4) Tiles: no chip, line "Ownership unavailable", the Locked badge kept on locked decks. The ownership chips in the toolbar are disabled, with no hint line (H-1422 D7) | OWN-062, OWN-065, SHARE-053 |
| L7 | Card data not loaded | Banner **Card data not loaded**. Tiles as in L6. Legend art falls back to the deck mark | OWN-063 |
| L8 | Locks unreadable | Banner **Locks unreadable.** (H-1422 E7) No lock badges. The Lock filter is disabled | SHARE-061 |
| L9 | Ban data not loaded | Notice line: **Ban list unavailable.** (H-1422 D6) No ban flags on tiles | OWN-015 |
| L10 | Read-only deck | "Read-only" tag on that tile | DECK-091, OWN-064 |
| L11 | Another tab or device changed data | Recompute in place, keep the scroll position and focus (OWN-070/071) | OWN-070 |
| L12 | Just imported (H-253) | Dialog closes, the new deck is first (by `updatedAt`), snack **"Deck saved."**, Undo only when copies moved, no View deck (H-1422 EDIT-C12) | OWN-094 |
| L13 | Unknown URL value | Notice line **1 filter value not found and was ignored** | (COLL-062 by analogy) |

### Deck detail
| # | State | What shows | IDs |
|---|---|---|---|
| D1 | Gate closed | Header with the back link only + sign-in panel (as built) | OWN-066 |
| D2 | Loading (> 200ms) | Back link, a title bar placeholder, 2 section skeletons (5 tiles each) | — |
| D3 | Deck not found | `app-empty-state`: **Deck not found** only; the back link above is the one way back (H-1422 E8) | — (spec silent) |
| D4 | Populated | §6–§8 | OWN-010…055 |
| D5 | Complete, unlocked | Lock in enabled; missing list reads **All cards available**; Copy missing list hidden | SHARE-020, OWN-051 |
| D6 | Incomplete | Toggle operable, no visible reason line and no hidden description (H-1422 DECK-C4); pressing shows the notice **"Can't lock. Missing 7 copies."** (the Missing panel's number, H-1422 DECK-C5) | SHARE-020, SHARE-096 |
| D7 | Locked | Closed-lock toggle after the name ("Unlock deck"), no badge, no date; "… locked in" labels. Card-edit controls disabled if editing exists (H-662) | SHARE-041, SHARE-025 |
| D8 | ~~Locked and short~~ (removed in v0.6, H-664) / **Partly locked** | Open toggle ("Lock deck"); locked names show the lock icon; no list badge | SHARE-083, SHARE-094 |
| D9 | Empty deck (R = 0) | Summary **No cards to count**; every section "Empty" (H-1422 E8b); Lock in disabled **Lock in needs at least one card** | OWN-050, SHARE-020 |
| D10 | Ownership unavailable | L6 banner; tiles full color, no labels; Lock in disabled **Ownership unavailable**; Unlock still works; aside shows only the banner sentence | OWN-062, OWN-065, SHARE-053 |
| D11 | Card data not loaded | Banner **Card data not loaded**; tiles are placeholders with stored names, full color, no labels | OWN-063 |
| D12 | Locks unreadable | L8 banner; Lock in disabled **Locked decks could not be read**; Unlock disabled | SHARE-061 |
| D13 | Ban data not loaded | L9 notice; per-tile label per choice 11 | OWN-015 |
| D14 | Read-only | Info banner **Saved by a newer version. View only.** (H-1422 E6, said once; the Edit cards reason is screen-reader only); Lock in disabled **This deck is read-only**; Rename and Delete disabled; Copy and Export work | DECK-091, OWN-064 |
| D15 | Unknown card | Placeholder tile with the stored name, **Card no longer in the card data**, "0 of N available", darkened placeholder; in the missing list | OWN-061 |
| D16 | Preview card | **Preview** chip on the tile | OWN-017 |
| D17 | Deleted elsewhere while open | Switch to D3 with a polite status | — |
| D18 | Changed in another tab | Recompute in place; an open card dialog follows (or closes with **Card removed.**, H-1422 E8b) | OWN-070/071 |

## 11. Interactions and keyboard
| Key | Where | Does |
|---|---|---|
| Tab | list page | skip link → header → **FAB** (OWN-094 f) → search → ownership chips → lock → filters → sort → active chips → tiles (each tile is a link, one stop each) |
| `/` | list page | focus search |
| Escape | search / dialog / menu | clear / close (focus returns to the opener) |
| Tab | detail page | back link → H1 (not focusable) → Rule check → Lock in → Copy → More → section bar links → **each section grid is one Tab stop** → aside |
| Arrow keys, Home / End | card grid | roving focus within the section (as Collection): ← → by one, ↑ ↓ by a row |
| Enter / Space | card tile | open the card dialog |
| `[` `]` | card dialog, desktop | previous / next card through the whole deck in section order |

## 12. Accessibility (WCAG 2.1 AA + 44px)
1. Ownership, lock, ban and legality are each text + icon, never color alone (OWN-033, SHARE-041).
2. Card tile button name (OWN-033, SHARE-044): "Lightning Rush, Main Deck, 1 of 3 available,
   banned since Nov 23, 2026" (H-663: no "also in 2 other decks, 1 locked"). Split cards include the full label.
   Unknown: "Zaun Warrens, Battlefields, card no longer in the card data, 0 of 1 available".
3. Text on or beside tiles ≥ 4.5:1 in every state. Icons, the fill divider and control edges ≥ 3:1
   (OWN-034). The none-state chip edge moves from `--color-border` (1.29:1, fails) to
   `--color-border-strong` (≥ 3.00:1).
4. **Darkened art must stay readable** (OWN-031): measure the printed card name on the darkened
   fixture art at 100% zoom in both themes. Today's `brightness(.55)` makes a dark card nearly merge
   with the dark page (seen on `/styleguide`, Void Gate). The tile keeps its 1px
   `--color-border-strong` frame in the none state so its edge is still visible.
5. Forced colors (OWN-037): the full part gets a solid `CanvasText` border, the darkened part a
   dashed one. The chip and icon carry the state.
6. Targets ≥ 44×44 on coarse pointers: toolbar controls, chips, section bar links, header actions,
   dialog buttons and the printing / other-deck rows in the dialog.
7. The section headings are `<h2>`, the dialog title `<h2>` and its sections `<h3>`. The section
   bar is a `<nav aria-label="Deck sections">`. The aside is `<aside aria-label="Summary and
   missing cards">`.
8. Status updates: the count line is `role="status"`; lock and copy results are snack bars (polite);
   banners are `role="alert"` once.
9. 320px and 200% zoom: one-column list, 2-column card grid (1 below 18rem), no sideways scroll
   except the section bar.
10. Reduced motion: no lift, no fill animation, no dialog movement.

## 13. Open choices for RJ
Each one has a recommended default; `builder` uses the defaults if RJ says "go with your
recommendations".

1. **Deck tile art.** SPEC-005 OWN-082 says the list has no card images; the H-251 request says
   "Legend art". Options: (a) text only, as the spec says; (b) Legend art with **that card's own**
   ownership treatment; (c) Legend art filled left to right by the deck's copies (A of R); (d)
   Legend art always in full color. **Recommended: (b).** Decks are recognized by their Legend, the
   art is the centrepiece, and it keeps the page rule "full color = you own it". (c) is pretty but
   reads as a progress meter (OWN-054).
   *Superseded (H-321):* RJ picked **(c)** (H-260 #1, 2026-11-25), with a completion % next to the art;
   OWN-054 was rewritten to allow the user's own completion. See SPEC-005 0.11.1 OWN-100, OWN-101.
2. **Ban flag on the deck tile.** (a) the legality label only; (b) add "N banned cards" and "1
   card banned from <date>". **Recommended: (b).** "Not legal in Standard today" doesn't say why, and
   a ban is the most common reason. Needs a count the engine doesn't return yet (§14).
3. **A visual bar for copies on the tile.** (a) text only, "34 of 66 copies available"; (b) a thin
   A/R bar. **Recommended: (a).** OWN-054 bans completion percentages, and a bar is one in all but
   name. *Updated (H-321):* (a) stands (no bar), but the reason changed: OWN-054 (SPEC-005 0.11.1) now
   allows the user's own completion %, shown as text on the tile and in the Deck detail header
   (OWN-101 (d), OWN-010 (f)), with the Legend art fill as its only visual (OWN-100).
4. **List layout.** (a) a grid of tiles (3 / 2 / 1 columns); (b) a one-column list of rows.
   **Recommended: (a).** It matches the Collection grid and uses desktop width. Rows waste it with
   short text.
5. **Which filters ship.** (a) all of OWN-006 inline; (b) search + Ownership chips + Lock + Sort
   inline, with Legality and Source in a Filters menu; (c) search + sort only. **Recommended: (b).**
   Ownership is the page's job (SHARE-051); legality and source are rarer.
6. **Counts on the ownership chips** ("Ready to build 1"). (a) show; (b) hide. **Recommended:
   (a).** It answers "can I build anything?" without clicking. These are the user's own counts, not
   meta.
7. **Locked complete decks and "Ready to build".** SHARE-051 puts them in their own `locked`
   group, so "Ready to build" hides them. (a) keep the spec and add the "Locked decks are under
   Locked." hint; (b) count locked complete decks as Ready to build too. **Recommended: (a).** A
   locked deck is already built; "Ready to build" means "next to build".
8. **Card details: inline expand or dialog.** OWN-038/041 describe an expand with `aria-expanded`.
   (a) inline expand inside the grid; (b) a dialog like Collection's. **Recommended: (b).**
   Expanding a 150px tile in a 5-column grid reflows the whole section; the dialog has room, matches
   Collection and is already built. Needs an OWN-038/041 wording change.
9. **What's on the card tile face.** (a) the spec face: art, name, type, chip, ban
   label; (b) image only like Collection, everything else in the dialog. **Recommended: (a).**
   OWN-014 requires them on the face, and in a deck the text is the point (what's
   missing), unlike Collection. *Updated (H-663, RJ 2026-11-26):* the shared line is no longer on the
   face (SHARE-042 MUST NOT); the other decks are in the dialog or panel only.
10. **Quantity badge ×N on deck tiles.** (a) hide at 1, as Collection does; (b) always show.
    **Recommended: (a).** The chip already says "1 of 1"; ×1 on every Legend and Champion is noise.
11. **"Ban status unknown" when the ban list didn't load.** OWN-015 puts it on every card. Today
    the ban list never loads in dev, so all 66 tiles would say it. (a) per tile, as the spec says;
    (b) one page notice, plus the tile's accessible name and the dialog. **Recommended: (b).** Same
    information, no wall of repeated text; it matches Collection S9.
12. **Desktop deck detail layout.** (a) one column, summary and missing list under the header; (b)
    sections on the left, a sticky aside with the summary and missing list on the right (≥ 64rem).
    **Recommended: (b).** The missing list stays in view while you scan the cards.
13. **Section jump bar.** (a) none; (b) a sticky bar with the six sections and their counts.
    **Recommended: (b).** A 66-card deck is long on phones, and the bar also shows the deck's
    shape.
14. **Editing in H-254.** DECK-080 (add / move / remove cards, quantities) has no design yet. (a)
    build the full editor now; (b) ship Rename (name, source, notes) only and brief the card editor
    later; (c) no editing. **Recommended: (b).** The core loop is read-only; the editor deserves its
    own brief.
15. **Delete copy.** DECK-082 says "This can't be undone." but DECK-083 offers Undo for 10 s. (a)
    keep the spec text; (b) drop "This can't be undone." and keep the Undo snack bar. **Recommended:
    (b).** The current text is false while Undo exists.
16. **Feedback after Lock in / Unlock.** (a) the badge change only; (b) also a snack bar ("… is
    locked in." / "… is unlocked. Its cards count toward your other decks again."), without Undo.
    **Recommended: (b).** Locking changes other decks' numbers out of sight, so say so.
17. **After an imported deck is saved** (H-253). (a) stay on the list, snack **"Deck saved."** with
    **View deck**; (b) open the new deck; (c) silent. **Recommended: (a).** OWN-094 says the page
    stays on Decks, and the action gives a quick path in.
18. **Missing list on phones.** (a) under the summary, collapsed above 10 lines (OWN-051); (b) at
    the end of the page. **Recommended: (a).** It's the answer people come for.
19. **"Copy as one list"** (OWN-053, SHOULD). (a) a second item in the Copy split button's menu;
    (b) defer. **Recommended: (a).** It's cheap, and shopping lists are usually merged.
20. **The MAY items:** the "Show ownership coloring" toggle (OWN-039) and sort within sections
    (OWN-013). **Recommended: defer both.**
21. **Deck not found** (spec silent). Copy: **This deck isn't in your decks** · **It may have been
    deleted on another device.** · **Back to Decks**. **Recommended: yes, as written.**
22. **Disabled Lock in.** (a) `aria-disabled` button plus a visible reason line; (b) hide the
    button; (c) tooltip only. **Recommended: (a).** The reason ("3 cards short") is useful, and
    tooltips don't work on touch.
23. **Read-only deck copy** (spec silent): **This deck was saved by a newer version of Rift Builder.
    You can view it, but not change it.** **Recommended: yes**, mirroring the Collection unreadable
    banner.
24. **Rule check.** OWN-010 wants the legality label to link to the full rule results, but there's
    no page for them. (a) a "Rule check" dialog listing failed rules (LEGAL-R07 messages) and banned
    cards (DECK-051 wording); (b) an inline expandable list in the header. **Recommended: (a).** It
    keeps the header short.
25. **Source URL on tournament decks** (OWN-010, DECK-072). Show "Source ↗" as a plain link with
    `rel="noopener noreferrer nofollow"` and the pilot name in the source line. **Recommended:
    yes.**
26. **Page lede.** Today it's "Decks you've imported. Cards you own are shown in full color.", but
    decks also come from Tournaments. (a) keep; (b) "Decks you want to build. Cards you own are shown
    in full color." **Recommended: (b).**
27. **Test data decks.** The three test decks (SPEC-013) have only a Main Deck, no Legend,
    Champion, Battlefields, Runes or Sideboard, so H-254 can't be checked on them (no Legend art,
    five empty sections). (a) extend the test decks to full 66-card shapes with one split card and
    one rune; (b) leave them. **Recommended: (a)**, as a small SPEC-013 + builder item before H-255.
28. **Fill animation on change** (OWN-035 MAY animate ≤ 200ms). (a) animate the clip at 180ms when a
    fill changes while the view is open; (b) always instant. **Recommended: (a).** It's the product's
    signature moment, and it's rare and short.

## 13a. RJ's answers (2026-11-25, H-260)
RJ: **"do default for all"**, so choices 1–28 take the recommended default. RJ added these, which
win over §3–§9 where they differ (RJ's words in quotes):

1. **Deck tile content.** The tile shows the Legend. A deck **from a tournament** also shows the
   player and tournament info ("the deck grid will show the legend and some player/tournament
   info if coming from tournaments"). An **imported** deck's name **defaults to the Legend's name**
   ("If imported just the Legend name by default").
2. **Renaming.** "All deck names can be changed by the user at any time": Rename works on every
   deck, tournament decks included, and **also while the deck is locked** (a lock freezes cards,
   not the name). Fits choice 14 (b), Rename only in H-254.
3. **Opening a deck.** Clicking the deck tile (the Legend image) opens Deck detail (`/decks/:id`),
   the full deck list with the filled-in cards.
4. **Deck detail scrolls like Collection.** "Layout similar to collections when you just scroll."
   *Reading:* one scrolling page of cards, as on Collection; the defaults for choices 12 (sticky
   summary aside on desktop) and 13 (section jump bar) still stand, since RJ said "default for
   all". H-252 should confirm with RJ only if the aside makes the page feel unlike Collection.
5. **Two views: Card view and List view** (new; not in §7). List view is "just a 'compact' view",
   the same cards in the same sections.
   - **Card view:** the card images in a grid (§7 as briefed).
   - **List view:** each card is a short rectangle: `<thumbnail image> 2× <Card Name>`.
     - The thumbnail uses the same **fill as you go** treatment (full / darkened / left-to-right
       partial, OWN-030…036), so you still see how many cards are left.
     - The rectangle still shows the **"2 of 3 …" availability text** (OWN-033 wording) somewhere in it.
     - Desktop: several rectangles per row (a multi-column grid of rows); phone: one column.
   - Both views use the same engine data (`OwnershipCard`), the same click target (the card dialog,
     choice 8) and the same ban labels.
   - *Not answered, defaults for H-252:* Card view is the default view; the choice is a two-button
     toggle in the detail toolbar and is remembered on this device (like Collection's view
     settings); the phone list row is at least 44px tall.

## 14. Spec gaps and contradictions (candidates for H-252)
1. **OWN-082 vs the H-251 request:** "no card images" on the list vs "Legend art" (choice 1).
2. **OWN-038 / OWN-041 "expand" with `aria-expanded`** vs the recommended dialog (choice 8).
3. **DECK-082 "This can't be undone."** contradicts **DECK-083 Undo** (choice 15).
4. **OWN-015 "Ban status unknown" on every card** is noisy while ban data is missing (choice 11).
5. **Wording drift between specs:** SHARE-061 "Locked decks could not be read; counts ignore
   locks." vs Collection's built "Locked decks couldn't be read, so locked copies aren't shown."; and
   OWN-062 / SHARE-020 use "could not" while the rest of the app uses contractions. Pick one style.
6. **Silent states:** loading, deck not found, read-only copy, lock save in progress, feedback after
   Lock in / Unlock / Duplicate / save, unknown URL filter values (no COLL-062 equivalent), a deck
   deleted while open.
7. **OWN-010 rule-results "link"** has no destination (choice 24).
8. **OWN-033 label is too long for a tile chip** when split ("2 of 2 available · 2 of 3 in this
   deck"): the brief splits it visually. The spec could name the two parts.
9. **Engine vs spec** (already filed as H-155 / H-060, listed so the UI isn't built on the old
   shape): `OwnershipFilter` has no `'unavailable'`; `computeDeckOwnership` sets `lock = null`
   whenever ownership is unavailable (OWN-065 wants the stored lock); `canLock(pool, deck,
   readOnly)` lacks `isLocked`; `shortfallWarning()` omits " It stays locked." (SHARE-034).
10. **Data the tile needs but `DeckTileSummary` lacks** (if choices 1 and 2 are accepted): the
    Legend's `imageUrl` / `state` / `fill`, banned and upcoming counts with the earliest upcoming
    date, and a `readOnly` flag. Either `summarizeDeck` grows these fields or the page builds a view
    model from the `DeckOwnershipView` it already computes. Recommended: new fields on
    `DeckTileSummary`, so the list and detail can't disagree (OWN-073).
11. **OWN-050 tile line** has "copies available" only; the chip names ("Ready to build" etc.) on
    the tile are new display text. Say so in OWN-002.
12. **OWN-084 / COLL-093** were written for long lists. With ≤ 200 decks and ≤ 150 entries the
    brief renders everything with `content-visibility`, which meets the rule; the spec could say a
    non-virtual list is fine below a size.
13. **SHARE-021** quotes the deck name with straight single quotes; the app uses curly quotes
    elsewhere (Collection "No cards match “zhonya”."). Decide once.

## 15. Acceptance points (for the H-255 review)
Checked at 1440, 1024, 768 and 375, dark and light, on the test decks (extended per choice 27) and
the styleguide samples.
1. **A1** The list shows every deck in `updatedAt` order. Each tile has a name, source line, chip
   or badge per the §4 table, copies line, legality, ban flag (if accepted), Updated date, and one
   link to the deck. No rank, score or meta anywhere. The one percentage is the user's own
   completion ("51%") on the tile and in the Deck detail header ("34 of 66 copies available · 51%"),
   never on the Missing tab, Card tab, dialogs, section bar or Collection (SPEC-005 0.11.1 OWN-101 (d),
   OWN-010 (f), OWN-054; AC 23, 33, 36). (H-321: this point said "No percentage" before H-260 / H-320.)
2. **A2** Ownership chips filter by `ownershipFilter`. Lock is independent. URL `own`, `lock`,
   `legality`, `source`, `sort` round-trip. "Showing X of Y decks" and Clear filters work. No-match
   state per L5.
3. **A3** The deck detail shows six sections in Riot order with "N cards · M available"
   headings and "No cards in this zone" for empty ones.
4. **A4** Tiles show full / partial (divider at exactly `fill` of the width) / none art, and the
   chip and ban label match the engine's `label` and `banStatus` (H-663: no shared line, `sharedLabel` is not rendered). The
   accessible name follows §12.2.
5. **A5** The card dialog shows the SHARE-043 lines verbatim, the printing groups, other decks
   with links, and the card info. Unknown and unavailable variants per §8.
6. **A6** The summary and missing list match `view.summary` / `view.missing`. Copy missing list
   puts `missingText` on the clipboard and shows "Missing list copied". It's collapsed above 10 lines.
7. **A7** Lock in is enabled only when `canLock` is ok; otherwise (v0.17) pressing it shows the "Can't lock" notice and no reason line is visible. The
   confirmation copy is verbatim. Lock and Unlock update the header, labels, list tile and other
   decks without a reload.
8. **A8** States L1–L13 and D1–D18 render as specified.
9. **A9** Contrast: text ≥ 4.5:1, chip edges and icons ≥ 3:1 in both themes. The darkened art's
   printed name is legible at 100%. Targets ≥ 44px on phones. Keyboard per §11. Reduced motion
   rests.
10. **A10** FAB as built (OWN-094 AC 22 still passes). No console errors. `/styleguide` shows the
    deck tile (each chip row of the §4 table), the card tile (full, partial, none, split, shared (H-663: no shared line; keep the fixture as a split-free "used by another deck" tile showing no extra line),
    banned, unknown, preview, placeholder, battlefield) and the dialog.

## What I looked at (2026-11-25)
Running app on `dev` @ `6bc2e65` (port 4291, Auth + Firestore emulators, signed in as a test user,
Small test data loaded): `/decks` empty and with 3 decks (placeholder count line "3 decks saved.",
FAB), `/decks/:id` placeholder, `/collection` with the test data, `/styleguide` deck samples, at
1440 and 375, light and dark. Seen: the none-state chip edge is nearly invisible in dark (uses
`--color-border`); darkened art on the dark page loses its edge; the deck sample header already
has "Copy missing list" + "Edit"; the test decks are Main-only. Screenshots stayed in the session
scratchpad, not the repo.
