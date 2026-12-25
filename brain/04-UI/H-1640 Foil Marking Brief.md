---
title: Brief H-1640 - In-app foil marking (scan Foil tab, FOIL rows, Foil copies stepper)
tags: [ui, brief, rj-requested, mobile, camera, collection, foil]
status: ready for builder; RJ's words below are decided, everything else is *default, proposed*
board: H-1640, H-1641
specs: SPEC-020 0.7.0 SCAN-160 to SCAN-166 (with SCAN-108, SCAN-116, SCAN-118, SCAN-123, SCAN-124, SCAN-129); SPEC-007 0.47 COLL-139, COLL-140 (with COLL-103, COLL-135 (l), COLL-137); SPEC-003 0.39 IMP-083 (m), IMP-084 (c), (d)
date: 2026-12-23; addition 2026-12-25 (Promo control, stand-in label; H-1762, H-1777), at the end
---
# Brief H-1640: In-app foil marking

> Design only; `builder` writes the code. **The spec wins on behaviour; this brief decides how it looks and reads.** Looked at: RJ's sketch (`brain/04-UI/screenshots/H-1640/rj-scan-foil-checkbox-mockup.jpg`), the three options (`.claude/mockups/foil.html`, `foil-options.jpg`), the combined design RJ approved (`.claude/mockups/foil-rj.html`, `foil-rj.jpg`), and the current code (`shared/scan/scan-screen.scss`, `scan-list.scss`, `shared/deck/card-art.ts`, `shared/collection/card-dialog.ts`, `move-dialog.ts`, `shared/import/import-dialog.ts`). No dev server was running and none was started, so there are no screenshots of the built app; contrast figures are computed from the tokens.
> Related: [[Brief H-1229 Camera Scan]] §13 (the strip), [[Brief H-1511 Price Chips]] §4, §5 (scan price chips, the FOIL chip), [[Design Direction]], [[Camera Card Scan]], [[My Collection]], [[Collection Import]].

## RJ decided (verbatim, chat, 2026-12-23)
- **Q63:** "Yes, add a foil option to the card dialog. A user can mark any number of their copies of a card as foiled. On cards that are by default foiled with no non foil variant, do not show that button. Only show it if that specific card print has a non foil version. Also allow it on scans. Have a button that floats above the scanned card div with Foil and a checkbox on it. A user scanning a card can check that box if the card scanned is foiled. It will show for 5 seconds  at most. Something like this" (the "5 seconds" is replaced by Q66)
- **Q64:** "Foiled cards will show as different cards in the list, with that FOIL chip that we have. I believe it's that's alway already"
- **Q65:** "I like the tab looking one, but the shimmer of B. Have the outside edges of the tab have a boarder and have that shimmer on that. The inside edge that touch the div doesn't do anything. However, color match the tab with the scanned card div. The Foil text will stay black or white for clarity to read."
- **Q66:** "I like the design. Let's remove the 5 second timer on the foil button. Only show the button on scanned cards that also have a possible normal non foil variant. There are some cards who only have a foil variant right"
- **Q67:** "Alright. Follow the design we agreed upon."

