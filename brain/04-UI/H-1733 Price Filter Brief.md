---
title: Brief H-1733 - Collection price sort, price range filter and the tile price link
tags: [ui, brief, collection, prices, mobile]
status: ready for builder; RJ's words below are decided, everything else is *default, proposed*
board: H-1733
specs: SPEC-007 0.48 COLL-141, COLL-142 (ACs 98 to 102); SPEC-021 0.2.9 PRICE-055, PRICE-060, PRICE-130, PRICE-131 (AC 37)
date: 2026-12-24
---
# Brief H-1733: Price sort and price range filter

> Design only. **The spec wins on behavior.** Looked at: the code (`shared/search/`, `shared/prices/price-chip.ts`, `shared/collection/collection-tile.ts`, `count-badge.ts`, `shared/deck/card-art.ts`, `shared/card-sheet/`) and the older H-1200 Collection screenshots at 390 and 1440. The app was not run. Contrast is computed from the tokens; text widths are measured in Segoe UI and Arial, so phones' own fonts still need a look.
> Related: [[Brief H-1511 Price Chips]], [[Brief H-706 Search and Deck Editor]], [[Design Direction]], [[My Collection]], [[TCGplayer Prices]].

## RJ decided
- The words quoted in [[My Collection]] section W: the two orders, a low and high range on a slider, a "no price info" toggle, one copy's price, the price on tiles while sorting by price.
- **The tile's price is a link** (chat, 2026-12-24; asked "Should the price shown on a Collection tile link to TCGplayer?"): "Yes, make it a link".

**Everything below is *default, proposed*.**

## 1. The slider: two native range inputs, not MatSlider
MatSlider doesn't fit: it lets both handles share a stop, its unselected track is drawn at 24 % opacity, and it adds a Material module we use nowhere else. Build one small component with two `<input type="range" min="0" max="13" step="1">`, one per handle, whose values are stop indexes. The inputs give the keyboard, focus and screen reader behavior; the track and handles are drawn, and our own pointer code moves them.

- **Lazy:** 599.99 of 600 kB is used. Load the component with `@defer` from both the panel and the sheet, with its space reserved (no jump). Check in the build output that neither it nor the price sort and URL code grows the initial bundle.
- **Limits:** the low input's `max` is the high index minus 1, the high input's `min` the low index plus 1, so End and Home stop where the spec says. `aria-valuetext` carries the spoken value.

**Geometry** (the same in the 320 px panel and the sheet):

| Part | Value |
|---|---|
| Strip | 44 px high, the full inner width of the panel or sheet (it runs over the 16 px side padding) |
| Stops | the first and last are 35 px from the strip's edges; 13 equal gaps: 19.2 px at 320, 24.6 px at 390 |
| Track | 4 px, `--color-border-strong`, round ends |
| Selected range | 6 px, `--color-accent`, so it differs in thickness as well as color |
| Handle | 18 px circle, `--color-accent`, with a 2 px `--color-surface` ring. At 320 two neighbors just fit side by side |
| Scale | no mark per stop. Five labels under the track at their stops: $0, $1, $10, $100, $1,000+ (12 px, `--color-text-muted`, `aria-hidden`), because the scale isn't even |

**Neighboring handles:** each handle has its own 44 x 44 px target, centered on it. When two targets would overlap, each shifts away from the other so that they meet at the midpoint. The 35 px inset leaves room for this at both ends. Whichever handle you press on its side is the one that moves.

**States**
- **Hover** (fine pointer): an 8 px halo, accent at 16 %. **Pressed:** the same halo at 24 %, no growth. The handle in use is drawn on top.
- **Focus-visible:** 2 px `--color-focus` outline, 2 px offset. Pressing a handle also focuses its input.
- **Dragging:** the handle snaps from stop to stop and the range text follows live. On desktop the results change on release only. A canceled drag returns to where it started.
- **Tap on the bare track:** the nearest handle moves to that stop.
- **Motion:** 80 ms move on a tap or key, none while dragging; instant under reduced motion.
- **Forced colors:** track 1 px `CanvasText` border, range and handles `Highlight`, focus outline `CanvasText`.

