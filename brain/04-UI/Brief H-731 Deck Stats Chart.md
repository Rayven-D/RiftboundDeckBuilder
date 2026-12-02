---
title: Brief H-731 - Deck stats chart: domain palette, patterns, bars + legend + stacked bar, tooltip, placement, table (build H-730)
status: ready (final brief, 2026-11-29). Behaviour is RJ's and SPEC-005 section O; the visual design and every measured value are the ui-engineer's recommendation (default, proposed) until RJ says otherwise.
board: H-731 (brief); builds H-730
source: "[[Your Decks Ownership View]] SPEC-005 OWN-129…139 (current; RJ's words are recorded in [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] 'RJ answers, part 5: deck stats'); [[Deck Import]] SPEC-006 DECK-145 (the editor); [[Design Direction]] (tokens); [[Decks Components]]; dataviz skill (method and validator)"
date: 2026-11-29
tags: [ui, brief, rj-requested, dataviz, final]
---

# Brief H-731: deck stats chart

> **H-725 (RJ 2026-11-30, chat):** the place formerly "Not in a folder" is now the system folder **Card Inbox** (SPEC-015 COPY-009); the strings below are updated. On Deck detail, Deck stats is a **compact header card with an Expand button that opens the fuller stats in a dialog** (SPEC-005 0.27, OWN-129; RJ 2026-12-01, H-760; this **replaces** the "always open, with no disclosure" wording of H-725); the editor is unchanged. Where the sections below describe Deck detail (§3.1 last bullet, §5.1), read them with that change; the specs win over this note.

> **Summary.** One **Deck stats** section, one shared component, shown on Deck detail (a compact header card with an Expand dialog, SPEC-005 0.27 OWN-129) and in the deck editor (disclosure in the deck panel). It holds three parts: **Average might** (a stat), **Energy distribution** (bars 1 to 8+, each split by domain, one control per column) and **Domain distribution** (a stacked bar plus a list). Six domain colours, each with its own **fill pattern**, measured at 3:1 or better against the surface in light and dark. Colour is never the only signal: patterns, a 2 px gap between segments, text names, and a **Show as table** disclosure.

## 0. Method and ground rules
- **RJ's words** are quoted only from [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] part 5: "how many cards at each energy level (1-8+), the average might (all main deck cards even non units), and the domain distribution"; bars "coloured by the deck's two domains at their ratio"; "hover (tap on phones) shows a tooltip with the exact domain ratios"; dual-domain cards "count as their own category"; "Yes to all those" to the proposals (no Riot symbols, never colour alone, legend, keyboard-reachable tooltip, text equivalent, fixture values until H-020). Everything else here is *default, proposed*.
- **Spec wins** over this brief. One refinement is flagged (the 2 px visual gap, §3.5). Two more departures from OWN-131 (c) "height is its number of copies" and OWN-135 are *default, proposed*: a **4 px minimum bar height** (§3.4) and a **3 px minimum segment** (§3.5). The exact figures stay in the tooltip, list and table.
- Used the **dataviz** skill: form (stacked bars + a stacked bar + a stat, no dual axis, no donut), fixed categorical colour per entity (a domain keeps its colour in every deck), validator run for light and dark, 2 px surface gaps, thin rounded data ends, text in text tokens never in series colours, legend always present, table view, patterns for CVD and forced colours.
- Data is `unverified` until H-020 (OWN-139). Everything below is built and tested on fixture values; on real data the OWN-137 messages show.
- **The six domains** are Fury, Calm, Mind, Body, Chaos, Order. The research and CARD-025 list five as seen in the data (Calm, Chaos, Order, Fury, Mind); **Body is the sixth in the game but not yet seen in the data: `unverified`**. If the data names a seventh or differently spelled domain it takes the "unmapped domain" style (§2.4).

