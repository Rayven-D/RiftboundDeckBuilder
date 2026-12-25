---
title: Brief H-1883 - Friends and trades pages in the look of your own pages
status: ready (2026-12-25). RJ saw the mockup of §1 and approved it (§0). RJ's words are in §0 only; everything else is "default, proposed".
board: H-1883
source: "[[07-Loop/UI Sweep/2026-12-25/Friends|UI Sweep Friends 2026-12-25]] (findings 1 to 27); [[Brief H-830 Friends and Trades]]; [[Design Direction]]; [[Decks Components]]; [[Collection Components]]; [[Brief H-708 Wishlist]]; [[Friends and Visibility]] SPEC-018; [[Trades]] SPEC-019; the code in web/src/app on 2026-12-25 (read, not run)"
date: 2026-12-25
tags: [ui, brief, rj-requested, friends, trades]
---

# Brief H-1883: Friends and trades pages in the look of your own pages

> **Summary.**
> - **Friends and trades lists** become the same kind of tile as Decks: card pictures first, three across at 1440, one across on a phone. The cards are the ones the friend picked ([[Brief H-1892 Profile Cards]]), else the Legends of their decks, else their initial. The whole tile opens the friend or the trade (§1).
> - **A friend's page** gets one compact header: name and actions in one row, then the count, then the tabs. At 390 the tabs start 199 px from the top instead of about 266 (§2).
> - **Search, filters and sort** are your own pages' bars on a friend's Collection, Decks and Wishlist (§3).
> - **A friend's deck** uses the body of Deck detail (section bar, Card / List, side panel), read-only (§4).
> - **A friend's wishlist card** opens in the side panel from 64rem (§5).
> - **Empty, error and offline** use the shared framed block and one shared banner; the words stay (§6).
> - **Cards on a trade open their details** (§1.6).
> - No server change for these pages (picked cards need one, H-1892), no new color token. Three new strings (§7). Spec lines that must change: §9.

## 0. What RJ decided
**RJ decided** (2026-12-25, relayed by the Session Orchestrator, verbatim): "yes to all, make it board run 4".

It answered this list, which is the orchestrator's wording, not RJ's. This brief covers the points in bold.
- **1. Search: the same search bar, filters and sorting as RJ's own pages.**
- **2. Friends list and trades with card pictures instead of plain text rows; tapping a friend's row on a phone opens them. RJ sees a design first.**
- **3. A more compact top of a friend's page, especially on a phone.**
- **4. A friend's deck in the same layout as RJ's own deck page, read-only.**
- **5. Empty, error and offline messages framed like everywhere else.**
- 6. No more "No friends yet." when the server can't be reached.
- 7. Small things: phone buttons at 44 px, keyboard focus after sending a trade, a cancelled trade that still says "Waiting for you".
- **a. Filters on a friend's Decks too: yes.** **b. Empty and offline texts: keep the words RJ shortened on 2026-12-13, unify only the look.** **c. On desktop, a friend's wishlist card opens in a side panel, like RJ's own page.**

