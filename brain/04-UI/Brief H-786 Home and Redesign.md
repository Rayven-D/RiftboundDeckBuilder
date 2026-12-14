---
tags: [ui, brief]
date: 2026-12-01
board: H-786
builds: [H-787, H-788, H-789]
specs: [SPEC-017, SPEC-005, SPEC-006, SPEC-007, SPEC-004, SPEC-010]
status: ready
owner: ui-engineer
---
# Brief H-786: Home and Redesign

> **H-1420 (RJ 2026-12-13, "Bugs + all copy as proposed"):** strings in this note that changed since: Home: no "Free account" note; lede "See which decks you can build and what's missing."; How it works tiles have no subtitles (link names are the titles); band texts "Your own copies show in full color." / "Sort your cards into folders." / "Add a deck's missing cards in one step." / "Lock a deck's copies. Restore any saved version." / "Top 8 decks from recent events."; the example deck tile has no source, legality, Updated line or ownership chip; Top 8 rows drop "Example " and the "Top 8" chip and wrap the eight placings into two rows of four on narrow panels; Tournaments has no lede and no "Winning decks will appear here." line.

Build brief for three `builder` items from [[UI Redesign Review 2026-12-01]] (RJ's picks block) and the specs written from it: [[Home Page]] SPEC-017 0.1, [[Your Decks Ownership View]] SPEC-005 0.30.1 (OWN-156…159), [[Deck Import]] SPEC-006 0.26.1 (DECK-001, DECK-146, DECK-147), [[My Collection]] SPEC-007 0.23.1 (COLL-121…123), [[Tournament Deck Catalog]] SPEC-004 0.9 (CAT-080; 0.9, H-1211: the caption's chip), [[Accounts and Sync]] SPEC-010 0.25 (SYNC-150). Law: [[Design Direction]], [[Dialog Conventions]].