## 1. Domain palette (measured)
**Method.** Contrast ratio per WCAG 2.1: convert each sRGB channel `c` (0 to 255) to linear light, `v = c/255`, then `v ≤ 0.03928 ? v/12.92 : ((v+0.055)/1.055)^2.4`; relative luminance `L = 0.2126 R + 0.7152 G + 0.0722 B`; ratio `(Lmax + 0.05) / (Lmin + 0.05)`. Computed with a small Node script (the same formula as the dataviz validator's `contrast`), values rounded to two decimals. Colour-vision (CVD) separation and normal-vision separation were run with the dataviz skill's `scripts/validate_palette.js` using the app's real surfaces (`--surface #ffffff` light, `#242a31` dark) in the slot order **Fury, Mind, Body, Calm, Chaos, Order**.

Surfaces: light `--color-surface #ffffff`; dark `--color-surface #242a31`; the tooltip is `--color-surface-dialog` = `#ffffff` light, `#2d343c` (`--color-surface-raised`) dark.

| Category | Light hex | vs #ffffff | Dark hex | vs #242a31 | vs tooltip #2d343c |
|---|---|---|---|---|---|
| Fury | `#b3261e` | 6.54 | `#e0554a` | 3.84 | 3.34 |
| Mind | `#2b6cb0` | 5.42 | `#4a8fe0` | 4.34 | 3.77 |
| Body | `#c26a00` | 3.92 | `#d3711c` | 4.24 | 3.69 |
| Calm | `#23995a` | 3.64 | `#2fa866` | 4.77 | 4.14 |
| Chaos | `#7a3fb0` | 6.63 | `#a47be6` | 4.52 | 3.93 |
| Order | `#8f7000` | 4.68 | `#ab8c18` | 4.48 | 3.89 |
| No domain (neutral) | `#6b7580` | 4.69 | `#9aa3ad` | 5.66 | 4.93 |
| Unknown domain (neutral, lighter) | `#8a939d` | 3.12 | `#7b8692` | 3.91 | 3.40 |
| Unmapped domain (neutral, §2.4) | `#6b7580` | 4.69 | `#9aa3ad` | 5.66 | 4.93 |

**Every colour is at or above 3:1 against its surface in both modes (WCAG 1.4.11).** The lowest are Calm light 3.64 and Unknown light 3.12; Fury dark on the tooltip 3.34. These need the chart to sit on `--color-surface` (not on `--color-bg`: Calm light drops to about 3.3 there, so keep the section on the surface).

**Validator results** (slot order Fury, Mind, Body, Calm, Chaos, Order):
| Mode | Lightness band | Chroma | CVD, adjacent | Normal vision, adjacent | Contrast |
|---|---|---|---|---|---|
| Light | PASS (L 0.43 to 0.77) | PASS | PASS, worst Calm↔Body ΔE 8.1 | PASS, worst 21.1 | PASS, all 6 ≥ 3:1 |
| Dark | PASS (L 0.48 to 0.67) | PASS | WARN, worst Calm↔Body ΔE 7.8 (the 6 to 8 floor: legal only with secondary encoding, which §2 provides) | PASS, worst 22.6 | PASS |

**Between neighbouring segments: 3:1 is not reachable, and the brief does not pretend it is.** Hue-only contrast between any two of the six colours is **1.01 to 1.82 (light) and 1.01 to 1.24 (dark)** (lowest Chaos↔Fury light 1.01, highest Calm↔Chaos 1.82; dark lowest Chaos↔Order 1.01, highest Calm↔Fury 1.24; computed over all 15 pairs per mode). So neighbours are told apart by **three non-colour things**, all required: (1) each segment's own fill pattern (§2); (2) the 2 px surface gap, itself 3:1 or better against each segment (the table above); (3) the names in the legend, list, tooltip and table. WCAG 1.4.11 is met because each segment's boundary against the surface and its pattern are the distinguishing parts, not its hue.

**Known limit (open risk, flagged for RJ).** The validator's all-pairs check fails for this six-hue set: worst light Order↔Body ΔE 1.8 (protan), 9.1 normal; worst dark Order↔Body ΔE 0.4 (deutan), Body↔Fury 8.2 normal. Any two of six can sit next to each other in a bar (the Legend picks two; "outside" domains add more), and the domains cannot be cut. The mitigation is the pattern set below (Order is horizontal stripes, Body is backward diagonal stripes, Fury is solid: unmistakable at 20 px wide). Please look at one real deck of each pair once H-020 lands and tell me if any pair reads badly; the fallback is a ΔE-only retune of Order (dark) toward a greener olive.

**Tokens (for builder).** Add to `styles.scss` as custom properties, light on `:root`, dark in the dark block, never hard-coded in the component:
```
--chart-fury, --chart-mind, --chart-body, --chart-calm, --chart-chaos, --chart-order,
--chart-none, --chart-unknown, --chart-unmapped
--chart-ink   (the pattern ink and gap colour = the surface the chart sits on; resolves to --color-surface, and to --color-surface-dialog inside the tooltip)
```
Record the measured table in [[Design Direction]] (OWN-136 (b) asks the builder to).

## 2. Fill patterns and swatches
The pattern ink is the **surface colour** (`--chart-ink`) drawn over the domain colour, so the pattern's own contrast against its fill equals the domain's contrast against the surface in §1 (3:1 or better). Patterns are SVG `<pattern>` elements in `userSpaceOnUse` units so they don't stretch with the segment.

| Category | Pattern | Detail (SVG user units) |
|---|---|---|
| Fury | **Solid** | no ink |
| Mind | **Diagonal stripes "/"** | 45°, ink 2 wide, period 6 |
| Body | **Diagonal stripes "\\"** | 135°, ink 2 wide, period 6 |
| Calm | **Dots** | ink dots 2 across, grid 6 |
| Chaos | **Crosshatch** | two 45° sets, ink 1.5 wide, period 8 |
| Order | **Horizontal stripes** | ink 2 tall, period 6 |
| Dual category ("A + B") and any multi-domain outside set | **Two-colour diagonal bands** | 45° bands of colour A and colour B, 4 wide each (period 8); no ink. Swatch (12 x 12): a hard diagonal split, A upper-left, B lower-right (OWN-136 (b)) |
| No domain | **Vertical stripes**, neutral | ink 2 wide, period 6 |
| Unknown domain | **Checker**, lighter neutral | 3 x 3 squares |
| Unmapped domain (a domain name with no assigned colour; "a neutral with a pattern", OWN-136 (b)) | **Large dots**, neutral | ink dots 3 across, grid 10 |

- **Swatch:** 12 x 12 px in the tooltip and the legend, 14 x 14 in the list and the table headers, `--radius-sm` 2px corners. A swatch always shows the category's own fill and pattern, so the legend, tooltip, list and table agree.
- **Forced colors:** under `forced-colors: active` the segment fill becomes `Canvas` and the pattern ink `CanvasText`, with a 1 px `CanvasText` outline on each segment, so the pattern alone separates categories (do not use `forced-color-adjust: none`).
- No Riot logos, domain symbols or card art in the chart (OWN-136 (a)). Domains are names in text.

## 3. Layout and components
### 3.1 Section chrome (the disclosure)
```
 ┌ Deck stats ─────────────────── 52 cards · Average might 2.2 ───────── ⌄ ┐   closed
 └──────────────────────────────────────────────────────────────────────────┘
```
- A full-width **button** (the disclosure header), 48 px tall, `--color-surface`, 1 px `--color-border`, `--radius-lg`. Left: `h2` "Deck stats" (`--font-size-md`, 600, Archivo like other section headings). Centre-right: the **summary**, `--font-size-sm`, `--color-text-muted`, shown **only while closed** ("52 cards · Average might 2.2"; "No Main Deck cards yet." when empty; hidden below 30rem width to avoid wrapping, the heading and chevron stay). Right: `expand_more` (20 px), rotating 180° over `--dur-fast` / `--ease-out` when open, no rotation under reduced motion.
- `aria-expanded`, `aria-controls` the content region; the region is `role="region"` labelled by the heading. The body appears and disappears **at once** (no height animation; OWN-133 (h) and the editor's live updates make motion here pure cost).
- **Deck detail does not use this disclosure** (SPEC-005 0.27 OWN-129; RJ 2026-12-01, H-760): it shows a compact header card with an Expand button that opens the stats in a dialog, not the header button, chevron or closed summary above (§5.1). The bullets above and this section's closed state apply to the **editor** only, which starts closed (§5.2); its open state is not stored, and a toggle lasts until the page unmounts.
- Open: the body sits inside the same bordered surface, padding `--space-4`, `--space-4` between its parts.

### 3.2 Body layout per breakpoint (Deck detail and editor panel share it)
```
>= 48rem container   (Deck detail at 1024 and 1440; tablet)
┌ Average might ──────────┐ ┌ Domain distribution ─────────────────────────┐
│ 2.2   (xl, 600)         │ │ ▇▇▇▇▇▇▇▇▇▇▓▓▓▓▓▒▒▒░░  stacked bar 24 px        │
│ Over 13 cards. Cards … │ │ ▣ Fury        20 cards  38%                    │
└─────────────────────────┘ │ ▣ Mind        …                                │
┌ Energy distribution ──────┴──────────────────────────────────────────────┐  
│  2   5   9   12  10  7   4   3     counts above bars                      │
│  ▇   ▇   ▇   ▇   ▇   ▇   ▇   ▇     bars                                  │
│  1   2   3   4   5   6   7   8+    level labels                           │
│  ▣ Fury  ▣ Mind  ▣ Fury + Mind  ▣ No domain         legend                │
└──────────────────────────────────────────────────────────────────────────┘
[ ▦ Show as table ]
< 48rem container (phones, editor panel at 24rem): one column, order:
  Average might · Energy distribution (+ its legend) · Domain distribution (bar + list) · Show as table
```
- At ≥ 48rem the first row has Average might (fixed 12rem) and Domain distribution (`1fr`); the energy chart spans the full width below. In the editor panel (24rem wide) always the single-column order.
- Parts are separated by a 1 px `--color-border` rule and `--space-4` padding (the same rhythm as the Wishlist and card dialogs).
- Deck domains line, under the section heading in the body, `--font-size-sm`, muted: "Deck domains: Fury and Mind"; no known Legend: "Deck domains unknown: this deck has no known Legend." (OWN-132 (e)).

### 3.3 Average might (OWN-134)
Label "Average might" (`--font-size-xs`, 600, muted, `letter-spacing: 0.02em`); the value `--font-size-xl` (1.75 rem), 600, `--color-text`, `tabular-nums`, one decimal ("2.2", "3.0"); beneath, `--font-size-xs` muted: "Over 13 cards. Cards with no might count as 0." No chart. Accessible text: "Average might 2.2, over 13 cards". No might in the data: "Not in the card data yet." replaces the value (`--font-size-sm`, muted).

### 3.4 Energy distribution bars (OWN-131, OWN-133)
- **Anatomy** (top to bottom): count label (`--font-size-xs`, 600, `--color-text`, tabular, centred over the bar, 18 px row; "0" for an empty level), the plot (height **128 px below 48rem, 160 px from 48rem**), a 1 px `--color-border` baseline, the level label (`--font-size-xs`, `--color-text-muted`, "1" … "7", "8+", "0"), and below it (once) the axis name "Energy" (`--font-size-xs`, muted, centred). No y-axis and no gridlines: every bar has its count in text (selective labels would not do here because the tooltip and table need exact numbers, and the bars are few).
- **Columns:** the plot is `repeat(n, 1fr)` where n is 8, or 9 when the 0 bar is present, no gap between column hit areas. Each column's visual bar is centred, `width: min(100% - 8px, 32px)`. At 390 with the section padded to a 326 px interior: columns are **36 px (9 bars) or 40 px (8 bars)**, visual bars 28 and 32 px. At 360 (interior 296): 33 or 37 px columns. At 320 (interior 256): 28 or 32 px columns, bars 20 or 24 px. All columns ≥ 24 px (WCAG 2.5.8). When the column is ≥ 44 px (editor panel at 24rem wide with 8 bars, and anywhere above about 400 px interior) the hit area is 44 px or the full column, whichever is larger; the hit area **always spans the full column height** (the plot plus the count and level labels) (OWN-133 (g)).
- **Height:** all bars share one scale; the tallest fills the plot (100% of 128 or 160 px). Zero is **a zero-height bar with the label "0"** and a 2 px `--color-border-strong` tick on the baseline so the column is visible (the tick is not a data mark). A bar with 1 copy is at least 4 px tall, so a small count doesn't vanish (heights are exact to the nearest pixel, min 4 px for ≥ 1; **not** exact when the min applies, and the table and tooltip carry the exact number).
- **Marks:** segments stack **bottom up in OWN-132 order**, separated by §3.5's gap; only the top of the whole bar has the 4 px radius (clip the stack with a rounded rect); the bottom sits square on the baseline.
- **Selected or focused column:** the column background becomes `--color-surface-raised` (rounded `--radius-sm`), a 2 px `--color-accent` bar appears under its level label, and the keyboard focus ring is the standard 2 px `--color-focus` outline with 2 px offset around the column's hit area. The bars themselves are never recoloured. Shape and text carry the state; the accent bar is 5.47:1 on white, 5.82:1 on the dark surface (measured).
- **Legend (directly under the chart):** a wrapping row of swatch plus name for the categories present, in OWN-132 order, `--font-size-xs`, text in `--color-text-muted` (names are text tokens, never the series colour), swatches 12 px, gap `--space-3`, row gap `--space-2`. The legend shows plain names only; the "Outside this deck's domains" note lives in the list and the tooltip (a shorter legend wins on a phone). The legend is not interactive.
- **Counted-set notes** (OWN-137 (c)-(d)) sit directly under the legend in `--font-size-xs` muted, never colour alone.

### 3.5 Segments and gaps
- Segment height inside a bar = `copies / bar total * bar height`, drawn with a **1 px `--chart-ink` stroke on each segment**, so neighbours show a **2 px visible gap** (the spec says "a 1 px divider in the surface colour", OWN-136 (b): the stroke on both neighbours is that 1 px divider drawn on each side; the dataviz skill asks for a 2 px gap; this reads as one design and is **the one refinement over the spec, builder may keep a strict 1 px if a reviewer prefers**).
- A segment shorter than 3 px still draws at 3 px (taken from the largest segment); the exact figure is always in the tooltip, list and table.

### 3.6 Domain distribution (OWN-135)
- **Stacked bar:** horizontal, full width of its column, height **24 px (20 px below 30rem)**, `--radius-sm` on the outer ends only, segments left to right in OWN-132 order, same patterns and gaps. Segment width is `copies / N`; minimum visual 3 px (as §3.5). It counts **copies** over the whole counted set (also cards without an energy value).
- **List** under it (the stacked bar's key). Header row: "52 cards" (`--font-size-sm`, 600) left. Rows (min height 36 px, 40 px on touch devices; not interactive): swatch 14 px, category name (`--font-size-sm`, `--color-text`), then "20 cards" and "38%" right-aligned (`--font-size-sm`, tabular nums, muted for the percent). "Outside this deck's domains" appears on a second line (`--font-size-xs`, muted) under the name for outside categories. `1 card` singular. Percent is a whole number, nearest; the column may not add to 100 (a muted note is **not** added; the spec accepts it).
- **Tooltip on the stacked bar** (SHOULD in the spec; adopted): the same tooltip look, one line: "Fury: 20 of 52 (38%)". Segments are **a second roving tab stop** (Left/Right between segments, Home/End; focus opens the tooltip, Escape hides it). Each segment's hit area is 44 px tall (extends 10 px above and below the visual 24 px bar) and at least 24 px wide; narrower segments are reachable by keyboard and by the list rows. The list and its text are the full text equivalent.
- All categories "Unknown domain" (OWN-137 (e)): the list shows only "Unknown domain" with the line "Domains aren't in the card data yet."

### 3.7 Table disclosure, "Show as table" (OWN-136 (d))
- A text button (`table_chart` icon, `--font-size-sm`, 600, `--color-accent-text`), 44 px tall, left-aligned under the last part, reads **"Show as table"** (`aria-expanded="false"`, `aria-controls` the table) and **"Hide table"** when open. It is the same on every width.
- The table (`<table>` with a visible `<caption>` "Energy distribution by domain", `--font-size-xs` muted, and `scope` on headers): **columns** Energy, Total, then one column per category present in OWN-132 order, whose header cell is the swatch (14 px) plus the category name; **rows** one per energy bar shown ("1" … "8+", and "0" when present) and a last row **"All"**. Numbers are copy counts in `tabular-nums`, right-aligned. Zero cells show "0" (not blank). Cell padding `--space-2` x `--space-3`, 1 px `--color-border` row rules, header `--font-size-xs` 600 muted, body `--font-size-sm`.
- On phones the table sits in a horizontally scrollable wrapper (`overflow-x: auto`, `overscroll-behavior-x: contain`, `tabindex="0"`, `role="region"` with accessible name "Energy distribution table") with the **first column (Energy) sticky** and a 1 px right border, so many categories remain readable. No row hover states. It appears and disappears at once.
- When the table is open, the table is **below** the chart (not instead of it).

## 4. Tooltip: look and behaviour (OWN-133)
**Content** (exactly the spec's):
```
Energy 3: 12 cards                         ← heading: --font-size-sm, 600
▣ Fury: 7 of 12 (58%)                      ← one line per segment, --font-size-xs
▣ Mind: 3 of 12 (25%)
▣ Fury + Mind: 2 of 12 (17%)
(only segments present are listed)
```
and for outside categories "· Outside this deck's domains" appended. An empty bar: "Energy 5: 0 cards" and no lines. The stacked-bar tooltip is one line.
- **Look:** `--color-surface-dialog` background, 1 px `--color-border-dialog`, `--radius-md`, the existing lift shadow token, padding `--space-2` `--space-3`, `max-width: min(18rem, calc(100vw - 16px))`, text `--color-text` (10.26:1 on the dark tooltip surface, 16.60:1 light), muted lines `--color-text-muted` (4.93:1 dark tooltip, 6.40:1 light). Swatches 12 px with the category pattern (`--chart-ink` = the tooltip surface). Percentages and counts tabular. No colour-coded text.
- **Position:** centred horizontally on the column, **above the count label** with an 8 px gap and a 6 px arrow pointing at the bar; clamped so it stays 8 px inside the viewport horizontally (the arrow keeps pointing at the column). It never covers the bar it describes: if there isn't room above (for instance the section at the top of a short viewport), it flips **below the level labels**. For the stacked bar it opens above the bar and flips below the list header.
- **Hover** (fine pointer): opens immediately on the column, stays while the pointer is on the column or the tooltip (WCAG 1.4.13), closes when it leaves or on Escape.
- **Tap** (touch): opens on tap; tapping the same bar, tapping outside the chart, or Escape closes it; tapping another bar moves it. One tooltip at a time. The columns use `touch-action: manipulation` so a vertical scroll still scrolls the page (no tap-and-hold needed); a scroll gesture does not open a tooltip. The tooltip does not auto-dismiss.
- **Keyboard:** the columns are **one tab stop** (roving tabindex): Left and Right move, Home and End jump, **focus opens that bar's tooltip**, Escape hides it until focus moves. The stacked bar is a second tab stop with the same keys.
- **Semantics:** each column is a `<button type="button">` named "Energy 3: 12 cards" with `aria-describedby` pointing at a visually hidden element holding the tooltip lines (the description is always in the DOM). The tooltip is **not** a live region and not `title` (OWN-136 (e), OWN-133 (f)). The chart group has `role="group"` and `aria-label="Energy distribution"`.
- **No motion:** it appears and moves at once; nothing animates under reduced motion (the spec already says "no motion").
- In the **editor**, if the draft changes while a tooltip is open, the numbers update in place (no announcement) and the tooltip stays on the same level.

## 5. Placement
### 5.1 Deck detail (OWN-129)
**Superseded (SPEC-005 0.27 OWN-129; RJ 2026-12-01, H-760):** Deck detail shows Deck stats as a compact header card with an Expand button that opens the stats in a dialog; read OWN-129 for its contents, placement and focus behaviour. The text below is the earlier "always open" placement (RJ 2026-11-30, H-725), kept for the parts that still hold. Between the toolbar and the Legend section, at the same width as the page content (1152 at 1440), `--space-4` above and below. ~~Always open at every width, with no disclosure~~: the §3.1 disclosure applies to the editor only. It never shows on the Decks list tile, the Card tab or the Missing tab (OWN-129). It shows while ownership is unavailable (it only needs the deck and the card data), and takes **no ownership fill**: colours are domain colours only.
The desktop panel (right) and the section nav are unchanged. The section does not take part in the card-tile ownership legend (that legend is about fills).

### 5.2 Deck editor (DECK-145; placement was left to this brief)
- **>= 64rem** (the two-column editor, deck panel 24rem): a **"Deck stats" disclosure at the top of the deck panel**, directly under the legality block (verdict, formats) and above the zone list, **closed by default**, with the summary line "52 cards · Average might 2.2" updating live (the user sees the headline while adding cards, and opens it for the chart). Open, it uses the single-column order of §3.2 at the panel width (24rem minus padding: 352 px interior: 8 or 9 columns of 39 to 44 px). The panel's own scroll handles the extra height. *Default, proposed.*
- **Tablet 40 to 64rem:** the **Deck tab** (the one with the zone list) gets the same disclosure at its top, closed. The Find cards tab has none.
- **Phone:** the same disclosure at the top of the deck list screen, under the format row and legality line, closed. It is **not** in the Add cards sheet (that sheet is for finding cards).
- **Live:** recompute no more than about 150 ms after the last draft change (DECK-145). Bars and numbers swap without animation, no flicker (heights are not transitioned), the open tooltip updates in place. **No ownership colouring** in the editor (full-colour editor, DECK-125), no live-region announcement for stats (DECK-117's polite status stays only for the legality verdict). Unsaved changes show at once; Discard removes them.
- It never blocks or changes Save, legality or the unsaved-changes warning.

## 6. States (OWN-137; all strings from the spec)
| State | What shows |
|---|---|
| No counted card | body: "No Main Deck cards yet." No chart, average or list; the disclosure still opens |
| Card data not loaded | "Stats need the card data, which isn't loaded." |
| Cards missing from the card data | muted line under the Average might: "3 cards aren't in the card data and aren't counted." / "1 card isn't in the card data and isn't counted." |
| Cards with no energy value | muted line under the legend: "2 cards have no energy value and aren't in the bars." / "1 card has no energy value and isn't in the bars."; **every** counted card has none: the bars are replaced by "Energy isn't in the card data yet." (the stacked bar and list still show) |
| All domains `null` | the list shows only "Unknown domain" and "Domains aren't in the card data yet." |
| No known Legend | "Deck domains unknown: this deck has no known Legend." and each known set its own segment in alphabetical order; no "outside" notes |
| No might in the data | Average might: "Not in the card data yet." |
| Loading | none: stats are computed synchronously from the store |

Notes are muted text under the part they belong to, never colour alone.

## 7. Accessibility summary
- Contrast: every domain colour ≥ 3:1 on its surface (§1); text 4.5:1 or better on every surface it uses (measured: `--color-text` 16.60 light, 11.79 dark surface, 10.26 dark tooltip; muted 6.40 light, 5.66 dark surface, 4.93 dark tooltip). Text never sits on a coloured segment.
- Never colour alone: pattern + name in the legend, list, tooltip, table; the selected bar uses a background change, an accent underline and the tooltip.
- Targets: columns ≥ 24 px wide (28 to 44 at the tested phone widths), full height; stacked-bar segments 44 px tall hit area; the disclosure header 48 px; Show as table 44 px.
- Keyboard: two tab stops (energy bars, stacked bar) plus the disclosure and table button; Escape closes tooltips; focus ring standard.
- Screen readers: names "Energy n: t cards", descriptions are the tooltip lines, the table is the full equivalent; the tooltip is not a live region.
- Reduced motion: nothing animates (the chevron rotation stops).
- Forced colors: §2.
- Zoom and reflow: single column below 48rem; the table scrolls horizontally inside its own region (WCAG 1.4.10 allows data tables).

## 8. Copy (all *default, proposed* unless in OWN-137)
"Deck stats"; "Average might"; "Over 13 cards. Cards with no might count as 0."; "Energy distribution"; "Domain distribution"; "Energy 3: 12 cards"; "Show as table" / "Hide table"; "Energy distribution by domain" (table caption); "Deck domains: Fury and Mind"; "Outside this deck's domains"; "No domain"; "Unknown domain"; the OWN-137 strings in §6; summary "52 cards · Average might 2.2". American spelling.

## 9. Acceptance (reviewer and validator)
Test on **1440, 1024, 768, 390 and 320**, dark and light, forced colors once, reduced motion once, with the fixture values (OWN-139).
1. The six colours match §1 and exist as tokens; the contrast table in [[Design Direction]] is filled. Reviewer recomputes any three of them (method in §1) and gets the same ratios to 0.05.
2. Each category shows its §2 pattern in the bar, legend swatch, list swatch, tooltip and table header; in a greyscale screenshot and in forced colors neighbouring segments are still told apart.
3. Deck detail (SPEC-005 0.27, OWN-129): at 1440, 1024, 768 and 390 the deck shows a compact stats header card with an Expand button, and the fuller stats open in a dialog from that button; the stats are not an always-open section. Placement and contents follow OWN-129.
4. Energy bars: always 1 to 8+ (and 0 only when present); each bar has its count above, level below; an empty level shows "0" and a baseline tick; heights share one scale; segments follow OWN-132 order and the 2 px gap shows.
5. At 390 and 320 the bars and the stacked bar fit with no horizontal scroll; at 320 each column is ≥ 24 px wide; the legend wraps; the table scrolls inside its own region with the first column sticky.
6. Hover shows the tooltip at once; moving into it keeps it open; Escape closes. Tap opens, tapping again or outside closes, tapping another bar moves it. Vertical scrolling over a bar still scrolls the page.
7. Keyboard: one tab stop for the bars; Left/Right/Home/End move; focus opens the tooltip; Escape hides it; the stacked bar is a second stop.
8. Tooltip text exactly as §4 (ratios as "c of t (p%)", outside note, "Energy 5: 0 cards" for empty), inside the viewport, never covering its bar, not a live region.
9. Show as table: `aria-expanded` toggles with "Show as table" / "Hide table"; columns and rows as §3.7; the "All" row equals the totals of the list; the table does not hide the chart.
10. Editor: disclosure at the top of the deck panel (≥ 64rem), at the top of the Deck tab (tablet), under the legality line (phone); closed by default; the summary and the chart update within about 150 ms of a draft change with no animation, no announcement and no ownership colour; Discard removes the changes.
11. All OWN-137 states render with their exact strings, and Average might shows "Not in the card data yet." when no might exists.
12. No Riot logos or domain symbols; no motion under reduced motion; console clean; lint, build and web tests green; the same cards give the same chart on Deck detail and in the editor (one component).

## 10. Notes for builder
- One component `app-deck-stats` fed by `computeDeckStats()` (OWN-138); inline SVG for bars and the stacked bar (patterns need `<pattern>`), HTML for the legend, list, table and tooltip.
- Put the six patterns once in a shared `<svg>` defs block; reference them by id so swatches everywhere match.
- Use `ResizeObserver` or container queries for the 48rem switch (the editor panel is narrow at wide viewports).
- Do not store the disclosure state; do not announce the chart.