| Contrast on `--color-surface` | Dark | Light | Needs |
|---|---|---|---|
| Track | 3.70 | 3.55 | 3 |
| Selected range, handles | 6.50 | 5.47 | 3 |
| Focus outline | 8.69 | 5.47 | 3 |
| Range text | 13.43 | 17.48 | 4.5 |
| Scale labels | 6.48 | 6.40 | 4.5 |

## 2. Desktop: the Price button and panel (above 40rem)
- **Button:** the existing `.filter-button` (36 px, `expand_more`), after Keywords and before More. Active when a range is set: accent border plus the count chip "1", named "Price, 1 active". The toggle alone doesn't make it active. `aria-haspopup="dialog"`, `aria-expanded`.
- **Panel:** a CDK connected overlay, 320 px wide, 4 px under the button, left edges aligned, pushed in at the window's edge. `--color-surface`, 1 px `--color-border`, the menus' corners and shadow. It has the menus' transparent backdrop, so an outside press only closes it and focus returns to the button.
- **Focus:** `role="dialog"`, `aria-label="Price filter"`; focus starts on the panel itself, so the first Tab reaches "Lowest price", then "Highest price", then the toggle. Tab stays inside; Escape closes.

```
+--------------------------------------+
| Price               $1.00 to $5.00   |  14 px, 600; the range right-aligned
|   ----------O======O--------------   |  44 px strip
|   $0      $1      $10    $100 $1,000+|  12 px, muted
| [x] Include cards with no price info |  44 px row
+--------------------------------------+
```
The toggle is a checkbox in the filter menus' look (18 px `.box`, then the label); the whole row is the target.

## 3. Phone: the Price section in the Filters sheet
- A `.section` after Keywords and before More: the h3 "Price" with the range text at the right of the same line, the strip, the scale, then the toggle as a 44 px `.opt` chip with a check mark, like "Include rules text". At 320 everything fits on its line ("$200.00 to $500.00" is about 135 px).
- **No sheet drag:** `CardSheet` follows `touchstart` and `touchmove` from the sheet body, so stop both at the handles, and give the handles `touch-action: none`. The bare track keeps `pan-y`: a swipe that starts there still scrolls the sheet and changes nothing; only a tap moves a handle.
- "Show n cards" updates its number when a handle is released. Clear all in the sheet also resets the range and the toggle. The Filters badge counts Price as one.

## 4. The price link on Collection tiles
**Structure:** the chip is a **sibling** of the tile's button, laid over it, never inside it. Wrap the button and the chip in one box and move the hover lift to that box, so the chip travels with the tile and the tile doesn't drop when the pointer reaches the chip. The box is also what shrinks when the tile's button is pressed; pressing the chip moves nothing.

**Look:** `app-price-chip`, same pill, weight and border as the card dialog's link chip, with these differences:

