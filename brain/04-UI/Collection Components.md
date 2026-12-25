---
tags: [ui, handoff, collection, components]
status: proposed
date: 2026-11-24
owner: ui-engineer
for: H-086
brief: "[[Collection]]"
updated: 2026-12-04 (Redesign B: tokens and radii in §0, dialog corners in §6; the Collection place list is a bordered secondary panel and its current row is a filled bar that slides, [[Redesign Option B 2026-12-04]] §7, §11)
---
# Collection components: handoff spec for `builder`

> **Superseded strings (H-1421, 2026-12-13; RJ chat 2026-12-13 "Bugs + all copy as proposed"; [[My Collection]] 0.44):** the spec wins over every string quoted below. Changed: no lede "Every card you own." and the empty state is its heading only; no "Card data as of" line; no Export CSV tooltip; the filtered count is "Showing 8 of 412 cards" (distinct cards, not tiles); ban labels "Banned" and "Banned from Nov 23" (no year); no "1 not counted in your decks" line; "Decks that need this card" is hidden when empty and reads "Decks couldn't be read." on error; Keywords have no source line; Card facts are the labelled rows `Card Type:`, `Domain:`, `Energy: X | Power: Y <Rune>`, `Might:` (the one line "Unit · Fury · 6 energy · 6 might" of H-1421 was reverted by RJ, chat, 2026-12-14, verbatim: "Revert the card details to what it was previously, where it had different rows for each and energy and power was split with |"; [[My Collection]] 0.44.1); "Delete from collection…" everywhere; on desktop the card dialog's title row stays fixed and only the body scrolls.