> Numbering: these five were Q59 to Q63 before the merge with dev; they are Q63 to Q67 here (dev's Q60 to Q62 in [[Camera Card Scan]] are other decisions). The spec's AC numbers for this work are 172 to 176 (were 168 to 172). This note is not RJ's words.

**What that fixes (RJ):** design C's **tab** joined to the top of the last-scanned strip at its right end; **fill = the strip's colour**; **B's rainbow foil shimmer as a border on the outside edges only** (top and both sides); **no border and no effect on the bottom edge** that touches the strip; the label **"Foil" plain black or white**; **no timer and no countdown of any kind**; shown only for a print that also has a non-foil version; foil cards are **their own rows with the FOIL chip**; in Collection, a foil option in the card dialog for **any number of copies**, hidden on foil-only prints.

**Everything else in this brief is *default, proposed*** (sizes, tokens, motion speed, the stepper's look, strings beyond the spec's, focus details).

## 0. Principles
1. **One shape, two parts.** The tab and the strip read as one dark object: the same fill, no seam, the shimmer only where the tab meets the video.
2. **The shimmer is the only decoration.** The label, the box and the strip stay calm and plain; the border carries "foil" (RJ Q65).
3. **Nothing moves the guide box** (SCAN-116 (d)), nothing covers the reading band (SCAN-020, bottom left of the box), and nothing has a time limit (RJ Q66).
4. **Collection stays a calm tool.** The Foil copies row looks like the dialog's other stepper (Remove how many?), not like a new widget.

---

## 1. The scan Foil tab (SCAN-160, SCAN-165; RJ Q63, Q65 to Q67)

### 1.1 Anatomy (phone, 390 wide; the same at every width)
```
                                     ╭~~~~~~~~~~~~~╮   ~ = 2 px rainbow shimmer border (top, left, right only)
                                     ┊ [ ] Foil    ┊   fill = --scan-strip-bg (the strip's own colour)
 ┌───────────────────────────────────┊             ┊───┐  <- no border on the tab's bottom edge; the strip's
 │(×1)[art]  Wielder of Water         └ ─ ─ ─ ─ ─ ─┘   │     top border is hidden under the tab (1 px overlap)
 │    48x67  OGN-055/298                 Not right?    │
 │           [$0.25]                                   │
 └─────────────────────────────────────────────────────┘
                                                  ^ 14 px: the tab's right edge is the strip's corner radius in
```

### 1.2 Size, padding, radius (*default, proposed*)
| Property | Value | Note |
|---|---|---|
| Visible height | **40 px** including the 2 px top border | The approved mockup is 42 px; 40 keeps the overlap with the guide box small on short phones (§1.6) |
| Hit area | **44 px high**: the tab plus a **4 px extension down into the strip's top edge** (a transparent `::after` with `inset: 0 0 -4px 0`), **at least 44 px wide** | Width is about 84 px, so 44 wide is met by the tab itself. The 4 px reach ends 14 px above "Not right?" (44 px tall, centred in the 80 px strip, so its top is at 18 px): no overlap |
| Padding (inside the borders) | `0 var(--space-3) 0 10px` (left 10, right 12) | Mockup D's 12 / 14 minus the 2 px border |
| Gap box to label | `var(--space-2)` (8 px) | |
| Corner radius | **`var(--radius-lg) var(--radius-lg) 0 0`** (14 px, the strip's own radius, top corners only) | Same radius as the strip, so tab and strip are one family. Bottom corners square |
| Right edge | **`right: var(--radius-lg)`** (14 px in from the strip's right edge) | The tab must stand on the strip's straight top edge, not on its rounded corner, or the join cannot be seamless. This follows the approved mockup (tab inset from the corner). **Spec conflict, see §7 (1)** |
| Width | content (about 84 px: 2 + 10 + 18 box + 8 + ~32 "Foil" + 12 + 2) | `white-space: nowrap`; never wraps |

### 1.3 The seamless join (no seam in either theme)
The camera chrome is **dark in both themes** (SCAN-129 (c)), so the tab and the strip are the same dark colour in the light theme and the dark theme.
- **Structure:** wrap the strip in a positioned box of the strip's width (for example `.strip-wrap { position: relative; width: 100%; max-width: 420px }`) and put the tab in it as an **absolutely positioned sibling before the strip** in the DOM (DOM order = Tab order, §1.8). The strip keeps `overflow: hidden` and `pointer-events: none`; the tab cannot live inside it. The wrapper sits inside `.slot`, so `:host(.expanded) .slot { visibility: hidden }` hides the tab with the strip when the phone list is open (SCAN-160 (a)).
- **Position:** `bottom: calc(100% - 1px)`: the tab overlaps the strip's 1 px top border (`rgb(255 255 255 / 12%)`) by exactly 1 px and paints over it, so the border line stops at the tab's sides.
- **Fill:** `background: var(--scan-strip-bg)` (the same token, 92 % opaque), **never** a gradient layer under the fill. Over the 1 px overlap the line shows through at about 8 % of its strength (computed: under 2 grey levels), which is not visible. If a zoomed screenshot still shows a line, give only that bottom 1 px an opaque `rgb(16 19 22)` (a `box-shadow: 0 1px 0 rgb(16 19 22)` or a 1 px pseudo-element); do not change `--scan-strip-bg`.
- **No inner fillets:** the sides meet the strip's top edge at a square join, as in the approved mockup. (Concave "grow out" corners are a possible later polish, not this build.)
- **Moving together:** when the strip's entrance plays (SCAN-116 (a): `strip--in` / `strip--in-again`, an 8 px rise over `--dur-med`), the tab must rise with it, or a gap opens for 220 ms. Put the entrance on the wrapper, or run the same keyframes on the tab in the same frame. Accept: no frame of the entrance shows a gap or overlap between tab and strip.

### 1.4 The shimmer border (RJ Q65: B's shimmer, outside edges only)
- **Where:** top, left and right edges, **2 px**; **no border on the bottom edge** (RJ).
- **How (example for the builder, not code to paste):** draw the border with a `::before` that holds the gradient and is cut to a ring by a mask, so the gradient never sits under the translucent fill:
  ```
  .foil-tab::before { content:""; position:absolute; inset:0; padding:2px 2px 0; border-radius:inherit;
    background: var(--foil-shimmer) 0 0 / 300% 100%;
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);  /* -webkit-mask-composite: xor */
    animation: foil-shimmer 3s linear infinite; pointer-events:none }
  @keyframes foil-shimmer { to { background-position: 300% 0 } }
  ```
- **Colours (new token, *default, proposed*):** one gradient token built on the existing FOIL gold so the tab and the FOIL chip are visibly related:
  `--foil-shimmer: linear-gradient(100deg, var(--color-variant-foil) 0%, #f39f86 25%, #c39bd3 50%, #7fd8f0 75%, var(--color-variant-foil) 100%)`
  (gold `#fbbf24` = existing `--color-variant-foil`; peach, lilac, sky from mockup B; first and last stop equal so the loop has no jump). Same value in both themes (the chrome is dark in both). Add it next to the `--scan-*` tokens in `styles.scss`.
- **Speed:** one loop every **3 s, linear** (the approved combined mockup's speed). A slow drift, no flashing: well under 3 changes per second (SCAN-165 (e)).
- **Contrast of the border against the tab / strip fill** (WCAG 1.4.11, worst case over a white video, fill composite `#232629`): gold 9.11:1, peach 7.33:1, lilac 6.48:1, sky 9.40:1. Over a black video (`#0f1114`): 11.33, 9.11, 8.06, 11.69. All pass 3:1. Against a bright video *outside* the tab the light stops are low (gold 1.67:1 on white), but the tab's shape is carried by its dark fill (15.2:1 against white), so the component is always visible.
- **Reduced motion:** the border shows the **same colours, still** (RJ's shimmer stays, without movement). The app's global rule ends animations at once and, with no fill mode, the element falls back to its own style, so the still frame is the base `background-position: 0 0` (gold at the left, sky at the right). Set `animation: none` on the `::before` under `prefers-reduced-motion: reduce` explicitly, so the still frame never depends on the global rule.
- **Forced colours:** no gradient; a **1 px `CanvasText` border on top, left and right**, `Canvas` fill, bottom open; the 1 px overlap hides the strip's `CanvasText` top line under the tab.
- **Performance:** CSS only; it starts when the tab shows and stops when it goes (SCAN-165 (f)). No JS frame callback.

### 1.5 Checkbox and label (SCAN-160 (b), SCAN-165 (a))
- **Control:** the app's checkbox (`mat-checkbox`, as in the trade editor), label **"Foil"**, the whole tab is its hit area (the label element fills the tab). Do not build a custom box.
- **Colours, scoped on the tab (the chrome is dark in both themes, so the theme's light-mode checkbox colours would fail here):**
  | Part | Value | Contrast |
  |---|---|---|
  | Label "Foil" | `--scan-on-video` (#ffffff), 16 px, weight 600, line 20 px; **plain, never rainbow** (RJ) | 15.21:1 on the fill over a white video, 18.91:1 over black |
  | Unchecked box outline (2 px) | `--scan-on-video` (#ffffff) | 15.2:1 (needs 3:1) |
  | Checked fill and outline | `--scan-accent` (#14b8a6), the strip's accent ("Not right?", the bar) | 6.11:1 worst case (needs 3:1) |
  | Check mark | `#042f2e` (the approved mockup's) | 5.81:1 on teal |
  | Hover / pressed state layer | `--scan-on-video` at the Material default opacity | |
  Use the Material checkbox's own tokens on the tab (for example `--mat-checkbox-unselected-icon-color`, `--mat-checkbox-selected-icon-color`, `--mat-checkbox-selected-checkmark-color`, `--mat-checkbox-label-text-color`), as `scan-screen.scss` already does for the buttons.
- **Checked state:** the box fills teal with the dark check; **the label and the shimmer do not change** (no glow, no colour swap). What changes beyond the box is in the strip: the `×N` badge shows the foil row's count, the FOIL chip appears on the art, and the price becomes the Foil price (SCAN-161 (c), SCAN-164).
- **Box size:** the Material default (18 px); its circular state layer (40 px) fits inside the 40 px tab.
- **Disabled:** never shown disabled. At 99 (SCAN-162 (f)) the toggle is refused: the box does not flip and the live region says the spec's text (§4).

### 1.6 Place and fit (SCAN-160 (c))
- Above the strip's top edge, right end, inset 14 px (§1.2). The strip, its slot and the guide box **never move or change size** when the tab shows or goes: the tab is positioned out of flow and takes no room.
- **Never covers:** the status pill and "Scan anyway" (top of the stage, far away), notices (below the status row on a phone, centred over the camera on desktop), the strip's price chip and its 44 px hit area (left text column; the tab spans only the strip's right ~100 px, over the "Not right?" column), "Not right?" (inside the strip; the tab's 4 px hit reach ends 14 px above it), the count badge (top left of the strip).
- **The guide box** ([[Camera Card Scan]] SCAN-160 (c), *default, proposed*): on short screens the 40 px tab **may overlap the guide box's lower edge by up to 28 px, in the box's right third only** (the overlap starts at 66 % of the box's width or later). **It must never reach the left 60 % of the box's lower edge** (the reading band of SCAN-020 is bottom left). The real gap between the box and the strip is the band's slack only: 12 px at 320 x 568, 19.6 px at 390 x 667. Measured (from the tab's left edge, after animations end): 27.0 px at 320 x 568, from 69.3 % of the width; 19.4 px at 390 x 667, from 78 %; none at 390 x 844 and 1440 x 900. Measure it again at all four sizes.
- **Desktop (1440):** the strip is 420 px, centred in the stage; the tab sits on its right end, 14 px in. Same sizes. Nothing else changes in the side panel.
- **Z-order:** the tab is above the video, the guide box's dim and frame, and the strip's wrapper; below sheets, dialogs and notices.

### 1.7 Show, hide, motion (SCAN-160 (a), (e), SCAN-165 (e))
- **Shows** with the strip when the strip's printing has a non-foil version (COLL-140), checked state from the row it shows (unmarked = unchecked, foil = checked).
- **Never shown** without a strip: hint, warm-up, error, import review, a phone's open list (SCAN-116 (e), SCAN-157 (d)).
- **No timer, no ring, no draining line, no auto-hide** (RJ Q66). The strip's own 3 s bar (SCAN-116 (b)) is unrelated and stays inside the strip.
- **Entrance / exit:** an opacity fade of **`--dur-fast` (120 ms), `--ease-out`** when the tab appears or goes **without** a strip entrance (for example "Not right?" swaps to a foil-only printing, or back); when a new card enters, the tab moves with the strip (§1.3). The spec says 150 ms; use the token (§7 (5)). Under reduced motion: no fade, no entrance, still border.
- **Card changes with the tab already showing** (the next card also has a non-foil version): the tab stays where it is, no re-entrance; only the box state changes (new scans add unmarked copies, SCAN-161 (d), so the box shows unchecked).

### 1.8 Keyboard, focus, name (SCAN-160 (f), SCAN-165)
- **Tab order:** after "Scan anyway" (when shown), **before** the strip's price link chip and "Not right?". DOM order gives this (§1.3). Never takes focus by itself. **Space** toggles (native checkbox).
- **Name and description:** native checkbox, accessible name **"Foil"** (the visible label), `aria-describedby` a visually hidden span **"Mark `<name>`, `<code>` as foil"** (update it with the strip; for a non-base printing add the variant label as SCAN-118 (b) does). Role: checkbox; state: checked / not checked.
- **Focus ring (visible against the shimmer):** do **not** draw the ring outside the tab (it would sit on the rainbow and the video). Draw it **inside**: when the input is `:focus-visible`, the tab shows a **2 px solid `--scan-on-video` (white) outline with `outline-offset: -5px`** and `border-radius: 9px`, around the box and label (white on the dark fill, 15:1). Never animated (Design Direction). Keep Material's focus state layer too. In forced colours the ring is `Highlight`.
- **The tab is not live** (no `aria-live`); the announcements go to the scan screen's existing polite live region (§4).
- **If the tab goes away while it has focus** (the strip changes to a foil-only printing, the list covers it): focus moves to "Not right?" if the strip is still shown, else to the screen title (as SCAN-118 (e)). *Default, proposed.*

---

## 2. FOIL rows: strip, scan list, review (SCAN-161, SCAN-163, IMP-084 (d); RJ Q64)

### 2.1 The chip
Reuse the **COLL-135 (l) FOIL chip** as drawn by `app-card-art` (`.ribbon--foil`: `--color-variant-foil` #fbbf24 with `--color-variant-foil-text` #1c1304, 10.99:1, weight 700, `aria-hidden`, forced colours `Canvas` / `CanvasText` border). Pass the row's mark (`mark="f"`) to `app-card-art`; do not draw a second chip style. Foil rows exist only for prints with a non-foil version, which are mostly base prints with no other chip, so FOIL is what shows; the precedence (SIG > ULT > SP > AA > ON > PROMO > FOIL) still applies.

### 2.2 Strip (48 px art; landscape 56 px)
- The chip in its usual place on the strip art (above the `×N` badge's place, the existing `--count-badge-lift`), as the variant chips already are. 48 px art fits the standard chip (about 38 px wide). The `×N` badge (top left) shows **the foil row's count** (SCAN-123 (a)).
- Code line unchanged; **no "Foil" word in the visible code line** (the chip carries it). The "Not right?" accessible name for a foil row: "Not right? `<name>`, `<code>`, foil" (*default, proposed*, so the name matches the row it acts on, SCAN-162 (a)).

### 2.3 Scan list rows (40 px art; 32 px at 22.5rem and narrower; 56 / 44 px landscape)
- **The standard chip (about 38 px wide at 12 px) does not fit a 32 px thumbnail and barely fits 40 px.** On list-row thumbnails use a **compact placement**: the chip **centred horizontally** on the art, its bottom edge **2 px above the art's bottom edge** (rows have no `×N` badge on the art), padding `0 4px`; at 22.5rem and narrower **16 px tall, 10 px text, padding `0 3px`** (about 28 px wide). A `compact` input on `app-card-art` (or a host class) is enough; colours and tokens unchanged. Accept: the chip's box is inside the art's box and its text is not clipped, at 320, 390 and 1440 wide, portrait and landscape. **This deviates from COLL-135 (c)'s size for rows only: §7 (2).**
- **Row 64 px tall, unchanged** (SCAN-108 (h)): the chip sits on the art, so it adds no line.
- **Order:** newest first as today; an unmarked row and a foil row of the same printing are separate rows (`track` by printingId **and** kind; today `track row.printingId` would collide).
- **Accessible names (the row's controls; the visible text is unchanged):** each control's name gets **", foil"** after the card name on a foil row, so two rows of one printing are told apart:
  | Control | Unmarked row (today) | Foil row |
  |---|---|---|
  | Change printing button | "Change printing of `<name>`" | "Change printing of `<name>`, foil" |
  | − | "One fewer `<name>`" | "One fewer `<name>`, foil" |
  | + | "One more `<name>`" | "One more `<name>`, foil" |
  | Remove | "Remove `<name>`" | "Remove `<name>`, foil" |
  | Price chip | its PRICE-053 name with the printing label | the printing label + ", foil" (the Foil price) |
- The row's text (`row-name`, `row-code`) stays as it is; **no per-row foil toggle** (SCAN-166).

### 2.4 Import review rows (IMP-084 (d))
- Review rows have **no art**, so the chip is **inline**: after the code on the code line (`scanned-code`), `margin-left: var(--space-1)`, the standard 18 px chip (12 px text, padding `0 6px`), vertically centred on the line. Use the same class / tokens as the ribbon (extract the chip's look to one shared class, for example `.variant-chip.variant-chip--foil`, used by `app-card-art`'s ribbon and here, rather than copying values). `aria-hidden`.
- The row's accessible name (on the `li`, as today): **"`<name>`, `<code>`, `<n>` copy / copies, foil"**, e.g. "Wielder of Water, OGN-055/298, 1 copy, foil" (IMP-084 (d)). Unmarked rows unchanged.
- Order: as the scan list hands them over; a printing's unmarked row then its foil row.
- The summary line, "Check the cards", "`<n>` cards ready." and the commit notice gain **no foil word** (IMP-083 (j) still holds for those texts).

---

## 3. Collection card dialog and phone sheet: "Foil copies" (COLL-139, COLL-140)

### 3.1 Placement
- **Last thing in the heading section** (the `.section` that holds the printing line, the price link chip and the details / rarity lines), `margin-top: var(--space-3)`; **before** the place block (Move…, Remove, Delete) and "You own N across all printings". This is "directly under the printing heading block" (COLL-139 (a)) and gives the Tab order "after the price chip and before the Tags section" (COLL-139 (f)). See §7 (4).
- **Not rendered at all** when hidden (foil-only print by COLL-140, a PROMO or PROMO foil tile, a friend's, Wishlist's or deck's dialog, Select mode, collection unreadable): no empty row, no reserved height, no gap. The heading section ends at its last line, exactly as today.

### 3.2 Layout (desktop dialog, 40rem and wider; phone sheet below)
```
 OGN-012 Foil  [3 copies]                       <- printing heading (COLL-103 (c)); "Foil" only on a FOIL tile
 [$0.40 ↗]                                       <- price link chip (Foil price on a FOIL tile)
 Common, Origins                                  <- details / rarity lines (when present)

 Foil copies                  (−)  [ 2 ]  (+)  of 3
```
- One row: `display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap`. Label left, stepper right. No border or panel around it (calm; the dialog's Remove panel has one because it is a temporary mode, this row is permanent).
- **Label "Foil copies":** `--font-size-sm`, weight 600, `--color-text`; it is the row's visible label (an element with an id).
- **Stepper (same look as the dialog's "Remove how many?" stepper and the Move dialog's):** `matIconButton` **−** (`remove` icon), a **number box**, `matIconButton` **+** (`add` icon), then the caption **"of `<m>`"** in `--color-text-muted`, `--font-size-sm`. Gap `var(--space-1)`.
- **Number box (new; the existing steppers show a plain number):** `<input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off">`, width `5ch` (fits 4 digits), height 36 px, text centred, weight 600, tabular figures, `--color-surface` fill, 1 px `--color-border-strong`, `--radius-sm`, the app's focus ring. Not `type="number"` (no browser spinner, no "e").
- **Phone sheet (below 40rem):** the same row. At 320 wide the sheet's content is about 288 px: label (~80) + stepper (40 + 8 + 52 + 8 + 40 + 4 + ~36 = ~188) fits on one line; if it ever does not (large text, 200 % zoom), the stepper wraps under the label, left-aligned (`flex-wrap`), never truncated.
- **Touch targets:** the icon buttons keep Material's 48 px touch target; the number box is 36 px tall inside a 48 px row. Accept: every target at least 44 x 44 px at 390.

### 3.3 States
| State | − | Box | + | Caption |
|---|---|---|---|---|
| 0 foil (unmarked tile) | disabled | 0 | enabled | of `<m>` |
| some foil | enabled | n | enabled | of `<m>` |
| all foil (n = m) | enabled | m | disabled | of `<m>` |
| m = 1 | as above with 0 or 1 | | | of 1 |
- **Disabled buttons use `disabledInteractive`** (as the trade editor's stepper), so a button that becomes disabled under the user's finger or focus **keeps focus** and stays readable to screen readers ("dimmed"). This matters because pressing + to m (or − to 0) can also switch the tile the dialog shows.
- **Typed input:** only digits are accepted (other keys do nothing). The value is **committed on Enter and on blur** (pressing a dialog button blurs it first, so typing "2" then tapping Close saves 2). On commit: empty or unchanged gives back the current value with no write; **above m becomes m** (the box shows m, the announcement says "Foil copies: 3 of 3"); leading zeros dropped. **Escape** keeps the dialog's own behaviour (closes it) and discards an uncommitted typed value. No error text: the clamp and the caption say enough. *Default, proposed.*
- **Saving:** each change saves at once, no notice, no confirm (COLL-139 (d)). The buttons do not wait for the write.

### 3.4 Unmarked tile vs FOIL tile
- **The control is identical on both** (it counts the printing's foil copies in the place, not the tile's). What differs is around it: on a FOIL tile the heading reads "`<label>` Foil" and the price chip shows the Foil price (COLL-137 (c), COLL-138 (a)).
- **When a change removes the tile the dialog is on** (− to 0 on the FOIL tile; + to m on the unmarked tile), the dialog switches to the printing's other tile **in place**: the heading word, the copies chip and the price update; **no Previous / Next direction cue, no slide, no fade** (it is the same printing). Focus stays on the control the user used (§3.3). The art does not change.
- No foil sheen, frame or badge on the dialog's art for this control.

### 3.5 Accessibility (COLL-139 (f))
- Row: `role="group"`, **accessible name "Foil copies of `<printing label>`"** (`aria-label`; the visible label "Foil copies" is the first words, so speech input works).
- Box: labelled by the visible "Foil copies" label (`aria-labelledby`) and described by the caption (`aria-describedby` → "of 3"): read as "Foil copies, edit text, 2, of 3".
- − "Fewer foil copies", + "More foil copies".
- **Announcement** after each committed change, polite, once: **"Foil copies: 2 of 3"**. Use the app's polite announcer (not `aria-live` on the number, which would also read the typed digits).
- Tab order: price chip, **−, box, +**, then the place block's buttons, then the Tags section.

---

## 4. Strings (all new text; *default, proposed* unless the spec gives it)
Checked with the ux-copy principles: the same word for the same thing everywhere ("foil", lower case inside sentences; "Foil" / "FOIL" only as a label or chip), verbs on actions, no jargon, American spelling.

| Where | String | Source |
|---|---|---|
| Scan tab label | **Foil** | RJ Q63, SCAN-160 |
| Scan tab description (hidden) | **Mark `<name>`, `<code>` as foil** | SCAN-160 (f) |
| Live: box checked | **Foil. `<name>`, `<code>`, now `<n>` foil.** | SCAN-165 (b) |
| Live: box unchecked | **Not foil. `<name>`, `<code>`, now `<n>`.** | SCAN-165 (b) |
| Live: add, when the tab shows for the new card | existing add message + **" Foil box available."** | SCAN-165 (b) |
| Live: refused at 99 | **You can add up to 99 copies of one printing at once.** (existing text) | SCAN-162 (f), SCAN-124 (a) |
| Strip "Not right?" name, foil row | **Not right? `<name>`, `<code>`, foil** | this brief |
| Scan row control names, foil row | **Change printing of `<name>`, foil** / **One fewer `<name>`, foil** / **One more `<name>`, foil** / **Remove `<name>`, foil** | this brief |
| Review row name, foil row | **`<name>`, `<code>`, `<n>` copy / copies, foil** | IMP-084 (d) |
| Chip | **FOIL** | COLL-135 (l) |
| Dialog row label | **Foil copies** | COLL-139 (b) |
| Dialog caption | **of `<m>`** | COLL-139 (b) |
| Dialog group name | **Foil copies of `<printing label>`** | COLL-139 (f) |
| Dialog buttons | **Fewer foil copies** / **More foil copies** | COLL-139 (f) |
| Dialog announcement | **Foil copies: `<n>` of `<m>`** | COLL-139 (f) |

Copy notes for RJ (optional, not built unless he says so): the checked announcement "Foil. …, now 2 foil." could read "Marked foil. …, now 2 foil." and the unchecked one "Not foil. …" could read "Unmarked. …" so the change is a verb, not a state; and the hidden description "Mark `<name>` … as foil" marks **one** copy, so "Mark one copy of `<name>`, `<code>` as foil" would be more exact on a row with ×3. The spec's strings are what `builder` builds.

---

## 5. Accessibility checklist (WCAG 2.1 AA; computed, not yet measured in the browser)
| # | Check | Criterion | Target |
|---|---|---|---|
| 1 | "Foil" label on the tab fill | 1.4.3 | 15.21:1 worst case (white video), 18.91:1 black. Pass |
| 2 | Unchecked box outline, checked teal fill | 1.4.11 | 15.2:1 / 6.11:1 worst case. Pass (3:1) |
| 3 | Check mark on teal | 1.4.11 | 5.81:1. Pass |
| 4 | Shimmer stops on the fill | 1.4.11 | 6.48:1 (lilac) lowest. Pass; the tab's shape is its fill (15.2:1 to a white video) |
| 5 | FOIL chip text | 1.4.3 | 10.99:1 both themes (existing). Pass |
| 6 | Dialog box text, border, caption | 1.4.3 / 1.4.11 | existing `--color-text`, `--color-border-strong`, `--color-text-muted` on `--color-surface-dialog`; measure in both themes |
| 7 | Tab target | 2.5.5 | 44 px high (40 + 4 px reach), ~84 px wide |
| 8 | Dialog targets | 2.5.5 | icon buttons 48 px touch target; box 36 px tall in a 48 px row: measure ≥ 44 x 44 for − and + |
| 9 | Keyboard: tab reachable, Space toggles; stepper: Tab order − box +, Enter commits | 2.1.1, 2.4.3 | §1.8, §3.5 |
| 10 | Focus visible: inset white ring on the tab; app ring on dialog controls | 2.4.7 | never only the Material state layer |
| 11 | Names / roles / states: checkbox "Foil" + description; group "Foil copies of …"; buttons; box labelled | 4.1.2, 2.5.3 | visible label starts every name |
| 12 | Status messages announced, not moved focus | 4.1.3 | one polite message per change |
| 13 | No time limit on the tab | 2.2.1 | none (RJ Q66) |
| 14 | Motion: shimmer slow, not a flash; still under reduced motion; no fade | 2.3.1, 2.2.2 | 3 s loop; reduced motion: `animation: none` |
| 15 | Forced colours: tab border on 3 edges, chip border | 1.4.1 | §1.4, §2.1 |
| 16 | Foil never by colour alone | 1.4.1 | the chip says FOIL; names say ", foil"; the box has a check mark |
| 17 | 200 % zoom / large text: dialog row wraps, never truncates; tab label never wraps | 1.4.4, 1.4.10 | §3.2 |
| 18 | Focus not lost when the tab hides or the dialog's tile switches | 2.4.3 | §1.8, §3.3 (`disabledInteractive`) |

---

## 6. Acceptance points for a reviewer (dark and light; screenshots named in the build note)
1. **Scan, 390 x 844, a base card locked:** the tab shows at the strip's right end, 14 px in from the corner, 40 px tall; zoomed screenshot: no line where tab meets strip, shimmer on top and sides only, none at the bottom; "Foil" white; the strip, the slot and the guide box are where they were without the tab (1 px).
2. **Check the box:** box teal with a dark check; badge shows the foil count; FOIL chip on the strip art; price is the Foil price; live region says "Foil. Wielder of Water, OGN-055/298, now 1 foil."; uncheck says "Not foil. …, now 1.".
3. **Alt-art or overnumbered card locked:** no tab, no empty space above the strip.
4. **320 x 568 and 390 x 667:** the tab covers neither the price chip, "Not right?", the badge nor the left 60 % of the guide box's lower edge; overlap with the box ≤ 28 px, in its right third only, starting at 66 % of its width or later (SCAN-160 (c), *default, proposed*).
5. **1440 x 900:** tab on the right end of the 420 px strip; same look.
6. **Light theme:** tab and strip identical to dark (camera chrome is dark in both).
7. **Reduced motion:** border colours still, no fade, no entrance. **Forced colours:** 1 px border on three edges.
8. **Keyboard:** Tab reaches the tab after "Scan anyway" and before the price chip; inset white focus ring visible; Space toggles; the tab never takes focus by itself.
9. **No timer:** the tab stays as long as the strip shows that printing (wait 30 s: still there).
10. **List:** unmarked and foil rows of one printing are two rows; the foil row's thumbnail shows FOIL inside the art at 320 (32 px art) and 390, text not clipped; rows still 64 px; control names end ", foil".
11. **Review:** the foil row shows the inline FOIL chip after the code and is named "…, 1 copy, foil".
12. **Collection, OGN-012 in Master (AC 95):** "Foil copies" row under the heading block, "0 of 3", − disabled; + twice gives "2 of 3", announced "Foil copies: 2 of 3"; typing 7 gives 3; on the FOIL tile, − to 0 switches the dialog to the unmarked tile in place with focus kept on −.
13. **OGN-012a (foil only), a PROMO tile, a friend's or deck's dialog:** no row and no gap (compare the heading block's height with today's).
14. **390 phone sheet and 320:** the row fits on one line; targets ≥ 44 px.

---

## 7. Spec points for `spec-writer` (conflicts or gaps found; the brief's choice in brackets)
**Settled:** [[Camera Card Scan]] 0.7.0 adopted the brief's choice for items 1, 2, 5 and 6; the wording quoted in them is the older spec text.
1. **SCAN-160 (c)** says the tab's "right edge is the strip's right edge". The approved mockup (RJ Q66 "I like the design", Q67 "Follow the design we agreed upon") has the tab **inset** from the strip's corner, and a tab flush with a 14 px rounded corner cannot join without a seam. [Inset by `--radius-lg`, 14 px.] Suggest: "its right edge is the strip's corner radius in from the strip's right edge".
2. **SCAN-161 (a)** puts the FOIL chip "in the row's thumbnail"; COLL-135 (c)'s chip size (18 to 20 px tall, 12 px text) does not fit the 32 px row art at 22.5rem and narrower. [Compact, centred chip on list rows: 16 px, 10 px text at ≤ 22.5rem.] Suggest a size exception for scan list thumbnails in SCAN-161 (a).
3. **COLL-139 (b)** says "the app's quantity stepper (as the Move dialog's, COPY-021): a number box that can be typed in". The built Move dialog (and the card dialog's Remove stepper) show a plain number, not a typable box. [Same look, with a new typable box.] Suggest: "styled as the Move dialog's stepper, with a typable number box".
4. **COLL-139 (a)** "directly under the printing heading block and above 'You own N across all printings'": in the built dialog the place block (Move…, Remove, Delete) sits between those two. [The row goes at the end of the heading section, above the place block.] Suggest naming the place block in (a).
5. **SCAN-165 (e)** gives a 150 ms fade; the app's motion tokens are 120 / 220 ms. [`--dur-fast`, 120 ms.]
6. **SCAN-160 (b)** "the tab about 44 px high" vs this brief's 40 px visible with a 44 px hit area (to keep the guide-box overlap small on short screens; the limit is SCAN-160 (c)'s 28 px, *default, proposed*). Both are *default, proposed*; SCAN-160 (c)'s "at least 44 px high and wide as a target" is met.

## 8. Open choices for RJ (all *default, proposed*; nothing blocks the build)
- Shimmer speed 3 s per loop (the speed of the mockup RJ approved); slower (4 to 5 s) would be calmer.
- The 14 px inset of the tab from the strip's corner (§7 (1)).
- The optional copy tweaks in §4.

## Addition 2026-12-25: Promo control and stand-in label (H-1762, H-1777)
> RJ's words, the only ones: "add a promo control beside the foil one"; "Yes same rule, only show if that card has a promo version"; "Yes show label". **All else is *default, proposed*.** Read from the code and specs; sizes are **calculated, not measured**; text widths are **assumed** (no browser run). Extends §1; replaces §1.2's Foil width and, for the Promo cell, §1.4's shimmer.

### A.1 One tab, always 92 px wide, 40 px drawn, 44 px hit
| Shows | Content | Border |
|---|---|---|
| Foil and Promo | Two cells side by side, **Foil left, Promo right**, each 44 wide x 44 hit: box above a 12 px / 600 label (14 px line). 2 + 44 + 44 + 2 | Shimmer (§1.4), whole ring |
| Foil only | As built, box then "Foil" at 16 px, width 95 to 92 | Shimmer |
| Promo only | Box then "Promo" at 16 px, checkbox state layer 28 px (28 + 2 + ~50 in 88) | **Still 2 px `#94a3b8`**, no shimmer (the shimmer means foil); 5.9:1 on the fill |
| Neither | No tab | |

Same fill, place (`right: var(--radius-lg)`), join, motion and no timer as §1. Each checkbox's target fills its own cell only (turn off Material's 48 px touch target, which would overlap the neighbor). Label white (15.2:1), box colors as §1.5, unchanged when checked. Focus ring: 2 px white **inside the focused cell** (`outline-offset: -2px` in the pair), never on the border; `Highlight` in forced colours, where both borders become 1 px `CanvasText` on three edges. Reduced motion: shimmer still; the Promo border never moves. Names "Foil" and "Promo", each described "Mark `<name>`, `<code>` as foil / promo". Tab order Foil, Promo, then as §1.8; if the focused box goes, focus moves to the other one, else as §1.8.

**Both marks on one row:** COLL-135 (l) gives one chip, PROMO, so a "promo" and a "promo foil" list row would look the same. Add the word to the foil one's code line, "`<code>` Foil" (scan list only).

### A.2 Fit (calculated from the scss; box left and width, tab left edge `x`)
Phone: band = height - 261; box height = min(55 % of height, band - 24, (width - 24) x 88/63). `x` = strip right - 14 - 92. "Start" = (`x` - box left) / box width; it must be 60 % or more (SCAN-160 (c) also says 66 %).

| Viewport | Box left, width | `x` | Start | Overlap of box's lower edge |
|---|---|---|---|---|
| 320 x 568 | 58.7, 202.6 | 202 | 70.7 % | 27 px |
| 320 x 640 | 34, 252 | 202 | 66.7 % | 25.5 px |
| 360 x 640 | 54, 252 | 242 | 74.6 % | 25.5 px |
| 390 x 667 | 63.7, 262.7 | 272 | 79.3 % | 19.4 px |
| 390 x 844 | 29, 332 | 272 | 73 % | none |
| 844 x 390 | 384.6, 75 (ends 459.6) | 526 | beside the box | none |
| 1440 x 900 | 350.8, 354.4 (stage 1056) | 632 | 79 % | none |

**All fit, no fallback.** Height is unchanged, so overlap equals the Foil tab's (28 px limit). The strip, slot, box and reading area do not move. Rejected: two tabs (95 + ~118 px) start at 11 % at 320 x 568; one tab with two side-by-side labels (~156 px) at 39 %; two stacked rows overlap ~77 px; "Promo" alone at the normal padding (~118 px) starts at 58 %. Today's 95 px Foil tab calculates to 65.5 % at 320 x 640, under the spec's 66 % (not in its measured list); 92 px fixes it.

### A.3 Stand-in label: "Stand-in picture", never cut, takes no presses
- **Strip:** under "Not right?", centred on it, **positioned out of flow** (in a `position: relative` wrapper round the button, `top: 100%`, `white-space: nowrap`). 12 px (`--font-size-xs`) / 500, 14 px line, `rgb(255 255 255 / 75%)`, no chip or border. **The strip stays 80 px and nothing shrinks or truncates more:** the button spans about 18 to 62 px, the label 63 to 77, the timer bar 77 to 79. Its width (~92, assumed) may exceed the button's (~89) by a few px inside the strip's padding. Name and code truncate as today. "Not right?" name ends ", stand-in picture" (after ", foil" / ", promo").
- **List row:** own line under the code, 12 / 14 px, `--color-text-muted`; name ellipsizes first, code and label wrap, never cut. Calculated: about 78 px with a price chip (64 otherwise unchanged; 20 + 16 + 14 px of text fits in 64 with prices off). The chip stays at the bottom. Change printing name as H-1777.
- **Picker, best guess, search results:** same muted line under the code. **It may wrap to two lines** (a 3-across cell at 320 is ~82 px inside); never truncate. Names as H-1777 (before ", best guess" / ", added").

### A.4 Accept checks
1. At 320 x 568, 320 x 640, 360 x 640, 390 x 667, 390 x 844, 844 x 390 and 1440 x 900, in all three tab forms: tab 92 px; starts at 66 % or more of the box's width (or clear of it); overlap 28 px or less; nothing in SCAN-160 (c) covered.
2. Every checkbox target at least 44 x 44 px; a tap at each cell's four corners toggles only that mark.
3. Tab, strip and guide box: the strip and box rectangles are identical (within 1 px) in all four states.
4. Shimmer is present only when Foil is in the tab; under reduced motion it is still.
5. A stand-in vs the same strip without the label (320, 360, 390; price, "No Price Info", off): strip 80 px; name, code and button rectangles unchanged; label inside the strip, clear of button and bar.
6. A promo row and a promo foil row of one printing differ in visible text and accessible name.
7. Label is never ellipsized in strip, row, picker or search at 320.