> **Specs win over this brief.** Where a spec says it, this brief only adds sizes, tokens and layout.
> **RJ decided (2026-12-01, chat), only these words:** the Home showcase "deck building, deck distribution stats, folders in the collections and more", "move the tournament stuff to the bottom"; the whole top 10 of the review; R-42 "Same showcase for all"; R-03 "3-across compact grid", "Yes, everywhere"; R-11 "Yes, one Add deck", "One button with a menu"; R-02 "Keep ⋮ on the name row"; R-53 "full color with Indeck ribbon or badge"; R-27 "yes"; R-32 "yes - keep it to the username"; R-08 "headline font".
> **Everything else in this brief is *default, proposed*** (the ui-engineer's), including every size, token, string and timing not quoted above.

> **Redesign B update (2026-12-04), what this brief's numbers no longer say.** Source: [[Redesign Option B 2026-12-04]]. RJ's words behind it: "let's do another UI refactor, to look like a professional enterprise application with smooth animations, ease out transitions, and overall a better experience for the user." The specific values below are the builder's and ui-engineer's, all *default, proposed*:
> - **Headlines and dialog titles are Archivo at normal width, weight 700** (this brief says 800 and a semi-expanded face; R-08's "headline font" is unchanged, only its weight). Desktop `h1` is 1.625rem (`--font-size-xl`); a card dialog title is 26 px, not 28. See [[Your Decks Ownership View]] OWN-159 (0.35).
> - **Desktop shell:** from 40rem a left sidebar (240 px, or a 68 px icon rail) holds the brand and Decks / Collection / Wishlist / Tournaments, with Sign in and the theme toggle at its foot; the top bar is breadcrumbs only. The content column starts at x 272 at 1440 (expanded). The 44rem reading column keeps its width and now starts at that edge. Phones (40rem and below) are unchanged in function: wordmark and theme toggle in the header, the five-tab bottom bar.
> - **Home hero note:** below 40rem "Free account" sits on its own row under the buttons, at the content edge ([[Home Page]] HOME-013); the Home content is otherwise unchanged and "keep the marketing-style hero" is the open default (Redesign B Open question 3).
> - **Corners:** controls 10 px, panels and menus 14 px, dialogs, phone sheets (top corners), empty states and Home tiles 20 px. The phone 3-across tiles (R-03, OWN-158) are unchanged. At 1440 with the sidebar open, Deck detail still shows 6 tiles across (the build holds this, an e2e check from this brief's R-01 work): from 80rem the tile minimum is a sixth of the grid, held between 6.75rem and `--tile-min`.
>
Measured values come from the review run (Playwright, 1440×900 and 375×812, emulator test account, 2026-12-01) and from the token values in `web/src/styles.scss`. No new dependencies.

## Summary
- **H-787 Home:** five showcase bands built from real shared components with static example data, inert and labelled "example". Compact hero (≤ 540 px at 1440×900), no viewport-tied heights, band order as SPEC-017, panels alternate right / left / right / left / right from 40rem. Entrance under 800 ms, signed-out first visit only. SPEC-017 Q3–Q5 defaults: keep all three as the spec has them.
- **H-788 Shell:** `--content-max-width` 72rem → **88rem**, desktop gutter 2rem from 64rem, a reading column of **44rem** left-aligned for What's new and Privacy. One page-header pattern (back link, title row, lede, count) with fixed spacing. Skeletons: the code already has them for Collection, Decks, Deck detail and the editor, but **none showed in the review run**, so find out why first; then add them to Wishlist and Version history. Compact Deck detail header (OWN-156). Dialog titles in Archivo 800 at 20 px, Move "From" as a Material select, import dialogs grow before they scroll.
- **H-789 Density and entries:** one 3-across compact tile pattern on phones (Deck detail, Collection, editor results; about 109 px wide at 375). Collection phone header in three rows with a sticky search. **Add deck** is one button with a menu on desktop and a FAB plus sheet on phones. One-line deck band. The **In deck** marker is a **badge** (not a ribbon), kept separate from `×n`. Example Top 8 on Tournaments. Username under the phone account tab.
- **For RJ before building:** nothing blocks. One builder check: SPEC-017 Open question 1 (`/decks/new` signed out), see H-787 §1.6.

---

## H-787 Home (SPEC-017, R-40)

### 1.1 SPEC-017 open questions: defaults for the build
| Q | Default in this brief | Why |
|---|---|---|
| Q3 entrance only for signed-out first visits | **Keep** (HOME-070 as written) | A signed-in user opening Home wants the nav, not a show; under 800 ms it costs nothing either way |
| Q4 alternating panel sides | **Keep**: band 3 panel right, 4 left, 5 right, 6 left, 7 right (HOME-025) | Breaks the column of copy and gives the eye a zigzag; reuses `feature` / `feature--flip` |
| Q5 band order | **Keep**: Deck building + stats → Collection folders → Wishlist → Locks + version history → Winning decks | The order a player meets the features; tournaments last is RJ's |

### 1.2 Layout per breakpoint
Tokens: `--content-max-width` (88rem after H-788; if H-787 builds first, 80rem per HOME-062), `--content-gutter`, `--band-space`.

**Change `--band-space`** (home-page.scss) from `clamp(3rem, 2rem + 6vh, 6.5rem)` to **`clamp(2.5rem, 1.5rem + 4vh, 5rem)`** (60 px at 900 px tall, 56 px at 812). Remove both viewport rules: the hero's `min-height: calc(100svh - …)` and the band `min-height: min(calc(80svh - …), 44rem)` (HOME-060).

| Part | ≥ 64rem (wide) | 40–64rem | < 40rem (phone) |
|---|---|---|---|
| Hero | 2 columns `minmax(0, 36rem) 1fr`, gap `--space-7`, align center; padding-block `--space-7` top, `--space-6` bottom | same, gap `--space-6` | 1 column: copy, actions, then fan; padding-top `--space-5` |
| Fan | card width **9rem** (was 11rem); visual height ≤ 260 px | 8rem | 7rem, centered, `margin-top: --space-5` |
| How it works | 3 tiles in a row (as today) | 3 in a row | stacked, as today |
| Showcase bands 3–7 | 2 columns: copy `minmax(0, 36rem)`, panel `1fr` (max 46rem), gap `--space-7`; sides alternate | 2 columns `1fr 1fr`, gap `--space-6` | 1 column: eyebrow, h2, text, action, then panel full width, `margin-top: --space-5` |
| Band padding | `--band-space` top and bottom, 1px `--color-border` top rule as today | same | same |

**Targets** (measure and report): at 1440×900, hero bottom ≤ 540 px from the top of `main` and band 3's `h2` top < 900 px. My estimate with the values above: hero ≈ 390 px, band 3 `h2` ≈ 820 px. At 375×812 both hero buttons end < 812 px (estimate ≈ 450 px). No horizontal scroll at 320 px.

**Headline (HOME-012):** `h1` size `clamp(2.25rem, 1.5rem + 3vw, 3.5rem)`, line-height 1.05; each `.line` span is `display: block; text-wrap: balance` (at 375 it reads "Know what / you own." and "Own what / you need.").

### 1.3 Final copy (ux-copy pass on SPEC-017's strings)
American spelling throughout. HOME-020's "full colour" becomes **"full color"** (RJ 2026-11-23: American spelling in UI copy). The rest is the spec's wording except where noted. All *default, proposed*.

| Block | Eyebrow (icon) | h2 / text | Action |
|---|---|---|---|
| Hero | — | h1 "Know what you own." / "Own what you need." (RJ). Lede "Add the cards you own. Add the decks you want. See which ones you can build and what's missing." Note "Free account" | **Add to your collection** (filled, `add`) · **Import deck** (outlined) |
| How it works | "How it works" | Add your cards / Paste a list, CSV or Excel · Add a deck / Paste any deck list · See what's missing / Card by card, for every deck | the tiles |
| 3 | "Deck building" (`playing_cards`) | "Build a deck and see how it plays out." / "Add cards from the whole catalog, with your own copies shown in full color. Energy and domain stats update as you build." | **Build a deck** (filled) |
| 4 | "Collection folders" (`stacks`) | "Keep your cards where they belong." / "Sort your cards into folders, see which ones your decks hold, and keep a Card Inbox for what's new." | **Open Collection** (outlined) |
| 5 | "Wishlist" (`bookmark`) | "Keep track of the cards you still need." / "Add what a deck is missing to your wishlist in one step. It shows which decks need each card and shrinks as you add cards to your collection." | **Open Wishlist** (outlined) |
| 6 | "Locks and history" (`lock`) | "Lock a deck. Go back any time." / "A locked deck keeps its cards and the copies it holds. Every save keeps a version: restore an older one or start a new deck from it." | **Open Decks** (outlined) |
| 7 | "Winning decks" (`trophy`) | "Pick a winning deck to work towards." / **"Each event's Top 8, with placings as published. Add a deck to your goals and see what you still need to build it."** | **See winning decks** (outlined) |

Band 7 text changed from the spec's draft ("The Top 8 decks of recent events…"). While Tournaments shows only the example (CAT-080), "recent events" claims real data is listed, which HOME-024 forbids. The new line describes the feature without saying events are there now. Spec-writer: carry it into HOME-024 or keep the draft and accept the claim.

Panel captions (end with "example", HOME-040): "Rift Builder / Decks · example", "Rift Builder / Collection · example", "Rift Builder / Wishlist · example", "Rift Builder / Deck history · example", "Rift Builder / Tournaments · example".

Panel text alternatives (HOME-041; a visually hidden sentence inside the `figcaption`, so it stays outside the inert part):
- 3: "Example: a deck tile showing 55 of 66 copies available, and its stats: 31 cards, average might 2.4."
- 4: "Example: collection places Master collection, Card Inbox, In decks and two folders, and a card with 3 copies, 2 of them in a deck."
- 5: "Example: two wishlist cards, one wanted twice and needed for 2 decks."
- 6: "Example: a locked deck with its last two saved versions."
- 7: "Example: an event's Top 8 with placings, players and Legends."

### 1.4 Example data and shared components
One static constant per panel in `pages/home/home-examples.ts` (suggested name). Invented names only, art from `sampleCardArt()`, nothing read from stores (HOME-040, HOME-042). Every panel's component wrapper gets the `inert` attribute and `pointer-events: none` (the deck tile is an `<a>`; inert removes it from tab order and the accessibility tree). The `figcaption` stays outside the inert wrapper.

| Band | Component and inputs | Example values |
|---|---|---|
| 3 | `app-deck-tile` `[summary]` (`DeckTileSummary`), `eager` | name "Storm Control (example)", sourceLine "Example deck", legalityVerdict `legal` with the existing Standard label helper, legalityShown true, ownershipLine "55 of 66 copies available · 83%", ownershipFilter partial, lockBadge null, legend `{ name: 'Storm Caller', imageUrl: sampleCardArt(…) }`, Legend fill 1 of 1 |
| 3 | `app-deck-stats-compact` `[stats]` (`DeckStats`) | counted 31, notInCatalog 0, noEnergy 0, averageMight 2.4, bars energy 1…8+ = **3, 6, 8, 5, 4, 2, 2, 1** (sum 31), deckDomains `['Mind', 'Chaos']`, distribution Mind 18 + Chaos 13. **Component change:** add an input `expandable` (default `true`) and pass `false` on Home, so no teal "Expand" invites a click inside an inert picture |
| 4 | `app-place-rail` `[rows]` `[active]="master"` `[showFolders]="true"` | Master collection 120 (`stacks`), Card Inbox 4 (`inbox`), In decks 66 (`playing_cards`), Main binder 40 (binder icon), Showcase 10 (top-loader icon); 4 + 66 + 40 + 10 = 120. The "New folder" row shows (inert) |
| 4 | `app-collection-tile` `[tile]` `[band]` `[focusable]="false"` `eager` | "Rally Banner", `×3`, band `{ copies: 2, decks: ['Storm Control'] }` → "2 in Storm Control" (one line, COLL-122) |
| 5 | 2 × `app-wishlist-tile` `[view]` `[tabStop]="false"` | "Hextech Ray", Want 2, chip "2 decks" (tiles under 12rem hide "Needed for "; the tooltip and accessible name read "Needed for 2 decks", [[Wishlist]] WISH-060); "Storm Caller", Want 1, no chip |
| 6 | `app-lock-badge` `[label]="'Locked'"` + 2 version rows | Rows: **"Version 3 · Current"**, "Nov 30, 2026, 6:40 PM", summary "+2 Storm Caller, −2 Rally Banner"; **"Version 2"**, "Nov 28, 2026, 8:15 PM", summary "+1 Hextech Ray". Use the deck history page's own summary format |
| 7 | `app-top-eight-panel` (unchanged, example events as built) | as built |

**Version rows:** the row markup lives inside `pages/deck-history/deck-history.html` today, not in a shared component. Extract a presentational `app-version-row` (`shared/deck-history/version-row.ts`: inputs `n`, `current`, `when`, `summary`, plus a content slot for the actions) and use it on both pages. HOME-040 wants real components, not drawings. On Home the slot is empty (no View / New deck buttons).

**Panel frame** (existing `.panel` / `.panel-bar`): padding `--space-4`, background `--color-surface`, 1px `--color-border`, `--radius-lg`. Inner layouts:
- 3: tile and stats side by side ≥ 52rem (`1fr 16rem`, gap `--space-4`), stacked below. Deck tile at least 280 px wide (HOME-063).
- 4: rail (14rem) left, tile (8rem) right, gap `--space-5`. On phones the rail stays full width and the tile sits beside the first three rows (`grid: auto / 1fr 6rem`). The tile is at least 96 px (HOME-063).
- 5: 2 tiles in a row, each `minmax(8rem, 10rem)`.
- 6: lock badge on top, then the two version rows stacked, each a bordered row like the history page.

### 1.5 Motion (HOME-070, HOME-071)
- Plays only when: signed out (read from the sync log at once, SYNC-009) **and** the first Home render in this page load **and** `prefers-reduced-motion: no-preference`. Otherwise the final state shows at once.
- Timeline (total **≤ 800 ms**): headline lines and lede rise `--move-rise` with `--dur-med` and a 60 ms stagger (0, 60, 120 ms); actions at 180 ms. Fan deal-in starts at 120 ms over 300 ms (`--ease-enter`). Ownership fill starts at 420 ms over 240 ms (`--dur-fill` scale). Chips fade in at 660 ms over `--dur-fast` and end at 780 ms.
- Transform, opacity and clip-path only (no layout shift; HOME-072). The resting style is the end state, as today.
- Hover: step tiles keep `.lift`; panels get **no** hover effect (they're pictures). Nothing on scroll.

### 1.6 Accessibility and links
- One `h1`; each band is a `section` with `aria-labelledby` its `h2`. DOM order equals visual order (no CSS `order`; alternate sides with `grid-template-areas` or `direction`-free column placement).
- Tab order after the hero: the 3 step links, then the 5 band actions, then the footer. Nothing inside panels (AC 5).
- Ownership in panels is text plus icon (chips, deck band text).
- Contrast: all text uses existing tokens on `--color-bg` / `--color-surface` (already measured in [[Design Direction]]).
- **Build a deck → `/decks/new`** (SPEC-017 Open question 1): check what `/decks/new` shows signed out. If it shows the sign-in panel like Decks, keep the link. If it shows a blank or unsaveable editor, link **Build a deck** to `/decks` instead (where Add deck offers New deck) and report it. That's the spec's own fallback.

### 1.7 Accept (H-787)
SPEC-017 AC 1–12, plus:
1. 1440×900 screenshot, dark and light: hero bottom ≤ 540 px, band 3 `h2` visible; panels alternate R/L/R/L/R.
2. 375×812, dark and light: both hero buttons visible; `h1` has no one-word line; every band is one column with the panel after its action.
3. Tab through the page: no focus inside any panel; the "Expand" link isn't rendered on Home.
4. Entrance: record a signed-out first load, last frame ≤ 800 ms. Signed in or reduced motion: first frame is the final state.
5. No text "coming soon" (case-insensitive) and no `/styleguide` link.

---

## H-788 Widths, page header, skeletons, Deck detail header, dialogs

### 2.1 R-01 Widths
| Token | Today | New | Used by |
|---|---|---|---|
| `--content-max-width` | 72rem (1152 px) | **88rem** (1408 px) | header row, `main`, footer row (`app.scss`), so the wordmark and account control stay on the content edges |
| `--content-gutter` | `max(1rem, safe-area)` | unchanged below 64rem; **from 64rem: `max(2rem, safe-area)`** | header, main, footer |
| `--reading-max-width` (new) | — | **44rem** | the text column of What's new and Privacy, **left-aligned** to the content edge (no `margin-inline: auto`) |

Page types:
- **App width** (88rem): Home, Decks, Deck detail, editor, Version history, Collection, Wishlist, Tournaments, `/styleguide`.
- **Reading width** (44rem column inside app width): What's new, Privacy.

Measured result at 1440: content 1376 px wide (was 1152; +224 px). At 1920: 1408 px with 256 px margins.

Grids that follow:
- Deck detail Card view: `--tile-min` 9rem → **8rem** in Deck detail only (OWN-158 (d)). At 1440 with the 22rem panel: ≈ 7 across (was 4).
- Collection: keep 9rem (≈ 7 across beside the rail; COLL states no count).
- Decks list: `--deck-tile-min` stays 22rem (3 across); 4 across would need 20rem, not proposed now.
- Editor results: as DECK-125 above 40rem.

Check the FAB docks (`fab-dock.ts`, `page-fab.ts`) still align to the new content edge.

### 2.2 R-05 Page-header pattern (every page with an `h1` except Home)
One structure, built on the existing `.page-header`, `.page-lede` (styles.scss):

```
[back link]                      optional; Deck detail, editor, Version history
[h1 title ........... actions]   title row
[lede]                           optional, one line
[count line]                     optional
```

| Part | Spec |
|---|---|
| `main` padding-top | `--space-5` (24 px), unchanged. With no back link the `h1` top is the same on every page: **88 px** from the viewport top at ≥ 40rem (64 header + 24), **80 px** on phones (56 + 24). Today it varies from 104 to 156 |
| Back link | `.back-link`: `arrow_back` 18 px + destination name, `--font-size-sm` (14 px) weight 600, `--color-accent-text`, hit area 44 px tall (`min-height: 44px; display: inline-flex; align-items: center`), `margin-block: -10px 0` so the 44 px box doesn't push the title down more than 24 px. Text is the **destination's name**: "Decks", "<deck name>" (editor, history; "Decks" for a new deck). Accessible name "Back to <destination>". One line, ellipsis at 100%. Replaces the grey "Back to …" on editor and history and the phone's "Back" |
| Title row | `display: flex; align-items: center; justify-content: space-between; gap: --space-3; min-height: 44px`. `h1` margin 0, `--font-size-xl` (28 px) ≥ 40rem, **24 px** on phones (new `--font-size-h1-phone: 1.5rem`) |
| Actions | right end of the title row, 44 px controls, gap `--space-2`. On phones: icon buttons, or a full-width button under the header where the spec says so (Edit cards, OWN-156) |
| Lede | `.page-lede`, `--font-size-md` muted, `margin-top: --space-1`, one line (RJ 2026-11-23: one short line) |
| Count line | `--font-size-sm` muted, `margin-top: --space-1` |
| Header bottom | `margin-bottom: --space-5` |

Lede per page (keep the existing strings; the one change is *default, proposed*):

| Page | Lede |
|---|---|
| Collection | "Every card you own." |
| Decks | **"Decks you want to build."** (drop "Cards you own are shown in full color."; it describes Deck detail) |
| Tournaments | "Recent events and their Top 8 decks." |
| Wishlist | none (add none) |

Spec-writer may need a text-only follow-up if the Decks lede is specced.

### 2.3 R-06 Skeletons
**Finding first (must fix):** skeletons already exist (`SKELETON_DELAY_MS = 200` in `collection-page.ts` and `decks-page.ts`; `deck-detail.html` OWN-119; `deck-editor.scss`). Yet in the review run, Collection at 375 still showed a disabled toolbar over a **blank** area after 3 s, and Decks at 1440 light after 2.5 s. Reproduce with an offline Firestore profile (emulator not running) and find the gap. Likely candidates: the slow wait happens before `load(first)` starts (for example the gate or store readiness), or `phase` is set back to `loading` with `first = false`, so `showSkeleton` is never set. **Rule: any wait for list content longer than 200 ms shows the skeleton, whatever causes it.**

| Screen | Shape (in the real layout, same grid and gaps) | Count |
|---|---|---|
| Collection grid | card tiles, aspect `--card-aspect-ratio`, `--radius-md`; 3 across on phones (H-789) | 12 |
| Collection rail | existing rail rows | as built |
| Decks | deck tile: art block 6rem × card ratio + 3 line bars (60%, 40%, 70% width, 12 px tall, `--radius-sm`) | 6 |
| Deck detail | existing OWN-119: title bar + 2 sections; tiles 3 across on phones | as built |
| Editor | results grid as tiles + deck list as 6 rows (32 px thumb + 1 line bar) | 8 + 6 |
| **Wishlist (new)** | wishlist tiles in its grid | 8 |
| **Version history (new)** | 3 version rows (bordered, 88 px tall, 2 line bars) | 3 |

Style:
- Fill `--color-surface-raised`, plus a 1px `--color-border` edge in light mode (raised `#e9edf1` on bg `#f4f6f8` is 1.09:1, too faint without the edge).
- **No shimmer or pulse** (OWN-119).
- Container `aria-busy="true"` with a visually hidden "Loading …" line, as built.
- Content replaces the skeleton with a `--dur-fast` opacity fade (none under reduced motion).
- No minimum display time.
- Toolbars stay disabled while loading, as today.

### 2.4 R-02 Compact Deck detail header (OWN-156)
Layout from 40rem: `grid-template-columns: minmax(0, 1fr) minmax(18rem, 22rem)`, gap `--space-5`. Deck info left, compact Deck stats card right, top-aligned. Below 40rem, one column: info, then stats.

| Row | Content | Sizes |
|---|---|---|
| Back link | "Decks" (R-05) | 44 px hit area |
| (a) Title row | name (`h1`, clamp and expand as OWN-010 (b)), format label (OWN-155, `--font-size-sm` muted, baseline-aligned), then at the right the **lock toggle and ⋮** (RJ: "Keep ⋮ on the name row"), each 44 × 44 | `h1` 28 / 24 px |
| (b) Meta line | source line · legality label · **Rule check** (text button, 44 px hit area, visual 20 px) on **one line**, separated by " · " (muted), wrapping as a whole only when needed | `--font-size-sm`, `--color-text-muted`; the legality label keeps its icon |
| (c) Description | unchanged, when present | — |
| (d) Ownership row | **meter** 8rem × 6 px (`--radius-sm`), track `--color-surface-raised` + 1px `--color-border`, fill `--color-accent` left to right by A / R; then "55 of 66 copies available · 83%" (`--font-size-md`, weight 600) and "28 of 31 cards fully available" (`--font-size-sm` muted) inline; **Edit cards** (outlined, 44 px) at the right from 40rem, full width under the row on phones | The meter is `aria-hidden` (the text carries the state, OWN-037); absent when ownership is unavailable or R = 0 (OWN-062) |
| Spacing | rows `--space-2` apart; header `margin-bottom: --space-5` | — |

Meter contrast: fill vs track is accent `#14B8A6` on raised `#2d343c` dark (5.06:1) and `#0F766E` on `#e9edf1` light (4.65:1), measured; both are above 3:1 for a graphical object.

**Target** (OWN-156, measure and report): 375×812, the Legend heading top < 812 px (931 today). 1440×900, the Legend and Chosen Champion rows above the fold. My estimate at 375: back 44 + title 36 + meta 28 + ownership 52 + Edit 52 + stats ≈ 110 + Missing block ≈ 250 + section tabs 48, starting at 80 → Legend heading at ≈ 720 px. If it's missed, report it; the likely next step is collapsing the phone Missing block to a one-line disclosure, which would be a spec question.

### 2.5 R-08 Dialogs (OWN-159)
- **Titles (RJ: "headline font"):** every `DialogShell` and `ConfirmDialog` title is `--font-display`, weight `--display-weight` (800), `font-stretch: --display-stretch`, **`--font-size-lg` (20 px)**, line-height 1.25, letter-spacing −0.015em, color `--color-text`. Set it once with `mat.dialog-overrides` (`subhead-font`, `subhead-size`, `subhead-weight`, `subhead-line-height`, `subhead-tracking`) in `styles.scss` (font-stretch needs a plain rule on `.mat-mdc-dialog-title`). Same on phone sheets and the full-screen import dialogs. The card dialogs keep their 28 px Archivo title (they're card headings, larger by design).
- **Move "From":** `mat-select` in an outlined `mat-form-field`, the same appearance and 44 px height as the page's Sort control. The label stays "From"; options keep the text "Card Inbox · 1 copy". Delete the native `<select>`.
- **Scroll rule:** plain dialogs size to their content up to `max-height: calc(100svh - 4rem)`. Only `mat-dialog-content` scrolls, and only past that height; title and actions stay visible. Import dialogs (desktop): `mat-dialog-content` `max-height: none` inside that limit, text box `min-height: 12rem`. At 1440×900 neither import dialog shows an inner scrollbar with an empty text box (today both do at ≈ 550 px tall). Phones: full screen, unchanged (H-772).

### 2.6 Text the builder writes into the brain (H-788)
**[[Design Direction]]**, new section after "Shell" (mark *default, proposed* where shown):
> **Widths and page header (H-788, R-01 / R-05; RJ picked the review's top 10 on 2026-12-01; values *default, proposed*).** App pages use `--content-max-width: 88rem` with a 2rem gutter from 64rem (header, main and footer share it). Reading pages (What's new, Privacy) keep their text to `--reading-max-width: 44rem`, left-aligned to the content edge. Every page header has the same parts and spacing: optional back link (accent text, arrow, destination name, 44 px hit area), a title row with the `h1` (28 px; 24 px on phones) and its actions at the right, an optional one-line lede and count line, then `--space-5`. While a list loads for more than 200 ms it shows a skeleton in its real layout (surface-raised blocks, no shimmer).

**[[Dialog Conventions]]**, add convention 8:
> 8. **Titles** (RJ 2026-12-01, "headline font"): every dialog title is set in Archivo 800 (`--font-display`) at 20 px, line-height 1.25; card dialogs keep their 28 px title. Dialogs grow with their content up to `calc(100svh - 4rem)` and only then scroll inside, with title and actions fixed. Selects in dialogs are Material selects (*default, proposed*).

### 2.7 Accept (H-788)
1. 1440×900: header wordmark left edge and the first content edge at x = 32 px; content width 1376 px; Deck detail Card view shows ≥ 6 tiles across.
2. What's new at 1440: text column ≤ 44rem, left edge at 32 px.
3. `h1` top = 88 px (≥ 40rem) or 80 px (phone) on Collection, Decks, Wishlist and Tournaments; with a back link, on Deck detail, the editor and history. All back links look the same (screenshot).
4. Offline-profile load of Collection, Decks and Wishlist at 375 and 1440: a skeleton is visible by 300 ms (screenshot at 300 ms), in light and dark.
5. Deck detail at 375×812 and 1440×900: report the Legend heading top (target < 812) and that ⋮ and the lock toggle are on the name row.
6. Every dialog title computes `font-family` Archivo and `font-size` 20 px (card dialogs 28 px); the Move dialog has no native `select`; the import dialogs at 1440×900 have no inner scrollbar when empty.
7. Tab order unchanged on all changed headers; reduced motion: no skeleton fade.

---

## H-789 Compact tiles, Collection phone header, Add deck, deck band, In deck, Tournaments, account tab

### 3.1 R-03 Compact 3-across tile (phones ≤ 40rem: OWN-158, COLL-123, DECK-147)
One grid rule for all three: `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2)` (8 px). At 375 with 16 px gutters, each tile is **109 px wide, 152 px tall** (art 63:88). At 320: 90 × 126 px.

| | Deck detail (OWN-158) | Collection (COLL-123) | Editor results (DECK-147) |
|---|---|---|---|
| Art | full tile, `--radius-md`, ownership fill as today | full color | full color (DECK-146) |
| ~~Top right~~ | ~~`×N` badge~~ **moved by H-1200 (RJ 2026-12-09): the badge is at the bottom right of the art on every host (RJ: "Move it to the bottom right"), COLL-125 v0.25.1; nothing at the top right** | — | — |
| Top left | ban label when banned (OWN-015), small (see below) | — | — |
| Bottom | ownership chip, short: state icon + "1 of 3" | one-line deck band (COLL-122) | **In deck** badge (bottom-left of the art, §3.5) |
| Below art | nothing | nothing | **Add** button: full tile width, 44 px tall, outlined, `add` icon only, accessible name unchanged |
| Hidden | name, type, zone lines (in the accessible name and the sheet) | as today (image-only) | name and "Own N · M in deck" line (in the accessible name and the details) |

Overlay sizes on compact tiles:
- Badges and chips: height 20 px, `--font-size-xs` (12 px), weight 600, padding-inline 6 px, inset 4 px from the art edge, `--radius-sm`.
- Ownership chip on art: the existing `app-ownership-chip` colours (filled / outlined / plain) on a `--lock-scrim` backing where it sits over art, so 12 px text stays ≥ 4.5:1 on any art.
- Ban label: the same chip style with its existing danger tokens.
- Tap target: the whole tile is the button (≥ 109 × 152). The editor's Add is its own 44 px target under the art, never overlapping the art button.

Above 40rem nothing changes except the Deck detail 8rem minimum (H-788 §2.1).

### 3.2 R-20 Collection phone header (COLL-121)
At ≤ 40rem, above the first tile:
1. **Heading row** (`min-height: 44px`, flex, space-between): the location switcher as a 44 px text button showing the place's icon (20 px), name in **Archivo 800 20 px**, and `expand_more`. Its accessible name is "Location: <place>". It opens the existing place sheet. At the right, the Export CSV icon button 44 × 44. The `h1` "Collection" is `.visually-hidden` on phones.
2. **Count line** right under it: `--font-size-sm` muted, `margin-top: 2px`.
3. **Search row**, sticky: `position: sticky; top: calc(var(--header-height) + env(safe-area-inset-top)); z-index` below the header; background `--color-bg`; `padding-block: --space-2`; a 1px `--color-border` bottom edge (always on; no scroll-driven change). Holds the search field and its filter icon buttons, all 44 px. Margin-top `--space-3`.

Target: first tile top ≤ 240 px at 375×812 (≈ 292 today). The FAB is unchanged (it already collapses on scroll, COLL-094 (c)).

### 3.3 R-11 Add deck (OWN-157)
- **≥ 40rem:** a filled `matButton` in the title row: `add` icon, label **"Add deck"**, trailing `expand_more` (18 px). It opens a `mat-menu` (items 48 px tall) with two items, each with an icon:
  - **New deck** (`edit` icon) → `/decks/new`
  - **Import deck** (`upload` icon) → the Import deck dialog
  
  No floating button. Focus returns to "Add deck" after the dialog closes (OWN-157 (d)).
- **< 40rem:** the existing page FAB (`app-page-fab`, same position and collapse) with `add` and "Add deck". It opens a bottom sheet (OWN-153 frame) titled **"Add deck"** with two 56 px rows: icon 24 px, label (16 px, weight 600) and a muted one-line hint (14 px):
  - **New deck**: "Build it card by card"
  - **Import deck**: "Paste or upload a deck list"
  
  Tapping a row closes the sheet, then navigates or opens the dialog.
- The empty state keeps its own two buttons (OWN-008).

### 3.4 R-21 One-line deck band (COLL-122)
`white-space: nowrap; overflow: hidden; text-overflow: ellipsis` on the text span. The deck icon (14 px) is `flex: none`. Band height stays one line (20 px at 12 px text, padding-block 2 px). Text is count first: "2 in Storm Control", "3 in 2 decks". At 109 px compact width it reads "2 in Storm Co…". The full text stays in the accessible name. No band in Card Inbox or folders (COLL-115, unchanged).

### 3.5 R-53 In deck marker (DECK-146): badge, separate from ×n
**Decision (*default, proposed*): a badge, not a ribbon, and it doesn't merge with `×n`.**
- **Badge, not ribbon:** a diagonal corner ribbon covers more art, needs rotated text (harder to read at 12 px) and is a game-UI trope. A pill matches Direction A's chips.
- **Separate:** in the results, `×n` already means copies you own (the Collection meaning). "In deck ×2" would mix "in this deck" with "owned" and make one number ambiguous. Two markers, two meanings.

Spec:
- Text **"In deck"** with a `check` icon (14 px).
- 20 px tall, `--font-size-xs` weight 600, fill `--color-accent`, label `--color-accent-contrast` (5.81:1 dark, 5.47:1 light, measured in [[Design Direction]]).
- Bottom-left of the art, inset 4 px, on every result size (compact and desktop), so it never covers the printed name or cost at the top of the card.
- Appears and disappears at once with the draft (no animation).
- Accessible name gets ", in deck".
- Art is always full color: remove any darkening for "owned, 0 in deck" (the review saw darkened art at 1440 for "Own 6 · 0 in deck").

### 3.6 R-27 Tournaments example (CAT-080)
- Page header as R-05.
- Then the line **"Winning decks will appear here."** (`--font-size-md` muted, `margin-bottom: --space-4`).
- Then the same `figure.panel` as Home band 7 (caption "Rift Builder / Tournaments · example", the same visually hidden sentence), `max-width: 46rem`, left-aligned, its content `inert`.
- No deck controls, signed in or out.
- The empty-state box goes. When ≥ 1 real event loads, the CAT-030 list replaces line and panel together. Reuse one `TopEightExample` wrapper for Home and Tournaments so they can't drift.

### 3.7 R-32 Phone account tab label (SYNC-150 v0.25)
- Avatar **28 px** (was 40) in the icon slot, same vertical position as the other tab icons.
- Under it the **username** in the tab label style (same font size, weight and colour rules as Decks / Collection / Wishlist / Events labels), one line, `max-width: 100%` of the column, ellipsis.
- No username: "Account" with the person icon. Signed out: "Sign in" (unchanged).
- Active and menu-open state like the other tabs. Accessible name stays "Account: {username}".
- At 320 px: the five columns are 64 px each; a long name ellipsizes ("RJ Tes…").

### 3.8 Accept (H-789)
1. 375×812, dark and light: Deck detail Main Deck, Collection and editor results show 3 tiles across, 109 px wide (± 2 px). Each tile is one tap target ≥ 44 px; the editor's Add is 44 px tall and separate.
2. Collection 375: heading row is the switcher (Archivo 20 px) plus the Export icon; first tile top ≤ 240 px; the search row stays under the site header while scrolling 2,000 px.
3. Decks 1440: one "Add deck" button with a 2-item menu, no FAB. Decks 375: an "Add deck" FAB opens a sheet with New deck first; focus returns to Add deck.
4. No deck band wraps (check the longest test deck name at 1440 and 375).
5. Editor: a card in the draft shows "In deck" at the art's bottom-left; no result art is darker than its neighbours; `×n` still shows.
6. Tournaments, signed in and out: line + example panel, no tab stop inside.
7. Phone tab bar at 375 and 320: the username under a 28 px avatar, ellipsized, same baseline as the other labels.

---

## Open for RJ
Nothing blocks the builds. For RJ to glance at after build (all *default, proposed*):
- Home band 7 wording ("Each event's Top 8, with placings as published…"), chosen so it doesn't claim real events are listed.
- The "In deck" badge (not a ribbon), kept separate from `×n`.
- Decks lede shortened to "Decks you want to build."