> This is the component-level spec for H-086. It's built from the approved brief [[Collection]]
> (rev 3 plus RJ's decisions) and adds nothing to the behavior. Where this note and the brief
> disagree on behavior, the brief wins; on a pixel or token value, this note wins. Show every
> piece on `/styleguide` with sample data before it goes on the page.
> Breakpoints match the app: **phone `< 40rem`**, **tablet `40–64rem`**, **desktop `≥ 64rem`**.

## 0. Tokens

### Existing tokens to reuse (`web/src/styles.scss`)
| Need | Token |
|---|---|
| Page / panel / raised surfaces | `--color-bg`, `--color-surface`, `--color-surface-raised` |
| Text | `--color-text`, `--color-text-muted` |
| Dividers (not control edges) | `--color-border` |
| Focus | `--color-focus` via the global `:focus-visible` (2px solid, 2px offset) |
| Ban / warning text | `--color-danger`, `--color-warning` |
| Spacing | `--space-1` 4px · `--space-2` 8px · `--space-3` 12px · `--space-4` 16px · `--space-5` 24px · `--space-6` 32px · `--space-7` 48px |
| Radius | **Redesign B, 2026-12-04 (*default, proposed*; [[Redesign Option B 2026-12-04]] §7, §8):** `--radius-sm` 6px (badge, chips) · `--radius-md` 10px (art) · `--radius-lg` 14px (panels, tiles, menus) · `--radius-xl` 20px (dialogs, phone sheet top corners, empty states) · `--radius-control` 10px (every interactive control: buttons, search, selects, filter buttons, chips) · `--radius-control-inner` 7px (a segment nested in a track) · `--radius-pill` 999px (count badges, removable chips, the ownership meter). *Before Redesign B:* sm 4 · md 6 · lg 8. |
| Type | `--font-display` (H1, dialog title), `--font-sans` body, `--font-size-xs` 12px · `-sm` 14px · `-md` 16px · `-lg` 20px · `-xl` 28px (Redesign B: 1.625rem = 26px; headlines Archivo normal width, weight 700; *default, proposed*) |
| Layout | `--content-max-width`, `--content-gutter`, `--header-height` (3.5rem everywhere since Redesign B, was 4rem from 40rem), `--tabbar-height` 4rem, `--sidebar-width` 15rem and `--sidebar-rail` 4.25rem (5.5rem with a touch screen, which shows captions) from 40rem |
| Motion | `--ease-out`, `--ease-enter`, `--dur-fast` 120ms, `--dur-med` 220ms, `--shadow-rest`, `--shadow-lift`, `.lift` |
| Card shape | `--card-aspect-ratio` 63 / 88, `.card-image` |

### New tokens (add to `:root` and the light block)
| Token | Dark | Light | Measured contrast | Use |
|---|---|---|---|---|
| `--color-border-strong` | `#727D89` | `#7F8994` | dark: bg 3.95, surface 3.45, raised 3.00 · light: white 3.55, bg 3.28, raised 3.02 | Every **control edge** on this page: search field, sort trigger, badge outline, dashed frame, keyword chips. `--color-border` is only 1.29:1 (dark) / 1.42:1 (light) on the surface and fails WCAG 1.4.11 for controls. Map Material's `--mat-sys-outline` to it on this page. |
| `--lock-scrim` | `rgb(0 0 0 / 72%)` | same | white text on it is ≥ 9.1:1 over **any** art (worst case, pure white art, gives `#474747`) | Lock band background |
| `--tile-min` | `9rem` (144px) | same | — | Grid column minimum (Collection keeps 9rem under Redesign B: `tileMin` is unchanged, so 5 tiles across at 1440 with the sidebar open and 4 at 1024 with the rail; Redesign B Open question 5 proposes 8.5rem as a follow-up, *default, proposed*). Exception (H-086 review): 2 columns are kept down to 288px of content, so phone tiles can be ~136–143px |

New icons for `app-icon` (Material Symbols, outlined 400, same pipeline as today): `search`, `close`,
`sort`, `lock`, `download`, `more_vert`, `schedule`, `help`, `chevron_left`, `chevron_right` (exists),
`warning` (exists), `block` (exists).

## 1. Count line (page header)
- **Where:** under the H1 "Collection", in place of the lede once there's data.
- **Element:** `<p class="count-line" role="status" aria-live="polite">`.
- **Type:** `--font-size-sm`, `--color-text-muted`, `tabular-nums`, margin-top `--space-1`.
- **Copy, word for word:**
  - Default: `1,204 copies of 412 cards` (singular: `1 copy of 1 card`, `2 copies of 1 card`). Numbers use `toLocaleString('en-US')`.
  - While a search or filter is active: `Showing 8 of 412 cards` (distinct cards shown of all cards; v0.44, H-1421; was `Showing 12 of 538`, tiles).
- It updates after the 150ms search debounce, never on every keystroke.

## 2. Toolbar (search + sort)
**Layout:** a sticky bar at `top: var(--header-height)`, `z-index` below the header. Background
is the same translucent slate and blur as the header (reuse its rule). Padding is `--space-2` on
top and bottom, and it sits on the content edges. A bottom border (`--color-border`) fades in
once the bar is stuck (`--dur-fast`, `--ease-out`). Use an IntersectionObserver sentinel, the
same trick as the header.

| | Desktop / tablet | Phone |
|---|---|---|
| Row | search (flex 1, max 28rem) on the left · Sort on the right | search (flex 1) · Sort icon button |
| Height of controls | 40px | 44px |

**Search field.** Use Material outlined `mat-form-field` with the subscript hidden, or the plain
`<input type="search">` styled like the Import dialog's text box.
- Role and name: `<input type="search">`, visible placeholder `Search by name`, plus `aria-label="Search by name"`.
- Leading `search` icon (decorative). Trailing clear button only while there's text: icon `close`, `aria-label="Clear search"`, 40×40 hit area (44×44 on phones).
- Border: 1px `--color-border-strong`, `--radius-sm`, background `--color-surface`, text `--font-size-md` (16px, so iOS doesn't zoom).
- **States:** default · hover (border `--color-text-muted`) · focus (global focus ring) · disabled (loading or unreadable store: 50% opacity, `disabled` attribute).
- **Keyboard:** `/` anywhere (when focus isn't in a text field) focuses it. Escape with text clears it; Escape when empty blurs. Typing filters after 150ms.

**Sort.**
- Desktop/tablet: `mat-select` with visible label `Sort by` (label left of the trigger, `--font-size-sm` muted). Trigger 40px tall, min-width 11rem, 1px `--color-border-strong`.
- Phone: an icon button (`sort`), `aria-label="Sort by"`, `aria-haspopup="menu"`, 44×44, opening a `mat-menu` of radio items (`role="menuitemradio"`, `aria-checked`).
- Options, word for word and in this order: `Set & number` (default) · `Name` · `Copies`.
- The URL holds `sort=name` / `sort=copies`. The default is omitted.

**Price sorts and filter (H-1733, 2026-12-24; [[H-1733 Price Filter Brief]]):** while prices are shown, Sort also lists
`Price: low to high` and `Price: high to low`, and a `Price` button after Keywords opens a 320 px panel (phones: a
section of the Filters sheet) with `app-price-filter`: heading and range text, `app-price-slider` (two handles, 44 px
targets, loaded with `@defer`), the "Include cards with no price info" checkbox.

**As built in H-710 (2026-11-29):** this toolbar is now the shared `app-card-search` (SPEC-014 Collection host,
[[Brief H-706 Search and Deck Editor]] Part A) in `web/src/app/shared/search/`: the same field, Sort and sticky rule,
plus a second row of filter group buttons (desktop / tablet) or a Filters button and sheet (phone), and a chips row
with Clear all. Where the build departs from the brief (approved by RJ 2026-12-01 (H-745: "i revewed the ui and i liked all the changes")):
- The **count line stays in the page header** (§1, COLL-010), not under the chips; it is still the only live region.
- The Filters button uses the existing `filter_list` icon (no `tune` glyph added).
- In the phone sheet every option (Set and Keywords too) is a wrap-around toggle chip, not checkbox rows.
- Desktop Keywords menu: its "Filter keywords" field is reachable by pointer only (a `mat-menu` moves focus through
  its items and closes on Tab); the keyword rows themselves are keyboard reachable. Hidden on real data until H-020.
- No `/styleguide` preview of the bar with every group populated yet.

## 3. Count badge, `app-count-badge`
- **Input:** `count: number`. It renders **nothing when count < 2** (RJ decision 3). Built (H-1200): `from` (default 2; the deck editor's results pass 1, DECK-125) and `bump` (the editor's count-up scale, Brief H-706 B5): the editor result uses this same component, no copy of its own.
- **Position (H-1200, SPEC-007 0.25.1 COLL-125; RJ 2026-12-09 "bottom middle", then, after seeing it, "Move it to the bottom right"; was top right):** absolute, at the **bottom right of the art, its right edge `--space-1` (4px) in from the art's right edge** (anchored with `right` and `bottom`, no CSS transform, so a host's bump animation can scale it; at the 1.15 peak it grows about 3px a side, inside the 4px inset), bottom edge `--space-1` (4px) above the art's bottom edge, or 4px above the top edge of the tallest bottom overlay on the tile (lock band or one-line deck band; the compact ownership chip and the editor's "In deck" pill: bottom edge at 28px). Above the art, below the focus ring. *Default, proposed* except "bottom right". At 96px of art width the 32px badge spans x 60 to 92 and the chip / pill x 4 to 66 / 74, so they overlap in x and the lift above them stays at every width (no width test; the badge sits 4px above the overlay: y 28 up). The bottom right of the art holds nothing else; on a real portrait card it is the footer area (builder's close-up to confirm what it covers).
- **How hosts stack it (built H-1200):** `bottom: calc(var(--count-badge-lift, 0px) + var(--space-1))`, placed at the right with `right: var(--space-1)` (v0.25's bottom middle used `inset-inline: 0; margin-inline: auto; width: max-content`; replaced by bottom right in v0.25.1). A host sets `--count-badge-lift` to its overlay's top edge: the Deck detail compact tile `24px` on `.frame--chip` at 40rem and below (chip shown), the editor result `24px` on `.art` (the pill always shows with `×n`). The Collection tile projects the badge **into** `app-lock-band` (`<ng-content>`), which sets `--count-badge-lift: 100%`, so it sits 4px above the band at any band height (the one-line deck band measures 20px: badge bottom edge at 24px; the older two-line lock band, styleguide only, is taller).
- **Top left (H-1569, SPEC-020 SCAN-123):** the input `topLeft` puts the same badge 4px in from its host's top left corner; only the scan screen's card strip uses it (with `from` 1).
- **Box (H-1843, SPEC-007 0.56 COLL-125 (c); the look RJ 2026-12-25, the numbers *default, proposed*):** a tag that leans right, keyword green `#0b836b` with a 1.5px white edge and white figures, the same in both themes. Height **1.5rem (1.625rem on phones)**, so 24 / 26px that grow with large text; min-width 36px, padding 0 11px, slant 7px (8px and 6px on the scan strip). No radius, no shadow.
- **Text:** `×N` (U+00D7, no space), `--font-size-sm` (14px, was `--font-size-xs`) weight 700, `--color-text`, `tabular-nums`, centered. Contrast (computed from `web/src/styles.scss`, H-1200): **11.8:1 dark** (`#e8eaed` on `#262b31`), **14.9:1 light** (`#161a1f` on `#e9edf1`); the border is decorative (3.3:1 dark, 3.0:1 light against the fill).
- **Accessibility:** the visible `×3` is `aria-hidden="true"`. When used alone, add a visually hidden `3 copies`. Inside the tile, the tile's accessible name already says "3 copies", so the badge is wholly `aria-hidden`.
- **States:** only one. No hover; no motion when the count changes, except the editor's bump (`bump`).
- **Forced colors:** border `CanvasText`, background `Canvas`.

## 4. Lock band, `app-lock-band`
- **Inputs:** `copies: number` (sum of `hold` over the card's locked uses), `decks: string[]` (the locked deck names holding ≥ 1 copy, in lock order). It renders nothing when `copies === 0`.
- **Position:** absolute, bottom of the art, full art width, inside the art's rounded clip (bottom corners `--radius-md`).
- **Box:** background `var(--lock-scrim)`, padding `--space-1` `--space-2`, `display: flex; gap: --space-1; align-items: flex-start`.
- **Text:** `#FFFFFF`, `--font-size-xs`, weight 600, line-height 1.3, **at most 2 lines** (`-webkit-line-clamp: 2`). The deck name is what gets cut, with an ellipsis. Icon `lock` 14px, white, decorative.
- **Copy, word for word:**
  - One deck: `2 of this card locked in Jinx Aggro`
  - Several decks: `3 of this card locked in 2 decks`
  - (copies is always ≥ 1; "1 of this card locked in Jinx Aggro".)
- **Accessibility:** `aria-hidden="true"` inside the tile, because the tile's accessible name carries the full text with every deck name (§5). Never color alone: it's text plus an icon.
- **Same band on every printing tile of the card.** It is never assigned to a printing: the engine holds copies per `cardKey` only.
- **Forced colors:** background `Canvas`, text `CanvasText`, top border 1px `CanvasText`.
- **States:** present / absent. No motion.

## 5. Collection tile, `app-collection-tile`
**Structure:**
```
<li role="listitem" aria-setsize=N aria-posinset=i>
  <button type="button" class="tile" [attr.aria-label]="name" tabindex=0|-1>
    <div class="frame">  ← app-card-art state="full" fill=1 decorative
      app-count-badge (bottom right, no band shown)
      app-lock-band (bottom) > app-count-badge (stacked 4px above the band, COLL-125)
    </div>
  </button>
</li>
```
- **Reuse:** `app-card-art` with `state="full"`, `[fill]="1"`, `decorative`, `imageUrl` = the thumbnail. **Never** `partial` or `none`. Missing image: its existing placeholder (the color is fixed by H-088).
- **Size:** fills its grid cell. The grid is `repeat(auto-fill, minmax(var(--tile-min), 1fr))`.
  | | Desktop 1440 | Desktop 1024 | Tablet 768 | Phone 390 |
  |---|---|---|---|---|
  | Columns (content width) | 7 (1152px) | 6 (992px) | 4 (736px) | 2 (358px) |
  | Column gap / row gap | `--space-4` / `--space-4` | `--space-4` / `--space-4` | `--space-3` / `--space-3` | `--space-3` / `--space-3` |
  | Tile width | ~151px | ~152px | ~175px | ~173px |
  The art height follows `--card-aspect-ratio` (63/88), so each row's height = tile width × 88/63 + gap. Measure it once per resize for the virtual scroll.
- **Button reset:** no background, border or padding, `display:block; width:100%`, `border-radius: var(--radius-md)`, `cursor: pointer`.
- **Price chip (H-1733, only in a price sort):** `app-price-chip`, 20 px high, over the art's bottom left, 4 px in, on
  `--color-surface-raised`; the count badge moves up 24 px above it. It is a **sibling** of the button (both inside a
  `.box` that takes the lift and press), a link to TCGplayer named as the dialog's chip; plain (and `aria-hidden`, the
  tile name saying the price) with no product or in Select mode. The grid stays one Tab stop plus the current tile's chip.
- **Stand-in chip (H-1810, SPEC-007 COLL-145, SPEC-001 CARD-086):** `app-stand-in-chip`, the word "Stand-in" on a tile
  that shows a stand-in's picture (`standInPicture`, not the dashed-frame `standIn`). 20 px high, over the art's top right,
  4 px in, `--font-size-xs` weight 600 on `--color-surface-raised` with a 1 px `--color-border-strong` edge (10 px type below
  22rem wide); `aria-hidden`, takes no presses, stays in Select mode and on a picture that failed. Also on the Wishlist
  tile; never on deck pictures. Forced colors: `CanvasText` on `Canvas`.
- **Variants:**
  | Variant | Art | Extra |
  |---|---|---|
  | `printing` | that printing's thumbnail | — |
  | `unassigned` | the card's default printing thumbnail | **dashed frame**: `outline: 1px dashed var(--color-border-strong); outline-offset: 2px` on `.frame` (doesn't change the size) |
  | `missing` | the card's default printing thumbnail | the same dashed frame |
- **States:**
  | State | Visual | Tokens |
  |---|---|---|
  | default | art at rest | `--shadow-rest` |
  | hover (fine pointer only) | `.lift`: rises 2px, `--shadow-lift` | `--dur-med`, `--ease-out` |
  | active | press `translateY(1px) scale(.98)`, 90ms (same as buttons) | — |
  | focus-visible | global ring on the button: 2px `--color-focus`, 2px offset, following `--radius-md`. For dashed-frame variants, the ring sits outside the dashed outline (outline-offset 4px on the button) | never animated |
  | loading image | the `.card-image` box keeps the 63:88 space, background `--color-surface-raised` | — |
  | image failed / null | `app-card-art` text placeholder with the name | — |
- **Accessible name** (`aria-label` on the button), built in this order and joined with ", ":
  1. card name: `Kai'Sa, Survivor`
  2. printing: `OGN-007a Showcase` (code + variant label when not base/unknown; a stand-in's picture adds `, stand-in picture`, H-1810) · or `Printing not specified` · or `Printing no longer found: OGN-005` / `Printing no longer found (id <printingId>)`
  3. copies: `1 copy` / `3 copies` (always, even at 1, since there's no badge then)
  4. locks, if any: `2 of this card locked in Jinx Aggro` · several decks: `3 of this card locked in Jinx Aggro and Kennen Tempo` (three or more: `A, B and C`)
  5. ban, only when `banned`: `banned` (SPEC-007 0.18.1 COLL-101 (e); "banned from" and "ban status unknown" are dialog-only)
  Example: "Kai'Sa, Survivor, OGN-007a Showcase, 3 copies, 2 of this card locked in Jinx Aggro, banned".
- **Grid keyboard (roving tabindex):** the grid is one Tab stop, and the last focused tile (or the first one) has `tabindex=0`. ← → move by one, ↑ ↓ by one row (the current column count), Home / End go to the row's first / last tile, Ctrl+Home / Ctrl+End to the first / last tile overall. Enter / Space opens the dialog. When virtual scroll would recycle the focused tile's row, keep that row rendered (or `scrollIntoView({block:'nearest'})` before moving focus).
- **Container:** `<ul role="list" aria-label="Your cards" aria-describedby="count-line">` (reset the list style).

## 6. Card dialog, `app-card-dialog`
**Shell:** `MatDialog`, `role="dialog"`, `aria-labelledby` = the title id, `autoFocus` on the
close button, `restoreFocus: true` (back to the tile).
| | Desktop ≥ 64rem | Tablet | Phone < 40rem |
|---|---|---|---|
| Size | width `min(56rem, 100vw − 2 × --content-gutter)`, max-height `min(90svh, 52rem)`, body scrolls | same, width `min(40rem, …)` | full screen (`100vw × 100svh`, no radius), padding-bottom `env(safe-area-inset-bottom)` |
| Layout | 2 columns: art 20rem · info flex 1, gap `--space-6` | 2 columns: art 14rem · info | 1 column: art centered, `width: min(60vw, 16rem)`, then info |
| Radius | `--radius-xl` 20px (Redesign B; was `--radius-lg`) | `--radius-xl` 20px | 0 (the later phone update below makes it a sheet with 20px top corners) |
| Padding | `--space-6` | `--space-5` | `--space-4` |

> **Phone update (H-735, 2026-11-29; as built in H-699, PR #147; the design is [[Brief H-698 Card Dialog Mobile]], which wins on the phone column of the table above).**
> On phones (`max-width: 40rem`) the dialog is a **full-height bottom sheet** (`100vw`, height `100dvh` minus the top safe area and 12 px of dimmed page, top corners `--radius-xl` 20px (Redesign B, 2026-12-04, *default, proposed*; was `--radius-lg`), bottom corners square), not full screen. The head (grab handle, title, Close 44 × 44) is fixed; only the body scrolls, so there is no sticky header. **Previous / Next on phones (SPEC-007 0.43 COLL-136, H-1471):** a step bar fixed at the bottom of the sheet, the deck sheet's (visible "Previous" / "Next", names "Previous card" / "Next card", 44 px high, disabled at the ends, last in tab order); the head shows only Close. Focus goes to the sheet container on open, not to Close. A downward drag on the head, or in the body once it is at its top (RJ 2026-11-28), moves the sheet; past 120 px (or 25% of the height, whichever is less) or a flick over 0.5 px/ms closes it, else it snaps back. **Back (system or browser) closes the dialog and stays on the page** (the dialog adds one history entry, RJ 2026-11-28); Close, swipe, backdrop and Escape remove that entry. Above 40rem nothing changes. Motion on phones: the sheet slides up and down (`--dur-med`) instead of the rise above; reduced motion shows no slide.

**Header row** (sticky at the top of the dialog body on phones; on phones see the update above: the head is fixed): the title
`<h2 id="…">Kai'Sa, Survivor</h2>` (`--font-display`, `--font-size-lg` on phones, `--font-size-xl`
on desktop). On the right: desktop has `Previous card` / `Next card` icon buttons (`chevron_left`
/ `chevron_right`, `aria-label` with those exact words, 40×40, disabled at the ends), then
`Close` (`close` icon, `aria-label="Close"`, 40×40 desktop / 44×44 phone).

**Art column:** `app-card-art` `state="full"` `fill=1`, **not** decorative (alt = card name),
`imageUrl` = `fullUrl`. The thumbnail shows first at the same size and swaps when the full image
loads, with no layout shift. Unassigned and missing entries show the default printing with the
dashed frame. **Ban label** under the art, margin-top `--space-3` (see §7).

**Info column** (sections are separated by `--space-5`; each section heading is `<h3>` at
`--font-size-sm`, weight 600, `--color-text-muted`, margin-bottom `--space-2`):

1. **Printing line** (no heading): `<p class="printing">` at `--font-size-lg`, weight 600, `--color-text`.
   - **Foil copies and Promo copies rows (H-1641, H-1765, [[My Collection]] COLL-139, COLL-143, COLL-144, [[H-1640 Foil Marking Brief]] §3):** the last rows of the heading block, above the place block, Promo directly under Foil with the same look (`.mark-row`), on all four tiles. Promo shows only for a printing with a promo version or with a promo copy in any place, and stays while the dialog is on that printing. Foil: label "Foil copies", then `−` / a 5ch digits-only box / `+` and "of <m>" (group "Foil copies of <printing>"; buttons "Fewer foil copies" / "More foil copies", `disabledInteractive` at the ends). Hidden (not rendered) for a print with no non-foil version (COLL-140) or with nothing to mark. A change saves at once and announces "Foil copies: n of m" ("Promo copies: n of m"); when it empties the tile shown, the dialog switches in place to the tile that differs only in that mark.
   - Copy: `OGN-007a Showcase · 3 copies` · `OGN-007 · 1 copy` · `Printing not specified · 3 copies` · `Printing no longer found: OGN-005 · 1 copy`.
   - Excluded copies: no line (removed in v0.44, H-1421; the tag chip and the Where row say it).
2. **All printings** (only when the card has ≥ 2 entries): heading `You own 6 across all printings`, then `<ul>` of rows in set order.
   - Each row reads `2 × OGN-007` / `3 × OGN-007a Showcase` / `1 × Printing not specified`.
   - The clicked one shows ` (this one)` and is plain text with `aria-current="true"`.
   - The others are `<button>`s styled as text links (`--color-accent-text`, underline on hover), min-height 32px on desktop / 44px on phones, with `aria-label` "Show OGN-007, 2 copies".
   - Activating one swaps the art, printing line and title focus in place (no animation), keeps the dialog open, and moves focus to the printing line (`tabindex=-1`).
3. **Locked in** (only when ≥ 1 locked deck holds copies): heading `Locked in`, help line `Decks lock copies by card name, any printing.` (`--font-size-xs` muted).
   - Rows: `lock` icon (14px, muted) · deck name (**plain text, as built**: `<span class="deck">` in `card-dialog.ts`, no link; the earlier "a link to `/decks/:id` when that route renders a deck" was not built, H-741; whether to link is Open question 1 below) · right-aligned `2 copies`. When the deck is short on this card, append ` · short` (muted).
   - Rows are `--space-2` tall gaps with a 1px `--color-border` divider between them.
4. **Could fit in** (always shown, for every card, runes included, COLL-089): heading `Could fit in`.
   - Rows: deck name (plain text, as above) · right-aligned existing **`app-ownership-chip`** with `[state]` and `[label]` from `tileOwnership(min(available, need), need)`. The label is `1 of 3 available` / `2 of 2 available`.
   - Order: fully available first, then by deck name.
   - Empty: the section is hidden (v0.44, H-1421; was `None of your decks use this card.` / `None of your other decks use this card.`).
   - Runes get sections 3 and 4 like any card (COLL-089, H-098); the dialog has no rune-specific line.
5. **Keywords:** **hidden** until H-089 / H-090 land. Reserve the component (`app-keyword-list`, rows of an outlined chip + definition + `Source: <source>, as of <date>`) but don't render it.

**Keyboard:** Tab cycles inside the dialog (focus trap). Escape closes it, and focus returns to
the tile. On every screen size (COLL-136, H-1471) `[` / `]` = Previous / Next card through the tiles shown (sort,
filter, search, place), except while a text field of the dialog (the Tags field) has focus; the grid
scrolls so the tile is in view, and focus returns to the tile of the card last shown on close (the nearest tile when
that card has left the tiles shown; the dialog then stays on it with both buttons disabled).

**Open question 1 for RJ (H-741, 2026-11-30): "links?"** Should the deck names in this dialog's deck lists link to the deck (`/decks/:id`)? **Default, proposed: no, they stay plain text as built.** If RJ says yes: a builder item adds the links (this section's rows, and the "Decks that need this card" list of SPEC-007 section L when H-723 builds it, which SPEC-015 COPY-074 already specifies as linking to the deck); a link follows OWN-113 (d) and COLL-093 (e): the dialog is in the history stack, and following the link must keep its entry so Back reopens the dialog. The reopen record is already registered (`card-dialog.ts` `reopen`), so no new history work is needed. Until RJ answers nothing is built.

**Motion:** open fades and scales from `.98` to `1` over `--dur-med` with `--ease-enter`. On phones
it rises 24px instead of scaling. Close fades out over `--dur-fast`. The backdrop is Material's
default. Under reduced motion it just appears (the global block covers this).

## 7. Status label, `app-status-label` (ban, in the dialog)
Extract the `.ban` style from `app-card-tile` into this component, and switch `app-card-tile` to it.
| Variant | Icon | Color | Copy, word for word |
|---|---|---|---|
| `banned` | `block` | `--color-danger` (6.51 dark surface / 7.07 light white) | `Banned` (v0.44, H-1421; was `Banned since Nov 23, 2026`) |
| `upcoming` | `schedule` | `--color-warning` (6.66 / 6.73) | `Banned from Nov 23` (v0.44, H-1421; no year) |
| `unknown` | `help` | `--color-text-muted` (5.66 / 6.40) | `Ban status unknown` |
Inline-flex with gap 2px, `--font-size-xs` 600, icon 14px, dates from `formatIsoDate()`. It's text,
so it needs no role. Not-banned shows nothing.

## 8. Page states
All use the existing **`app-empty-state`** (deck mark, h2, message, actions) or a banner. The banner
is a new small pattern; you can reuse the Import dialog's issue box style if it fits: 1px border in
the status color, `--radius-md`, `--space-3` padding, icon + text + action, `--color-surface`
background.

| State | Component | Role | Copy, word for word | Actions |
|---|---|---|---|---|
| Empty collection | `app-empty-state`, no toolbar | region (existing) | heading `Your collection is empty` only (v0.44, H-1421: no lede `Every card you own.`, no message line) | link button `Import collection` → `/import?type=collection` |
| Loading (> 200ms) | count line placeholder (1em tall, 10rem wide, `--color-surface-raised`, `--radius-sm`), toolbar disabled, **12 skeleton tiles**: 63:88 boxes in `--color-surface-raised`, `--radius-md`, no shimmer | the grid gets `aria-busy="true"`, plus a visually hidden `Loading your collection…` | — | — |
| Search finds nothing | `app-empty-state` in place of the grid | region | heading `No cards match “zhonya”.` (curly quotes, the user's text) · no message | `.button` `Clear search` (focus goes to the search field) |
| Unreadable collection | banner, `--color-danger` | `role="alert"` | `Your collection couldn't be read. It may have been saved by a newer version of Rift Builder. Nothing was changed or deleted.` | `Reload` |
| Card data didn't load (COLL-090, as built; H-158) | banner, `--color-warning`, no grid | `role="alert"` | `Card data couldn't load. Your cards are safe. Names and images will show once it loads.` | `Try again` |
| Ban list didn't load | notice line under the count line, muted with the `help` icon | `role="status"` | `The ban list couldn't load, so ban status is unknown.` | dismiss ✕ `aria-label="Dismiss"` |
| Locks unreadable | notice line | `role="status"` | `Locked decks couldn't be read, so locked copies aren't shown.` | dismiss |
| Unknown URL value | notice line | `role="status"` | `1 filter value not found and was ignored` (verbatim, COLL-062) | dismiss |
| Card gone while its dialog is open | the dialog closes, then a snack bar | polite | `This card is no longer in your collection.` | — |
| Unresolved cards | section after the grid: `<h2>Unresolved cards</h2>` (`--font-size-lg`), text, then a `<ul>` of rows `<cardKey> · ×3` (`--font-size-sm`, `--font-mono` only for the key) | — | `These cards aren't in the current card data. Import them again to match them.` | — |
| Export done | `MatSnackBar`, 6s | polite | `Exported 1,204 copies of 412 cards.` plus, as separate snack bars or lines, the spec notices verbatim: `<n> copies were saved without their printing.` · `<n> cards not in the card data were left out.` · `<card> may not import back as written.` | — |

**Export button:** desktop/tablet, a `.button` (secondary, outlined) with the `download` icon and
the label `Export CSV`, at the right of the H1 row, with `title` set to `Exports your whole
collection.` On phones it's under ⋯ (`more_vert`, `aria-label="More"`), as the menu item
`Export CSV`. It's hidden in the empty state.

## 9. Motion summary (existing tokens only)
| Element | Trigger | Motion | Tokens |
|---|---|---|---|
| Tile | hover (fine pointer) | `.lift` rise 2px + `--shadow-lift` | `--dur-med`, `--ease-out` |
| Tile | press | `translateY(1px) scale(.98)` | 90ms (as buttons) |
| Toolbar border | stuck | fades in | `--dur-fast`, `--ease-out` |
| Dialog | open / close | fade + scale .98 (phone: rise 24px) / fade out | `--dur-med` `--ease-enter` / `--dur-fast` |
| Results, badge, band, printing switch | change | none, instant | — |
All of this goes through the global reduced-motion block. Nothing plays on load.

## 10. Reviewer checklist (adds to brief A1–A14)
- Control edges measure ≥ 3:1 (search field, sort trigger, badge outline, dashed frame) in both themes.
- The lock band is legible over the lightest fixture art, and its 2-line clamp holds at 390.
- No tile's art is ever `partial` / `none`, and there's no grayscale anywhere on the page.
- The tile accessible names match §5 exactly, in that order.
- The grid is one Tab stop. Arrows move focus, Enter opens the dialog, and Escape returns focus to the same tile.
- 44×44 targets on phones: clear search, sort, close, the printing switcher rows and More.
- `/styleguide` shows: the badge (×2, ×12, ×999), the band (one deck, long deck name, several decks), tiles (printing, unassigned, missing, no image, focused), the dialog (multi-printing, locked + short, no decks, a rune in a locked and an unlocked deck, shown like any card) and the status labels.

## 11. Collection places (H-723, built 2026-11-30)

Built from [[Brief H-707 Collection Folders]], [[My Collection]] COLL-112…119 and [[Physical Copies and Folders]] COPY-009…026, 070…076. Code: `shared/collection/places-view.ts` (pure view model and every string), `place-rail.ts` (rail and phone "Show" sheet), `folder-dialog.ts`, `move-dialog.ts`, `delete-copies-dialog.ts`; `core/copies/copies.service.ts` gains `move`, `createFolder`, `updateFolder`, `deleteFolder` / `restoreFolder`, `deleteFromCollection` / `undoDelete`.

- **Rail** (desktop ≥ 1024): `nav "Collection places"`, plain links with `aria-current="page"`; a click keeps the search keys (the page navigates). Phone: the location button "Place: <name>" opens the sheet "Show"; tablet: a menu.
- **Place header:** H2 (focused on a place change, title "<place> · Collection · Rift Builder"), Select (Card Inbox and folders), folder ⋮ menu (Rename, Change icon, Use for decks as a menu checkbox, Delete folder), count line, tag line with Show (`excluded=1`).
- **Tiles:** deck band ("1 in Jinx Aggro", "3 in 2 decks") in Master and In decks only; Select mode adds a check and `aria-pressed`.
- **Card dialog:** the place block (Move…, Remove from folder with "Remove how many?", Delete from collection), "Where your copies are", "Decks that need this card"; Could fit in and Locked in are gone. Decks unreadable: "Your decks couldn't be read, so Decks that need this card isn't shown." (COLL-109 (c) renamed, approved by RJ 2026-12-01 (H-745: "i revewed the ui and i liked all the changes")).
- **Disabled buttons** (Create folder, Move, New folder at 100) use `disabledInteractive` so they stay focusable and say why.

**Builder departures from the brief** (approved by RJ 2026-12-01 (H-745: "i revewed the ui and i liked all the changes")): the folder ⋮ menu sits next to the H2 on every size (brief: page ⋯ menu on tablet and phone); Move and New folder are plain dialogs on phones (not sheet / full screen); "Excluded from decks" is a page-level chip, not counted in the Filters badge; Select's Move and Remove only in Card Inbox and folders (until 2026-12-10: since H-1136, RJ, they work in every place, Master collection and In decks included; [[My Collection]] COLL-118 (f)); the card dialog stays open after Remove from folder ("In this folder: 0 copies"); a locked deck holding the card is listed disabled "Locked, complete" in Move (COPY-021) although SPEC-015 AC 4 says "not listed". Built in H-753: the rail's active bar is one element that slides between rows (`--dur-med`, `--ease-out`; a measured transform, not a view transition, because the place change goes through the router; reduced motion: it jumps), and the rail shows 6 skeleton rows (`aria-busy`, hidden "Loading your places…") while the folders load.

## Scrolling measurement, Large (5,000) set at 390 px (H-696, 2026-12-01)

Real Chromium via `web/e2e/collection-scroll.e2e.ts` (dev server, headless; 608,214 px page; wheel flick down then back, 100 and 200 px per frame): frames p50 16.7 ms, p95 16.7 ms, worst 16.8 to 33.4 ms, **0 frames over 100 ms**. Card nodes (`[data-entry]`): 12 at top, 22 in the middle, 10 at the end, 22 at most while flicking (limit about 400). CLS from the list **0** after the fix; before it, the virtual viewport's content-wrapper transform trailed the scroll by a frame and rows showed as layout shifts (CLS 7.6 at 50 px per frame, 15 at 100, 31 at 200). Fix: each `.grid-row` is placed by its own `top = row index x rowHeight` and the cdk wrapper transform is off (`collection-page.scss` / `.html`). The page FAB collapsing to its icon while scrolling adds a separate 0.04 (its designed width transition, H-733 S11), counted apart. Back from a card sheet and Escape both keep the scroll position (same test file).

## Card search loose ends (H-744, 2026-12-01)
Decisions marked *default, proposed* wait for RJ.
- **Keywords menu, keyboard (fixed):** the "Filter keywords" field is not a menu item, so the arrow keys never reached it. The Keywords menu now **opens with focus in the field**; ArrowDown moves to the first row (the "Has any" mode), ArrowUp does the same, Escape closes and returns focus to the button. Reopen the menu to get back to the field. *default, proposed.* Tests: `collection-search.spec.ts` "H-744 SEARCH-028 ..."; e2e `card-search.e2e.ts` "H-744 /styleguide preview ...".
- **`/styleguide` preview (built):** "Card search · every group filled" (`pages/styleguide/search-preview.ts`) is the real `app-card-search` on four invented cards that fill Domain, Type, Rarity, Cost, Might, Set, Keywords and More (Champion Unit, Signature, Preview, tag, Variant, Artist, Owned, Ban), with the matching names listed under it. Test: `search-preview.spec.ts`.
- **Comma in a value (fixed):** a keyword such as "Fury, Fire" now survives the URL and the remembered state (see API Contracts "Card search"). Tests: `card-search.spec.ts` "H-744 a filter value with a comma ..." and `collection-search.spec.ts` "H-744 SEARCH-070 ...".
- **Unresolved cards and filters (kept, *default, proposed*):** while any filter is on, the "Unresolved cards" section stays hidden. COLL-111 (b)'s "unassigned and missing-printing entries are Unknown" is already built per entry (they are results with no printing and match only the Unknown option, SEARCH-002/005/041, `card-search.spec.ts` "Collection (per entry) ..."). A truly unresolved record (cardKey not in the catalog) has no card, so every field is unknown to us, and COLL-015 says it is excluded from attribute filters; an Unknown option would also only be offered when a resolved result has an Unknown field (SEARCH-041). Test: `collection-search.spec.ts` "H-744 COLL-015 / COLL-111 (b) ...". Spec wording suggested in the session report.
- **Browser pass, keyboard and reduced motion (done on the preview, Chromium, dark, `prefers-reduced-motion: reduce`):** Escape returns focus to the group button; the controls have no transition; button text on its background is at least 4.5:1 (computed in the test). `/` focusing the name field is the existing Collection e2e "H-710 desktop" test (A9 point 9). Not covered by a browser: forced-colors and a screen reader read-through.


## H-752 places polish (kept, measured 2026-12-01)

- **Where your copies are, phones (390):** Move and Locked / Read-only in each row measure 44 px tall (`min-height: 44px` on `.row-move` and `.locked`; the critique's "about 20 px" was not reproduced). No visual bulk added. Test: `web/e2e/collection-places.e2e.ts` "H-752 phone 390".
- **Rail count (12 px, `--color-text-muted`):** light `#56606b` on page `#f4f6f8` 5.91, on active row `#e9edf1` 5.44; dark `#9aa3ad` on `#1b1f24` 6.48, on active row `#2d343c` 4.93. All at or above 4.5:1, so kept with no token change.

## 12. Phone header, compact grid and one-line band (H-789, built 2026-12-01)
SPEC-007 COLL-121…123 ([[Brief H-786 Home and Redesign]] §3.1, §3.2, §3.4; values *default, proposed* unless quoted from RJ in [[Design Direction]]).
- **Heading row (phones):** `button.place-switcher` (44 px, Archivo 20 px, weight 700 since Redesign B (was 800), place icon, `expand_more`; accessible name "Location: <place>") opens the Show sheet; at the right `.phone-tools` holds a place's Select and folder ⋮ (Card Inbox, folders) and the Export CSV icon. The `h1` "Collection" is `.visually-hidden` while the switcher shows (with places readable). The place header (`.place-head`) is not rendered on phones; its count line and tag line sit in the page header (`ng-template #placeStatus`, shared with the place header from 40rem). After a place pick from the sheet, focus goes to the switcher.
- **Search row:** `app-card-search` stays sticky under the site header; on phones its 1 px bottom edge is always on.
- **Grid:** `gridLayout()` (collection-view.ts): phones 3 columns and an 8 px gap, whatever the width; tablet and desktop as before (`columnsFor`, 12 / 16 px gaps). The skeleton follows (3 across, 8 px on phones). H-798: `.grid-host` reserves rows × row height from its first layout, so a scroll made over the skeleton is kept (R-06).
- **Deck band:** `app-lock-band [oneLine]="true"`: 20 px tall, 14 px deck icon that never shrinks, text on one line with an ellipsis ("1 in Generat…" at 104 px). The full text stays in the tile's accessible name. The older two-line lock band (styleguide only) is unchanged.
- Measured (Playwright, Large test set, 2026-12-01): see the H-789 e2e log (`web/e2e/redesign-h789.e2e.ts`).