| | Card dialog | Tile above 40rem | Tile at 40rem and below |
|---|---|---|---|
| Height | 24 px | 20 px | 20 px |
| Text, side padding | 14 px, 8 px | 12 px, 6 px | 11 px, 5 px |
| Fill | none | `--color-surface-raised` (the badge's) | the same |
| Icons | `sell`, `open_in_new` | `open_in_new` 12 px only | the same, 10 px; none on "No Price Info" |

Text on that fill is 11.83 dark and 14.85 light; muted text 5.72 and 5.44. Add height and fill as custom properties beside the chip's existing ones.

**States of the chip alone:** hover: border `--color-text` and a slightly lighter fill (`--color-text` at 8 % mixed into the raised fill, so it stays opaque); the tile stays raised. Pressed: the same at 16 %. Focus-visible: 2 px `--color-focus` outline, 2 px offset, on the chip only. Forced colors as in PRICE-055.

**Touch target:** 44 px high from the art's bottom edge up, and from the art's left edge to 4 px past the chip, at least 44 px wide. It never reaches outside the art, so it can't catch taps meant for the next tile. On a 96 px tile (134 px high) the top 90 px always opens the card, and with a short price so does the area to its right. Not larger: a wrong tap here leaves the app.

**Width on small tiles:** 96 px tiles occur at 336 px wide; at 320 they are 90.7 px, which leaves 82.7 px. "No Price Info" at 12 px needs 88 px and doesn't fit there; at 11 px without the icon it needs about 80 px and does. "$1,234.50" with its icon needs about 73 px. The text is never cut.

**Stack:** chip at 4 px from the left and bottom; set `--count-badge-lift: 24px` on the frame whenever the chip shows. The `×N` badge then sits 28 px up and the ribbon above it, both on the right, without touching the chip. Tiles with no badge get the same lift, so ribbons line up.

| State | Chip |
|---|---|
| Price | link; name as PRICE-053, with the mark (", foil"). The tile's own name stays without the price |
| No price, product known (PRICE-041) | link "No Price Info", normal text color |
| No product (PRICE-040, PRICE-042) | plain, muted, not focusable, `aria-hidden`; a tap goes through to the tile, whose name ends ", no price info" |
| Select mode | plain, no icon, same place, `aria-hidden`; a tap anywhere toggles the tile, whose name ends with the price |

**Keyboard:** the grid stays one stop for tiles. Tab from the active tile goes to its chip, then out of the grid; the other chips have `tabindex="-1"`. Arrow keys on a chip move to the next tile. `onGridKey` finds its tile through `[data-entry]`, which the chip is outside of, so it needs a small change.

## 5. Wording
Keep every label the spec gives. One addition: with one end open the panel and sheet read **"Up to $5.00"** or **"$1.00 or more"**, the filter chip's own words, not "$0.00 to $5.00".

## 6. Checklist
1. 1440: the Price button matches its neighbors in height, border and active chip; the panel is 320 px and stays inside a 700 px window.
2. 320 and 390: with the handles one stop apart, at each end and in the middle, both can be dragged; each target measures at least 44 x 44 px and the two don't overlap.
3. Phone: dragging a handle down with the sheet scrolled to the top neither moves nor closes it; a vertical swipe from the bare track scrolls and changes no value.
4. Keys: arrows, Home, End, Tab order and Escape as AC 102; spoken values are right.
5. Both themes, reduced motion and forced colors: track, range, handles and focus are all visible.
6. 320, 390 and 1440 with a price sort: chip, badge and ribbon boxes never meet; "No Price Info" and "$1,234.50" aren't cut.
7. The chip opens TCGplayer in a new tab and not the card dialog; the tile opens the dialog and not TCGplayer. No link is inside a button.
8. Moving the pointer from tile to chip causes no flicker or jump.
9. Select mode: tapping the chip's spot toggles the tile. No-product tiles: it opens the card.
10. The initial bundle stays under 600 kB with no new warning.

**Needs eyes after the build:** chip legibility over busy art at 11 px, text widths on a real iPhone and Android phone, the slider under a real thumb at 320, and mis-taps between chip and card.

## 7. Spec points for spec-writer
**The spec has since adopted all six points below, so build them, the toggle's muted line included.**
Re-read on 2026-12-24 after the amendment: PRICE-131, PRICE-052, COLL-141 (e) and AC 37 and AC 98 now say the tile chip is a link, and this brief agrees with them. None of these points blocks the build.
1. **COLL-142 (a), one open end:** the spec gives the range text only for two ends and for the full range. Add "Up to $5.00" and "$1.00 or more" (section 5).
2. **COLL-142 (a), the text's place:** "beside the slider" is drawn here on the line above it, at the right.
3. **COLL-142 (a), pressing the bare track:** not specified. Proposed: a tap moves the nearest handle; a swipe from there scrolls the sheet.
4. **COLL-142 (b), the toggle at "Any price":** it reads as off while no-price cards are showing. Proposed: a muted line under it while no range is set, "Cards with no price info show until you set a range." Build without it until the spec has it.
5. **PRICE-131 (a), "the same link chip as in the card dialog":** on tiles it is the same component and link, but smaller, filled and without the `sell` icon; the narrow "No Price Info" link has no icon at all. Say "the same link", with the look left to this brief.
6. **COLL-125 (b), narrowest tile:** the arithmetic uses 96 px at 375 px. With the 8 px gap the tile is 109 px at 375, 96 px at 336 and 90.7 px at 320. The stacking rule still holds.