**RJ on the mockup and the cards** (2026-12-25, relayed by the Session Orchestrator, verbatim, in this order):
- "i like it. since we're showing cards/decks now - allow each user to pick the 3 cards they want to show on thier "profile""
- "and users can choose up to 3. by default, it'll just show their initial (like Kai in the photo). the stack can have 1 to 3 cards, but no more than 3. The user can change their displayed card any time they want"
- "actually i lik that better. if they have no choices on the cards, just show their decks. and if they have no decks, just show the initial" ("that": the Legends of a friend's decks, as the mockup had it. This replaces the default in the line above it.)
- "only let them pick cards they own. on the friends screen, there will be a 3 dot menu where they can select "Your Displayed Cards" where they can select their cards they want to display from their colletion" (built from H-1892)

**Everything below this line is *default, proposed*.** "Phone" is `max-width: 40rem`, "desktop" is `min-width: 64rem`, as in the code. Sizes are worked out from the CSS and the sweep's pictures, not measured on a build.

## 1. Friends list and Trades (point 2; findings 18, 19, 25, 26)

### 1.1 The idea: tiles, not rows
Full-width rows leave a hole at 1440 between the name and the buttons. Decks already solves this with a tile led by art, so friends and trades use the same frame and grid:
- Grid: `repeat(auto-fill, minmax(min(var(--deck-tile-min), 100%), 1fr))`, gap `--space-4`, 12 px (`--space-3`) on phones. That gives 3 across at 1440 (about 368 px each), 1 across at 390 (358 px).
- Frame: as `.deck-tile` (`shared/deck/deck-tile.ts:176`): 1 px `--color-border`, `--radius-lg`, `--color-surface`, `--shadow-rest`, class `lift`, padding `--space-4`, `--space-3` on phones. Hover (mouse only): edge `--color-border-strong`.
- One layout at every width, so there is one tile to build and test.
- **Requests stay as they are** (panel rows with Accept, Decline, Cancel request): they are questions to answer, and a stranger's cards can't be shown. They keep the letter circle.

**Page header:** as built, plus the ⋮ menu of [[Brief H-1892 Profile Cards]] beside Add friend. The "Your username" line with Copy stays.

### 1.2 Friend tile (`app-friend-tile`, new, `shared/friends/friend-tile.ts`)
```
390 (358 wide, about 124 tall)              1440 (3 across, about 368 wide, 128 tall)
┌────────────────────────────────────────┐  ┌──────────────────────────┐ ┌─────────
│ ┌──────┐─┐─┐  SweepB752e3LongNameX     │  │ ┌──────┐──┐──┐ Bo         │ │
│ │Legend│ │ │  3 decks  306 copies      │  │ │Legend│  │  │ 3 decks 306│ │
│ │ art  │ │ │  7 wanted                 │  │ │ art  │  │  │ copies ... │ │
│ └──────┘─┘─┘  [ ⇄ Trade ]       [ ⋮ ]  │  │ └──────┘──┘──┘ [⇄ Trade][⋮]│ │
└────────────────────────────────────────┘  └──────────────────────────┘ └─────────

With a trade waiting (390, about 168 tall)  Before the pictures come, or none
│ ┌──────┐─┐─┐  Bo                       │  │ ┌──────┐       Kai                 │
│ │ art  │ │ │  3 decks  306 copies      │  │ │  K   │       (no counts yet)     │
│ │      │ │ │  ⇄ Trade waiting for you  │  │ │      │       [ ⇄ Trade ]   [ ⋮ ] │
│ └──────┘─┘─┘  [ ⇄ Trade ]       [ ⋮ ]  │  │ └──────┘                           │
```
**Two columns:** the picture slot, then the text. Gap `--space-3` (phone), `--space-4` (wider).

| Part | 390 | From 40rem | Look |
|---|---|---|---|
| Picture slot (width always reserved) | 88 × 78 | 104 × 89 | up to 3 cards, the first on top at the left, each next one behind it and further right |
| One picture | 56 × 78 | 64 × 89 | `--card-aspect-ratio`, `--radius-sm`, 1 px `--color-border` edge so dark art separates |
| Step between pictures | 16 | 20 | |
| Text column | 232 | 214 | a 20-character name is about 190 px at 16 px, so it fits on one line |
| Name | `--font-size-md`, 600, line height 1.3 | same | wraps to 2 lines when very wide (`overflow-wrap: anywhere`, clamp 2, as `.name-text` on the deck tile) |
| Counts | `--font-size-sm`, `--color-text-muted`, `.fact-row` with gap `--space-2`, `tabular-nums` | same | wraps between items, never inside one |
| Trade chip | 44 tall, no edge, muted text | 24 tall, outlined | today's `.trade-chip` (`friends-page.scss:285`) unchanged, on its own line |
| Trade, More | 44 tall | 40 tall (mouse), 44 (touch) | Trade is `.button .button--outlined` with `swap_horiz` and its label at every width; More is a 44 px icon button at the right edge |

**Which pictures** (the order is RJ's, §0; the details are proposed). The first step that gives a picture wins; steps are never mixed:
1. **Picked cards** (`profileCards` in the friend's view): exactly those 1, 2 or 3, in the friend's order.
2. **Nothing picked:** the Legends of the decks the friend shares, in deck order, each Legend once, up to 3. A deck without a Legend is skipped. Default printing (`catalog.cards[key].defaultPrintingId`).
3. **No Legend to show:** the letter card.

Collection cards are never used to fill the stack. Picks that are now hidden or no longer owned don't come from the server: the rest show alone, and when none are left it counts as nothing picked (step 2). Until the server part of H-1892 is live there is no `profileCards`, so step 2, then 3.

**A stack of 1, 2 or 3:** the first card always sits at the left edge of the slot, on top; the second and third peek out to its right, one step each. With 1 or 2 cards the rest of the slot stays empty, so names line up from tile to tile.

**Battlefields** can be picked. They are turned a quarter clockwise, so they fill the upright frame whole, like a card held in a hand: no crop, no bars (`app-card-thumb` input `turned`; set it from `landscapeFor(category)`). **A picked stand-in** shows the card's default printing here, so no label is needed on a small picture (CARD-085, CARD-086).

**Counts:** "3 decks", "306 copies", "7 wanted" as separate items; singular "1 deck", "1 copy". "copies" (not "cards"), so the number and the word match the friend's own Collection page. A part at 0 is left out. All at 0: the approved "Nothing shared yet.".

**Letter card instead of the letter circle:** until the view comes, or in step 3, the first card's place holds a card-shaped box (same size) in `--color-surface-raised` with the letter in `--color-text`, `--font-size-lg`, 700. The size never changes, so nothing moves when art arrives.

### 1.3 Loading a friend's pictures and counts
- Source: `FriendViews` (`core/friends/friend-view.service.ts`), already cached 10 minutes in memory. The counts need the whole view (collection, decks, wishlist); the pictures come from its optional `profileCards`, or from its decks.
- Load only tiles on screen (an `IntersectionObserver` with a 200 px margin), **3 at a time**, in list order. If a view is already held (`state(uid)().view`), use it and make no call, even when it is older than 10 minutes; opening the friend's page still refetches it.
- One try per friend per visit to the page. If it fails, or the device is offline: the letter card and no counts, no message, no retry loop. A failure here must not show as a failure on the friend's page: that page calls `open()` again anyway.
- The catalog comes from `CardData.loadCatalog()`, once for the page.
- When a view arrives: pictures and counts fade in over `--dur-fast` (`fade-in`, `--ease-out`); instantly under reduced motion. The counts line keeps its 21 px while loading, so the tile keeps its height.
- Side effect to know: opening a friend from the list is then instant. Cost: about 7 + (number of decks) document reads per friend shown (FRND-066), at most once per visit.

### 1.4 Friend tile: behaviour, names, focus
- **One link, stretched:** the name is `<a class="tile-link" [routerLink]="['/friends', uid, 'collection']">` with `::after { content: ''; position: absolute; inset: 0 }`; the tile is `position: relative`. Chip, Trade and More get `position: relative; z-index: 1`. No element sits inside another control.
- **View goes away at every width.** The tile is the View button, as a deck tile is; a second link to the same page would only add a Tab stop.
- Accessible name of the link: "View {name}", described by the counts line (`aria-describedby`). Pictures are decorative (`alt=""`). Trade, More and the chip keep today's names.
- Tab order: name, chip, Trade, More, next tile. Focus on the name draws the ring on the whole tile: `.tile:has(.tile-link:focus-visible)` gets `outline: 2px solid var(--color-focus); outline-offset: -2px`, and the link's own outline is off.
- Keep `li[data-uid]`, `[data-action="more"]` and `ul[data-list="friends"]`: `focusAfterRemoval()` and `remove()` find rows with them. The row error (`.row-error`) spans both columns at the bottom.
- Right-click and middle-click work because it is a real link.

### 1.5 Trade tile (`trades-list.html`, one template for all three groups)
```
390 (358 wide, about 216 tall)              1440 (3 across, about 368 wide)
┌────────────────────────────────────────┐  ┌───────────────────────────────────┐
│ SweepB752e3LongNameX           2 h ago │  │ Bo                       just now │
│ (Counter-offer)                        │  │ (New trade) (Gift)                │
│                                        │  │                                   │
│ You give 5          You get 1          │  │ You give 2       You get 0        │
│ [▮][▮][▮] +2        [▮]                │  │ [▮][▮]           ┌╌╌╌╌╌╌╌╌╌╌╌╌╌┐  │
│                                        │  │                  ╎ Nothing     ╎  │
│ [ Review ]                             │  │                  └╌╌╌╌╌╌╌╌╌╌╌╌╌┘  │
└────────────────────────────────────────┘  │ [ View ]  Cancel trade            │
History: no buttons, about 160 tall         └───────────────────────────────────┘
```
| Part | Look |
|---|---|
| Name | `--font-size-md`, 700, wraps; no letter circle (the cards are the picture, and the name gets the room) |
| Time | top right, `--font-size-sm`, muted, `flex: none`, today's `<time>` |
| Chips | on their own line under the name: the round, or the closed status with its icon; then "Gift" or "One-sided". `app-meta-chip [lead]="false"` as today |
| Two sides | `grid-template-columns: 1fr 1fr`, gap `--space-3`, about 160 px each; "You give" always left, as the trade page's Sending |
| Side label | "You give 5" / "You get 1": today's words, `--font-size-sm`, 600, `--color-text` |
| Pictures | up to 3 per side, **36 × 50**, gap `--space-1`, `--radius-sm`, not overlapped (each card is part of the offer, so each is seen whole) |
| "+2" | after the pictures, `--font-size-xs`, 600, muted. It counts the **copies not pictured**, so pictures plus the number always equal the count (one card × 3 shows one picture and "+2") |
| Empty side | "Nothing" with `redeem` in the trade page's dashed `.nothing-line` look (`trade-page.scss:84`), 50 px tall, full width of its side |
| Buttons | bottom row, left aligned: **Review** (filled); or **View** (outlined) and **Cancel trade** (text); none in History. 44 px on touch, 40 on a mouse |

- **Pictures:** no extra reads; the lines are in the trade document. Use `TradeCards.thumb()` (`trade-cards.ts:143`), but with the card's default printing when `standIn()` is true, so no label is needed on a 36 px picture. First 3 lines in the order the trade page shows them. `TradesList` provides `TradeCards` as the trade pages do.
- **Which link is stretched:** Review or View (`::after` over the tile), so there is one link and no double Tab stop. In History the name is the link. Names stay: "Review {name}'s trade", "View the trade with {name}"; History uses the second one too.
- **Read aloud:** the link is described by name, chips, time and both sides. After "You give 5" hidden text lists the pictured cards: ": Ion Arc, Gust, Kai'Sa, and 2 more" (`.sr-zero`, no layout effect).
- Cancel trade: `z-index: 1`. Focus after a cancel stays as built (the group heading).
- Groups, order, History paging and the `?with=` filter don't change. **Show older trades** sits under the grid.

### 1.6 Finding 25: do cards on a trade open their details? **Yes**
Pick: on the trade page and in the editor, pressing a card's picture or name opens read-only card details. You are about to give a card away for good; reading what the other card does should not need a second tab, and every other card in the app opens.
- The picture and the text of a line become one `<button class="line-open" aria-haspopup="dialog">`; name "{card}, {printing}". The stepper, the ✕ and "× 2" stay outside it. The button is at least 44 px tall (the 40 × 56 picture already is).
- What opens: the card dialog frame (bottom sheet on phones) with the art, printing, "× 2", the price chip, Card facts and Keywords. Extract `FriendWishDialog`'s layout (`friend-wishlist.ts:98`) for it (§5); don't build a third one. Previous / Next goes through Sending, then Receiving. Focus returns to the line.
- Not on the tiles in the Trades tab (the whole tile opens the trade), and not in the text of old rounds.

### 1.7 States of the two lists
| State | Friends tab | Trades tab |
|---|---|---|
| Loading (server hasn't answered) | 3 skeleton tiles: picture box 56 × 78 or 64 × 89 and two bars, `skeleton-delayed` | the same 3 tiles |
| Pictures still loading | §1.3 | catalog not there yet: 3 gray boxes per side at most (as many as lines), `--color-surface-raised` |
| Empty | framed block (§6) | framed block (§6) |
| Load failed | banner (§6), then the last list if there is one | same |
| Offline | banner (§6); last list; tiles still open; Remove friend, Cancel trade disabled as today | same |
| A card without a picture | not chosen; if a picture fails to load, a plain `--color-art-placeholder` box, no text | the same box in its place; its name is in the hidden list |
| Battlefield | only when picked: turned upright (§1.2) | shown whole inside the upright frame on `--color-surface-raised` (`art--landscape`, built in `app-card-art`) |
| Many | 200 friends: `content-visibility: auto` with a reserved height, as the Decks grid (OWN-084) | 20 History tiles, then Show older trades |

**`app-card-thumb` (new, `shared/deck/card-thumb.ts`):** `app-card-art` at a fixed width, always full color, decorative, with a blank placeholder. The blank placeholder exists as a `::ng-deep` rule in `trade-page.scss:5`; move it into this component and use it for the trade lines too. Inputs: `name`, `imageUrl`, `eager`, `turned`. Width from `--thumb-w`.

**Both themes:** only tokens above; no value differs by hand. Muted text on `--color-surface` is 6.48 dark, 6.40 light; `--color-border-strong` 3.70 and 3.55 (H-830 §10). **Forced colors:** tiles, chips and picture boxes keep a 1 px `CanvasText` edge.

**Accept (§1):** at 390 and 1440, both themes: a 20-character name is whole; a tap anywhere but Trade, More or the chip opens the friend; one Tab stop per friend page link; no tile changes height when pictures arrive; with the friend view blocked, tiles show the letter card and no error; picks show in the picked order, 1 or 2 picks show 1 or 2 cards, no picks show Legends, no Legends show the letter; a gift shows "Nothing"; a 5-copy side shows 3 pictures and a number that adds up; every button is 44 px on touch.

## 2. A friend's page header (point 3; findings 5, 6, 14, 15)
```
390                                          1440
 y                                           Home › Friends › Bo › Collection
 80 ← Friends                                ← Friends
114 SweepB752e3LongNameX          [⇄][ ⋮ ]   (B) Bo                       [⟳] [⇄ Trade with Bo] [⋮]
162 306 copies of 49 cards  (Read-only)      [Collection|Decks|Wishlist]  306 copies of 49 cards (Read-only)
199 [ Collection |  Decks  | Wishlist ]      ──────────────────────────────────────────────────────
263 the page's own bar                       the page's own bar
```
**Target at 390 with a 20-character name: 119 px** from the back link (80) to the top of the tabs (199), one title line. Today the tabs start at about 266. First deck tile: about 342 (today 432; your own Decks 252). At 1440: first deck tile at 375 or less (today 389, without the filter bar it now gets).

| Part | 390 | From 40rem |
|---|---|---|
| Back link | as built | as built |
| Title row | `.page-title-row` with `flex-wrap: nowrap`; actions at the right, always | same |
| Letter circle | left out (it costs 44 px the name needs) | 32 px, as built |
| Name (`h1`) | 24 px; **over 14 characters `--font-size-lg` (20 px)**, so 20 characters take about 243 of the 254 px free. Very wide names wrap to 2 lines (`overflow-wrap: anywhere`), adding 6 px | 28 px, one line |
| Trade | 44 × 44, icon only, filled, name "Trade with {name}" | with label |
| Refresh | in the ⋮ menu only (it is there today) | also a 44 px icon button before Trade |
| Second line | count, then the "Read-only" chip, `--font-size-sm`, margin-top `--space-1` | tabs first, then the same line beside them (`order`), one 44 px row |
| Tabs | full width, 44 tall, 16 px above (`--space-4`), 12 px below | on the second line, left |

- **Count line, one place for all three tabs,** with your own pages' words and functions: Collection `countLine()` / `showingLine()`, Decks `deckCountLine()`, Wishlist `wishCountLine()` ("7 cards" with the chip "9 copies wanted"). It is the page's one `role="status"`; ids `count-line` and `wish-count` as the search bars expect. The section sets the text through a small signal service provided by `FriendSpacePage`; the lines inside the sections go away.
- **Refreshing:** the ⋮ menu gives no feedback once closed, so while a call runs the count line shows the `refresh` icon (16 px, spinning; still under reduced motion) and the section has `aria-busy="true"`.
- **Loading:** header and tabs show at once, from the friend edge's name (`knownName()`), then the count line as a `skeleton-block` 12 em wide and the section's own skeleton in its layout: Collection with the rail frame and disabled search bar, Decks with deck-tile skeletons, Wishlist with the grid and an empty panel. Move the `nav.friend-tabs` block of `friend-space.html` out of the `view()` branch.
- **Offline with a cached view:** the banner in §6 replaces the "You're offline" chip. Refresh and Remove friend are then disabled, as on `/friends` (finding 12).
- The tab track is written twice (`.friends-tabs`, `.friend-tabs`). Make one `app-tab-links` (`shared/tab-links.ts`; input: label, link, active, count) for both.
- Tab order: back link, Refresh, Trade, ⋮, tabs, bar.

## 3. Search, filters and sort (point 1 and a; findings 1 to 4)
The bars below are your own, with the same inputs. Text, filters and sort live in the address (`q`, `sort`, the filter keys), so Back works; they start fresh on another friend. **Never read or write your own saved sort or filters from a friend's page.**

### 3.1 Collection
- `app-card-search` (`shared/search/card-search-bar.ts`), host `'collection'`, with `text`, `filters`, `groups`, `sorts`, `sort`, `price`, `phone`, `stuck`, `countMatches` bound as in `collection-page.html:367`. Everything behind it is already shared and pure: `searchItems`, `buildGroups`, `matchItems`, `sortTiles`, `parseUrlQuery`, `urlParams`, `printing-sort.ts`, `price-filter.ts`. Don't copy page code; where `collection-page.ts` holds a step that isn't shared yet (URL to filters and back), move it to `shared/collection/`.
- Groups: the same, except **Your tags** (tags are never sent) and the "Excluded from decks" chip. Prices: the price filter and price sorts show under your own price switch, for unmarked copies.
- No Select button, no Export, no Tags.
- **Phone place picker:** the `select` and the repeated `h2` become your own page's place switcher (`.place-switcher` opening `PlaceSheet`, `showFolders: false`, `collection-page.ts:1677`), 44 px, between the tabs and the bar, reading "Master collection" with its icon. That is one row where there are two today. On tablets the same button; from 64rem the rail, as built.
- Sticky under the page header with the sentinel, as on Collection. On phones the bar is one row: field, Filters, Sort, each 44 px.

### 3.2 Decks
```
1440 [⌕ Search decks      ] (All 3)(Ready 1)(Partly 1)(None 1) Lock [All decks v] [Filters]  Sort by [Last updated v]
390  [⌕ Search decks               ] [Filters] [Sort]
```
- Extract the toolbar, the chips row and their styles from `decks-page.html` (from `.deck-toolbar` to `.active-filters-reveal`) into `app-deck-toolbar` (`shared/deck/deck-toolbar.ts`). In: `query`, `counts`, `phone`, `stuck`, `disabled`, `sorts`, `show` (which filters exist). Out: `queryChange`. Both pages use it; `queryDecks`, `ownershipCounts`, `activeFilters`, `deckQueryParams` are shared already. `deck-filters-dialog.ts` moves to `shared/deck/` and takes the same `show`.
- Ownership chips and counts speak of the friend's own copies, as their tiles do.
- **Left out:** the Source filter and "Date added": the friend's view carries neither (FRND-057). "Last updated" stays: the server sends that order.
- **Legality filter:** a deck with hidden cards has no verdict, so it matches none of the three (as a 2v2 deck, OWN-155). Set its `summary.legalityShown` to false before filtering, or it would match "Not legal" and give away what the tile hides.

### 3.3 Wishlist
- `app-card-search`, host `'wishlist'`, with `wishlistSearchItems`, `buildGroups`, `sortWishlist` as on your own page. Sorts: Recently added, Name, Set & number. **Left out:** the Deck sort (it needs the friend's "Needed for", which isn't sent).
- The **Owned** group reads **your** collection here, matching "2 Owned by you" on the tiles. It is the filter that answers "what can I offer?".

### 3.4 No match
The shared framed block with your own pages' words and buttons (§6). The bar and its chips stay above it.

## 4. A friend's deck (point 4; findings 7, 13)
```
1440                                                     390
← Bo's decks                                             ← Bo's decks
Generated Open  Standard                    [⋮]          Generated Open  Standard          [⋮]
(Read-only) (Locked) ? Not fully checked                 (Read-only) ? Not fully checked
▬▬▬▬▬▬▭▭ 53 of 64 copies available    [⇄ Trade with Bo]  ▬▬▬▬▬▬▬▭▭
         27 of 30 cards fully available  ┌ deck stats ┐  53 of 64 copies available
◌ 2 cards hidden                         └────────────┘  27 of 30 cards fully available
─────────────────────────────────────────────────────    ◌ 2 cards hidden
Legend Champion Main 39 ...    [Card view|List view]     [      ⇄ Trade with Bo      ]
Legend (1 card)(1 available)          ┌ Card | Missing┐  Missing (11 copies)      Show v
[▮]                                   │ art, 1 of 1   │  Legend Champion Main 39   [▦|☰]
Main Deck (39 cards)(28 available)    │ available,    │  Legend (1 card)(1 available)
[▮][▮][▮][▮][▮]                       │ facts         │  [▮]
```
### 4.1 What to share
| Part of `pages/deck-detail` | Do |
|---|---|
| Section bar, Card / List, sections, side panel with tabs (`deck-detail.html` from `.deck-bar` to the end of `.layout`; `deck-detail.ts` 744 to 1013: scroll spy, jumps, `setMode`, place holding, arrow keys, `press`, tabs) | **Extract** to `app-deck-body` (`shared/deck-detail/deck-body.ts`) with `deck-detail-sections.scss`. It reads only `DeckOwnershipView`, never a store |
| Its inputs | `view`, `deckHref` (for `#zone-` links), `selectedId` (model), `cardPanel` and `missingPanel` as templates; output `cardOpened(id)` below 64rem. It keeps the device's Card / List choice (`DECK_VIEW_KEY`), which is yours, not the friend's |
| Header | don't share the template: about half of it is owner actions. Move the header rules of `deck-detail.scss` into a partial both pages use, so title row, meta line, meter and ownership row match |
| Already shared, use as they are | `app-deck-card-tile`, `app-deck-card-row`, `app-deck-card-content [friend]="true"`, `app-deck-missing`, `app-deck-stats-compact` with `openDeckStats`, `headerSummary`, `ownershipMeter`, `sectionCounts`, `navLabel` |
| Stays in `deck-detail.ts` | loading, locks, fill, move, rename, delete, wishlist, price chip, sharing |

Do it in two commits: extract with no visible change on your own deck page (its spec file and a picture comparison prove it), then switch `FriendDeck` over.

### 4.2 What the read-only page shows
- **The deck name is the `h1`.** The friend's name is in the back link "{name}'s decks", the breadcrumb and Trade. The friend header (§2) and its tabs don't show here, so there is one back link and **one** ⋮.
- **Meta line:** "Read-only" chip, `app-lock-badge` when locked, then the legality line, or "Legality not shown: 2 cards hidden". "2 cards hidden" stays under the copies lines (FRND-053).
- **Trade with {name}** sits where Edit cards sits: outlined, at the right from 40rem, full width at 390, 44 px.
- **⋮ "More actions":** Copy deck list, Add to my decks, divider, Refresh. Remove friend stays on the friend's other pages.
- **Panel from 64rem:** 20rem (`--deck-aside`), first card selected, tabs Card and Missing. Card is `app-deck-card-content` in friend mode. Missing is `app-deck-missing` with `showCopy=false`, `wishlist=false`, `fillable=0`: what the friend still needs, useful before a trade. Below 64rem the card opens in today's dialog or sheet, and Missing is the Show row.
- **Left out:** Edit cards, lock toggle, Fill, Move here, Rename, Duplicate, Hide, Version history, Download, Delete, Rule check, Test draw, source and description, price chip, "Your printings", "Other decks using this card".
- Keyboard, focus and names come with the shared body (one Tab stop per section, arrows inside, focus to the heading after a jump).
- **States:** loading: your own page's skeleton under the back link. Not shared any more: framed block "No longer shared." as `h1` under the back link. A section with no cards: "Empty". Refresh failed: banner above the bar.

## 5. A friend's wishlist card in a side panel (point c; finding 16)
- From 64rem: your own Wishlist's layout: grid and a 22rem sticky panel, 6 tiles across at 1440. Move `.layout--sidebar`, `.grid`, `.sidebar*`, `.skip` and `.clear` from `wishlist-page.scss` to a partial both pages use. Below 64rem: the dialog and the sheet as built.
- **Content:** take the inside of `FriendWishDialog` (`.wish-details`) out as `app-friend-wish-details` (input: the row, the catalog). The dialog, the panel and the trade lines' details (§1.6) all show it. Same content as today: art, "Wants 2", printing, price chip, "2 Owned by you", Trade or "All in locked decks", Card facts, Keywords. No stepper, no printing select, no Remove.
- **Behavior is WISH-032's:** first entry selected on load; a press selects (`[selected]` on `app-wishlist-tile`: ring and `aria-current`); Enter moves focus to the panel's heading; ✕ clears and returns focus to the tile; `[` and `]` step; "Skip to card details" after the grid; a filter that hides the selected card selects the first shown.
- The tile's Trade button stays: it is the fast way, and the panel shows one card at a time.
- Narrower tiles (about 112 px): "2 Owned by you" and Trade must fit in 112 px; Trade keeps its icon and label with `--space-2` side padding.

## 6. Empty, error and offline (points 5 and b; findings 2, 3, 8, 10, 11, 22 to 24)
**Two frames, no third.**
- **Framed block:** `app-empty-state` with `[heading]` (not `[message]`), so every one has the same size of text and a name.
- **Banner:** the `.banner` rules are copied in Collection, Decks, Wishlist and the deck page. Make one `app-banner` (`shared/banner.ts`): `kind` (`danger`, `warning`, `info`), `text`, and a slot for one button; look as `decks-page.scss:56`: 1 px `--color-warning` or `--color-danger`, `--radius-md`, `--color-surface`, 20 px icon, text at the left, button at the right (under it at 390). `role="alert"` for a failure, `role="status"` for offline and live changes. Use it on the friends pages now; your own pages can follow later.

| Where | Words (unchanged) | Frame | Button |
|---|---|---|---|
| `/friends`, none | No friends yet. | block | Add friend (outlined; the filled one is in the header) |
| Trades, none | No trades yet | block | none |
| Trades of one friend, none | No trades with {name}. | block | none (Show all trades is above) |
| Friend's Collection, none | Nothing shared yet. | block | none |
| Friend's Decks, none | {name} hasn't shared any decks yet. | block | none |
| Friend's Wishlist, none | Empty. | block | none |
| Collection, no match | No cards match “{q}”. / No cards match these filters. | block | Clear search / Clear all |
| Decks, no match | No decks match these filters | block | Clear filters |
| Wishlist, no match | No matches. | block | Clear search / Clear all |
| First load failed | Couldn't load your friends. Check your connection and try again. / the trades line / Couldn't load {name}. | warning banner | Try again |
| Refresh failed | Couldn't load {name}. | warning banner above the bar; the old content stays | Try again |
| Offline, something to show | You're offline. | warning banner under the tabs | none |
| Offline, nothing to show | Offline. | block | none |
| Review dialog, offline | Offline. | the banner inside the dialog | none |
| Partial data | Some of {name}'s data couldn't be shown. | info banner | none |
| Card data missing | Card data not loaded. Check your connection and reload the page. | warning banner | none |
| Not friends; Trade not found; deck no longer shared; pick a friend; can't be countered | as built | back link, then block with `[headingLevel]="1"` | as built |

- A friend's own empty tab hides the search bar (nothing to search); a no-match keeps it.
- "No cards match your search." (friend's Collection) gives way to your own page's words above: that is the search bar's text (point 1), not one of the empty or offline texts RJ shortened.
- **Never show an "empty" block before the server has answered** (point 6, built separately): loading tiles until then, and the failed banner if it doesn't.
- After Try again: focus stays on the button while it runs; on success it goes to the page's `h1`.

## 7. Words
**New (for RJ to see in the mockup):** (1) the counts "3 decks", "306 copies", "7 wanted" on a friend tile, made of words used elsewhere; (2) for screen readers only: "and 2 more" after the pictured cards of a trade; (3) "Loading {name}" stays as it is for the page; the lists get "Loading your friends…" and "Loading your trades…", heard only.
**Removed:** the word "View" on friend tiles, the repeated "Master collection" heading on phones. Everything else on screen is a string that exists.

## 8. For every part
- **Touch:** every target 44 × 44 at `(pointer: coarse)`. `matButton` is 40 px: set `--mat-button-*-container-height: 44px` once for coarse pointers on these pages, not per button.
- **Screen readers:** one `h1` per page; one polite status line; a tile is one link with a description; pictures are silent; never color alone (chips keep icon and word).
- **Motion:** only `--dur-fast` fades, `.lift` on hover and the refresh icon; all rest under the global reduced-motion block (`styles.scss:1321`).
- **Order to build:** §1, then `app-banner` and §6, then §2, then §3, then §5, then §4 (largest).
- **Check at** 1440, 1024, 768, 390, dark and light, with: a 20-character name, a friend who shares nothing, a deck with hidden cards, a gift, a 50-card trade, a blocked friend view, offline.

## 9. Spec lines that say something else (for `spec-writer`, before the build)
| ID | Must change |
|---|---|
| FRND-005 (a), (d), (f) | tiles with pictures and counts; the tile opens the friend, no View; the chip has its own line; (a): a ⋮ menu beside Add friend (H-1892). "Your username" with Copy (b) stays |
| FRND-062 | the optional `profileCards` (H-1892) |
| FRND-025 | on a friend's deck the `h1` is the deck's name, with one ⋮ (Copy deck list, Add to my decks, Refresh) and no Remove friend; the count line; Refresh in the ⋮ only on phones |
| FRND-066, FRND-068, AC 18 | the friends list now calls `getFriendView` too (tiles on screen, 3 at a time) and may show a held view older than 10 minutes |
| FRND-058 | which filters and sorts are left out (§3), now that Decks has filters; reading the viewer's own collection for Owned |
| FRND-071 (b), (c) | from 64rem the deck and the wishlist show details in a panel, not a dialog; the Missing tab |
| WISH-030 | "on the Wishlist only for now": a friend's wishlist too |
| TRADE-111 | tiles, pictures, "+N", side labels, where the Gift chip sits |
| TRADE-018 / TRADE-020 | a new line: a card on a trade opens read-only details (§1.6); PRICE-060's list of dialogs gets it too |
| PRICE-131, COLL-141, COLL-142 | price sort, filter and tile chip also on a friend's Collection (PRICE-067 allows Collection tiles only) |
| H-830 §4.1, §4.5, §5.1, §5.4, §5.6, §9 | this brief replaces their layout |

## 10. Answered
RJ saw these four choices in the mockup, with the picks below, and answered "i like it" (§0).
1. **How many cards on a friend's tile:** up to three, fanned.
2. **On desktop:** tiles side by side, like Decks.
3. **Which cards:** the ones the friend picks; with no picks the Legends of their decks; with no decks the initial (RJ's later words, §0).
4. **Cards on a trade open their details:** yes.

Nothing is open here. Choices about picking the cards are in [[Brief H-1892 Profile Cards]].
