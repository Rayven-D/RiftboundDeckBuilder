---
tags: [ui, brief, prices]
board: H-1511
for: H-1513, H-1514
specs: SPEC-021 0.2.6 (PRICE-050 to PRICE-090), SPEC-007 COLL-135/137/138, SPEC-015 COPY-075/108, SPEC-016 WISH-033, SPEC-020 0.6.0 SCAN-108, SPEC-003 DECK-150, SPEC-005 OWN-172, SPEC-010 SYNC-187, SPEC-017 HOME-005
status: ready for builder; every choice not in a spec is default, proposed
updated: 2026-12-18 (section 4, the scan list's rows and attribution, H-1609)
---
# Brief H-1511: Price chips, FOIL / PROMO chips, mark tiles

> Design only; the builder writes the code. Spec text wins over this brief. **Looked at:** no screenshots (no dev server was running, none was started); measured contrast below is computed from the tokens in `web/src/styles.scss`. Sizes and spots marked *default, proposed* are not RJ's words. RJ's words are only the ones the specs quote (W3, W6, W8 to W15, H-1520).

## 0. Principles
1. **A price is always a chip** (PRICE-050), and it is **its own component**, `app-price-chip`, not `app-meta-chip` (OWN-170 forbids prices there). Look: **outlined**, not tinted, so it is never mistaken for the quiet count chips beside it.
2. **No new colours for price chips**: only existing tokens. New colours only for FOIL and PROMO (section 5).
3. **Price is never colour alone**: the amount is text; a link chip also has a trailing icon; "No Price Info" is text.
4. Teal accent is not used for chips (COLL-135 (h)); focus ring uses `--color-focus`.
5. Reuse: `app-meta-chip` stays for counts ("12 copies"), `app-card-art` ribbon for FOIL / PROMO.

## 1. The price chip component (`app-price-chip`)
One component, three kinds (input `kind`: `link`, `plain`, `button`). Same size and look for all; only the affordance differs.

| Part | Value |
|---|---|
| Height | 24 px drawn, one size everywhere |
| Shape | `--radius-pill` |
| Padding | 0 `--space-2` (8 px); gap 4 px between icon and text |
| Text | `--font-size-sm` (14 px; 13 px is not in the scale), weight 600, `font-variant-numeric: tabular-nums`, `line-height: 1`, one line, `white-space: nowrap` |
| Colours | text `--color-text`; fill transparent; border `1px solid var(--color-border-strong)` |
| Leading icon | `sell` (Material tag), 14 px, `--color-text-muted`, `aria-hidden`, on **every** price chip so all prices read as one family |
| Trailing icon | link chip only: `open_in_new` 14 px, `--color-text-muted`; button (deck) chip only: `sync` (cycle) 14 px, `--color-text-muted` |
| Never | on card art, in a tile, or as a column of price figures in a list (PRICE-050, PRICE-067); the one-per-row chips in the rail (section 3.2) and the scan row (section 4) are the allowed exceptions |

**Kinds and states**

| State | link chip | plain chip (totals, "No Price Info") | deck chip (button) |
|---|---|---|---|
| Rest | as above | as above; cursor default | as above |
| Hover (fine pointer) | border `--color-text`; fill `--color-chip-bg`; cursor pointer | none | same as link |
| Focus-visible | 2 px `--color-focus` outline, 2 px offset (as the app's other controls, Brief H-139) | not focusable | same ring |
| Active | fill 16 % of `--color-text` (`color-mix`), no movement | none | same |
| Loading (price document not yet read) | a skeleton pill 4.5rem x 24 px (`.skeleton` style, reduced motion: static) in the chip's place; the surrounding layout does not shift (reserve the width). Never a spinner, never "$0.00" | same skeleton | same skeleton |
| No price (PRICE-040, linked product has none PRICE-041) | **"No Price Info"** (RJ W3). PRICE-040 (no product): plain chip, no link, no trailing icon, text `--color-text-muted`. PRICE-041 (product, no market price): still a **link chip** with the same text and the trailing icon (spec: it opens TCGplayer) | as the left | n/a |
| Prices off (user switch, site switch, bad document: PRICE-081, 100, 101) | **nothing renders**; no gap, no placeholder, no empty row; the dialog's heading block reflows as if the chip never existed | same | same |
| Reduced motion | no hover or press transitions beyond colour; no skeleton shimmer | | |
| Forced colours | `border: 1px solid CanvasText`, text `CanvasText`, focus `Highlight` outline | | |

Hover / colour change uses `--dur-fast` and `--ease-out` (existing tokens).

**Touch target (PRICE-055):** the drawn chip stays 24 px; on `(pointer: coarse)` the hit area grows to at least 44 x 44 px by a `::before { inset: -10px -4px }` on the link chip and the deck chip, without changing layout. Two chips never have overlapping hit areas: keep at least 8 px between a price chip and any other control (dialog Close, Previous / Next sit elsewhere, so this holds).

**Text (PRICE-051):** `$0.08`, `$1.80`, `$1,234.50`; whole cents; "No Price Info".

**Accessible names (verbatim from PRICE-053; plain chips are text, not links):**
- Link chip: `<display name>, <printing label>: <price> on TCGplayer, opens in a new tab` (example "Darius, Trifarian, OGN-… Alt art: $2.35 on TCGplayer, opens in a new tab").
- PRICE-041 link chip: `<display name>, <printing label>: no price info on TCGplayer, opens in a new tab`.
- PRICE-040 chip: text, read as "No price info" (the visible text "No Price Info" is the accessible text; do not add an `aria-label`).
- A mark tile's chip uses the printing label plus ", foil" / ", promo" / ", promo foil" as COLL-137 (c).
- Icons `aria-hidden`; the leading icon adds nothing to the name.

**Contrast (text `--color-text`, measured):** dark on `--color-surface-raised` (#262b31, the dialog surface) 11.83:1, on `--color-surface` 13.43:1, on `--color-bg` 14.77:1; light on `#fff` 17.48:1, on `--color-surface-raised` (#e9edf1) 14.85:1. Muted text and icons `--color-text-muted`: dark on raised 5.72:1, on surface 6.48:1; light on white 6.40:1, on raised 5.44:1, on bg 5.97:1 (all at least 4.5:1). Border `--color-border-strong`: dark vs raised 3.26:1, light vs white 3.55:1 (at least 3:1 for a UI boundary). Focus ring `--color-focus`: dark 7.66:1 on raised, light 5.47:1 on white. The skeleton and the rail's selected-row fill are not text surfaces; check the chip on the **rail selected fill** (`--color-sidebar-active`, dark #17302f, light #d9efec) at build: text stays `--color-text`, which is far above 4.5:1 on both.

## 2. Card info dialogs: the link chip's spot
Hosts (PRICE-060): Collection dialog and phone sheet (COLL-138 (a)), Deck detail Card tab, dialog and sheet (OWN-172 (a)), deck editor card details (DECK-150), Wishlist card details sidebar, dialog and sheet (WISH-033), a friend's card details (FRND-071 (g)). One placement rule for all, so the builder makes it once in the shared printing heading block:

```
Heading block (printing line)                    1440 dialog / 22rem sidebar / 390 sheet
OGN-007a Showcase  [3 copies]                    line 1: printing label, then the meta count chip (where the host has one)
[ sell $1.80  open_in_new ]                      line 2 (own line): the price chip, left aligned, 8 px under line 1
OGN-... , set name, collector number ...         the existing details lines follow
```
- **Own line under the printing label, left aligned** (*default, proposed*): never beside it at 390 (the sheet's heading line already holds label + count chip and wraps); the same at 1440 so all hosts look alike. The line is 24 px tall plus `--space-2` above and `--space-3` below. Hosts without a count chip (editor, friend) put it under the label the same way. **Wishlist** has no printing label: the chip goes on its own line under the name (WISH-033 (i)).
- Not in the dialog head next to Close / Previous / Next (keeps the head to Close + step buttons, Brief H-698).
- Previous / Next and printing switch replace the chip in place; the chip's width is reserved while the new price shows its skeleton (no jump). The accessible name changes with it; no live announcement for card steps (the dialog title change already does).
- A **mark tile's** dialog (any Collection place): the printing heading adds "Foil" / "Promo" / "Promo foil" after the label (COLL-137 (c)); the chip shows that copy's price (a foil tile: Foil price).
- Phone sheet: the chip sits in the scrolling body, not in the fixed head or the fixed step bar.

## 3. Totals

### 3.1 Deck detail cycling chip (PRICE-062, OWN-172 (b))
- **Place:** the header's ownership row, after the counts and before **Edit cards** (OWN-156 (d)). **1440:** one row, the chip sits between the counts and the button. **390:** the row already wraps; the chip is its own item in the wrapping row (it may drop under the counts, left aligned, before the Edit cards button); never truncated, `white-space: nowrap`, at most 24 px + 44 px hit area.
- **Kind:** `button`. Text on open **"Deck total: $12.34"**, then **"Collected total: $1.20"**, then **"Missing total: $11.14"**, then back (RJ W8: the cycle "Collected total: $1.20" and "Missing Total: $11.14"; RJ W9: "Deck total" as the opening label, after "deck today: $12.34" in W8; "Missing total" sentence case, *default, proposed*). Trailing `sync` icon says "this cycles".
- **Accessible names (spec verbatim, PRICE-062 (d)):** "Deck total: $12.34. Show collected total" / "Collected total: $1.20. Show missing total" / "Missing total: $11.14. Show deck total". When some copies have no price, the no-price part comes right after the amount, before the action sentence: "Deck total: $12.34, 2 copies with no price info. Show collected total" (settled, section 10). Tooltip "2 copies with no price info" (a `title` is never the only carrier).
- **Behaviour:** focus stays on the button after a press; a visually hidden `role="status"` `aria-live="polite"` region announces the new text ("Collected total: $1.20"); the state resets on reload, another deck, or coming back (not stored, PRICE-062 (c)).
- **Motion:** the text swaps in place with a 120 ms (`--dur-fast`) opacity crossfade; chip width animates not at all (set `min-width` to the widest of the three so the row does not shift: reserve it with the longest text, e.g. "Collected total: $9,999.99"). Reduced motion: instant swap.
- **States:** loading, skeleton, same width. Ownership unavailable (OWN-062): **plain chip "Deck total: $12.34"**, no icon, not focusable. Prices off: nothing, and the row closes up. A deck with no price at all: "Deck total: $0.00" (counts as 0.00, PRICE-040), not "No Price Info".
- **Contrast / target:** as section 1; 44 x 44 px hit area on touch.

### 3.2 Collection place totals (PRICE-064, COLL-138 (b), COPY-075)
- **Desktop, 64rem and wider: on every rail item** (Master collection, Card Inbox, In decks, each folder; not single decks). Layout of one rail item:
```
[icon] Master collection              [ $4.40 ]
       12 copies (muted, as today)
```
  The total chip is right aligned on the item's first line, vertically centred on the name; the existing copy count stays where it is. If the name wraps, the chip stays on the first line. If the rail is too narrow for name + chip (long folder name), the name ellipsizes first, the chip never truncates. Plain chip: no leading `sell` icon here (*default, proposed*; the rail is dense and the amount alone, "$4.40", is the spec's text; the item's accessible name carries the word "total"). Chip text `--color-text`, border `--color-border`(lighter than strong) so a column of chips does not shout; on hover/active/selected rows it keeps the same style. Check at build that the chip fits in the existing rail width (spec shows no width); if not, put it on the second line right-aligned instead of changing the rail width.
- **Accessible name of the rail item** (spec verbatim): "Master collection, 12 copies, total $4.40", or with no-price copies **last**: "Master collection, 12 copies, total $4.40, 2 copies with no price info". The chip itself is `aria-hidden` (its text is already inside the item's name) so it is not read twice.
- **Below 64rem (tablet and phone): in the selected place's header** (COLL-113), for Master collection too, as a plain chip **"Total: $4.40"** after the header's count chips. 390: count chips and the total chip share one wrapping row, 8 px gap; the total chip drops to a second line when it does not fit. Not in the location button / menu / sheet list items (spec: header only). Accessible name = its text, plus the no-price part when it applies ("Total: $4.40, 2 copies with no price info").
- **Totals ignore the search and filters** (PRICE-064 (c)). Live: when a copy moves or a price changes the amount changes in place, no animation (a short 120 ms text fade is allowed, off under reduced motion).
- **Loading** skeleton at the chip's reserved width; **off** nothing; **a place with zero copies:** "$0.00" (not "No Price Info").

### 3.3 Wishlist grand total (PRICE-066)
- **Place:** the Wishlist page's title row (WISH-004 (a)), right of the page title / heading, same baseline. **1440:** inline after the title with a `--space-3` gap, or at the row's right edge if the row already has right-aligned actions: *keep it next to the title* (*default, proposed*), so it never collides with the actions. **390:** on its own line under the title (the title row wraps), left aligned.
- Plain chip, text **"Wishlist total: $23.08"**, with the leading `sell` icon. Shown only when the list has at least one entry; ignores search and filters; accessible name = its text, plus the no-price part (", 2 copies with no price info", PRICE-071).
- States: loading skeleton, prices off nothing, empty list nothing.

## 4. Scan screen (SCAN-108, PRICE-061)
Colours here are on-video tokens (`--scan-*`), so the chip needs a scan variant. **Do not** put it on the video itself: it sits only in the **strip** at the bottom of the stage (Brief H-1229 §13, the card view that stays after a read) and in **list rows**, both opaque surfaces (`--scan-strip-bg` is 92 % opaque and dark in both themes, so the strip's chip uses the dark theme's chip colours).
- **Strip (every width; SPEC-020 0.6.0 SCAN-108, SCAN-130; *default, proposed*):** the link chip is the strip's third line, left aligned under the code, 4 px below it. **The strip never grows:** name 20, code 16, gap 4 and chip 24 are 64 px of the 70 px inside an 80 px strip. With no chip there is no empty line. **At 360 px and narrower the chip drops both icons** (text only), because the text column is only about 120 px wide at 320 (estimate, measure it); its text is never cut. It prices the printing the strip shows, also after a "Not right?" swap, and stays while scanning is paused. It takes taps (the rest of the strip does not): hit area 44 px high, kept inside the strip by reaching further up (over the name and code) than down, never over "Not right?".
- **List rows (0.6.0; every width):** the chip is the **third line of the row's text column**, left aligned under the code, 2 px below it; **the row stays 64 px** (name line 20, code line 16, gap 2, chip 24 is 62 px), so the phone's open list still shows about 1.5 rows (SCAN-157). It starts where the row's text starts (after the art, also a landscape card's wider art). No icons at any width (the text column is too narrow, in the desktop panel too); at 360 px and narrower the chip's text may go to 12 px with 4 px side padding so that "No Price Info" fits (the text column is an estimated 92 to 104 px wide at 320: measure it). If it still does not fit beside a landscape card at 320, that art gets narrower there, never the text cut. The name shortens, the chip never does. With no price, the name and the code sit in the row's middle as today.
- Kind `link`; "$5.57" or "No Price Info" (PRICE-040: plain; PRICE-041: link). No marks, so no FOIL/PROMO and no list total, no price in the picker (SCAN-108 (c)). Change printing updates the row's chip; a card read before the price document arrives shows the skeleton, then the price (SCAN-108 (g)); scanning never waits.
- A press opens TCGplayer in a new tab; the scan screen pauses while hidden (SCAN-017), the list is kept. In a row the chip's 44 px hit area reaches up over the code line, stays in its own row and ends before −, + and Remove (here the 8 px of section 1 does not apply); it may lie over the lower part of the Change printing button, whose art and name line stay free.
- Contrast: rows are `--color-surface-raised` / `--color-surface`, numbers as section 1; the strip is dark in both themes: check text at least 4.5:1 and the border at least 3:1 there. Never place the chip on the camera preview.
- **Attribution** (section 6): the last thing inside the list's scrolling area, after the last row, so it takes no room from the rows. No room is reserved for prices anywhere on this screen.

## 5. FOIL and PROMO printing chips and the mark tiles (COLL-135 (l), COLL-137)
**Chip:** the existing ribbon (`app-card-art`), same position, size (18 px tall, 6 px padding, `--font-size-xs`, weight 700, 0.02em tracking), `aria-hidden`, forced colours as the others. Precedence (spec): SIG > ULT > SP > AA > ON > **PROMO > FOIL**. A foil + promo tile shows PROMO.

New fixed fills with text, the same in dark and light (as the five existing chips), *default, proposed*:

| Chip | Fill | Text | Contrast (WCAG) | Why |
|---|---|---|---|---|
| FOIL | `#fbbf24` (gold) | `#1c1304` (near black) | **10.99:1** | the shimmer / metallic read; the only light chip and the only dark-text chip, so it cannot be mistaken for SP orange (`#c2410c`, white text) |
| PROMO | `#475569` (slate) | `#ffffff` | **7.58:1** | neutral and quiet: promo is a mark, not a rarity |

Tokens to add (builder): `--color-variant-foil: #fbbf24`, `--color-variant-foil-text: #1c1304`, `--color-variant-promo: #475569`, `--color-variant-promo-text: #ffffff`, in both themes (same values). Both differ from AA blue `#2563eb`, ON green `#15803d`, SIG purple `#7c3aed`, SP orange `#c2410c`, ULT pink `#be185d` and the teal accent. Check on art: gold vs the art placeholder `#3b4651` is 5.77:1 (chip is separated by its own fill, not by the art). Gold vs SP orange is only 3.10:1 as fills, which is why FOIL text is dark and SP's white; the chip text, not the fill alone, carries the mark. If RJ prefers a gradient "foil" look, that is a later polish, not this brief.

**Mark tiles** (COLL-137, every Collection place):
- A FOIL / PROMO / PROMO foil tile is a normal tile (same art, same ribbon spot, own `×N` badge, same select-mode and Move / Remove behaviour as COLL-137 (f)) with the chip as its only extra mark. Order together: unmarked, FOIL, PROMO, PROMO foil (COLL-137 (b)). No special tile frame, no foil shimmer on the art (motion and contrast stay calm, Design Direction).
- A promo-foil tile shows PROMO on the art; its accessible name still says ", promo foil" (COLL-137 (c)), so the chip is never the only carrier.
- Where a marked printing already has SIG / ULT / SP / AA / ON, that chip wins; the mark still appears in the tile's accessible name and the dialog heading ("Foil", "Promo", "Promo foil").
- Mark tiles in a **place** show only that place's marked copies (COLL-137 (e)); a place with only unmarked copies looks exactly as today. Empty mark kinds draw nothing.
- Decks, Deck detail, editor, Wishlist, a friend's pages, Trades: no FOIL / PROMO chip and no mark tile (COLL-135 (l)(3)).
- Tile names use the existing pattern + ", foil" etc.; the ribbon stays `aria-hidden`.

## 6. Attribution: the footer notice (PRICE-090)
- **On every page that shows a price chip**, at the foot of the page content, above the app footer (scan: the end of the list, section 4): two lines, muted, `--font-size-xs`, centred or left aligned to the page column (match each page's content alignment):
  1. "Prices from TCGplayer, updated Dec 14, 2026" (the document's `buildAt`, the app's long date form)
  2. "This product uses TCGplayer data but is not endorsed or certified by TCGplayer."
- Colours `--color-text-muted`: 5.72 to 7.14:1 in dark (raised to bg), 5.44 to 6.40:1 in light; never smaller than 12 px; wraps freely at 390, no truncation. Not a link and not a chip (the only link is the single card chip, PRICE-052).
- Not shown when prices are off or not loaded. When the date changes the line updates without a reload.
- **Home (HOME-005, SYNC-104 (e)):** only the second sentence, under Riot's paragraphs in the same muted size and the same alignment as those paragraphs, hidden when the user's switch is off or the last-read document is off. Other pages' short footer lines are unchanged.
- Keep the Legal Jibber Jabber footer as is; this line is page content, not footer.

## 7. Account setting: "Show TCGplayer prices" (SYNC-187, PRICE-080)
- **Place:** the Account Information dialog (SYNC-152 (d)), as its own row in the preferences area, below the username / theme rows. Layout, 1440 and 390 the same: label left, native switch right; the label `--font-size-md`, a muted helper line **only if the spec text exists: none is specified, so none** (do not invent copy). Row min-height 48 px, the whole row a 44 px+ target (label click toggles).
- **Position in the dialog:** above the separating rule (SYNC-152 (d)).
- **Semantics (spec):** `role="switch"` with `aria-checked`, at least 44 px tall, visible focus ring `--color-focus`; accessible name "Show TCGplayer prices". Use the same switch component and track / thumb tokens as other switches in the app (Material slide toggle with the app's overrides); on = accent fill + check icon in the thumb (not colour alone).
- **States:** default on; off; saving is optimistic with no spinner; offline works (push later); a change applies at once without reload, and every price chip, total, deck chip and attribution line appears / disappears with the layout reflowing around it. Reduced motion: switch thumb moves instantly. No toast (silence is correct; the page change is the feedback).
- Signed out: there is no setting and prices show (PRICE-082).

## 8. Design decisions that need RJ (all *default, proposed*; nothing here changes a spec)
1. Price chip look: outlined with a leading tag icon and a trailing open-in-new on links; pill shape.
2. Spot in dialogs: own line under the printing label (Wishlist: under the name), left aligned.
3. FOIL gold with dark text, PROMO slate with white text.
4. Rail chip shows the amount only, no tag icon; Wishlist total beside the title on desktop.
5. Footer notice as muted two-line page-content block.

## 9. Acceptance checks for a reviewer (at 1440, 1024, 768, 390; dark and light)
1. Every host in section 2 shows the link chip under the printing label (Wishlist: under the name, WISH-033 (i)), left aligned, no horizontal overflow at 390; Previous / Next swaps price without layout jump.
2. "No Price Info" with no link (PRICE-040) is muted and not focusable; PRICE-041 is a link.
3. Link and deck chips: visible focus ring, hit area at least 44 x 44 px on a touch pointer (check with `getBoundingClientRect` including the `::before`), accessible names exactly as the spec text (browser accessibility snapshot).
4. Deck chip cycles Deck total, Collected total, Missing total, Deck total; focus stays; polite announcement; resets on reload; plain with no cycling when ownership is unavailable; absent from the Decks list, editor and a friend's deck.
5. Rail items at 1440 show total chips; item names read "Name, N copies, total $X" (+ no-price part last); below 64rem the selected place's header shows "Total: $X"; both ignore search and filters; Card Inbox + folders + In decks = Master to the cent.
6. Wishlist shows "Wishlist total: $X" beside the title (1440) / under it (390) only when there are entries.
7. Scan: chip in the strip and in each row (the height of both unchanged), never over the guide box, the status row, "Scan anyway" or "Not right?"; no icons at 360 and narrower; no total.
8. FOIL (gold) and PROMO (slate) chips on the right edge above the count, contrast at least 4.5:1 text, differ from the other five; foil, promo and promo-foil tiles order as COLL-137 (b), each with its own `×N`.
9. Switch off or site switch off: no chip, no "No Price Info", no total, no deck chip, no attribution, no empty gaps, no price request; on again: all return without a reload.
10. Footer: attribution and notice on pages with prices, notice only on Home, nothing when off; muted text at least 4.5:1.
11. Reduced motion: no skeleton shimmer, instant cycle and switch; forced colours: chip borders show.
12. Console clean; no price shown on tiles, results, pickers, Trades, notices or exports, and none on list rows except scan list rows (PRICE-067, SCAN-108 (b)) and rail items (PRICE-064).

## 10. Order of the no-price part (settled)
The specs agree (PRICE-071, PRICE-062 (d), OWN-172 (d)): an accessible name reads the amount, then the no-price part, then the action sentence where there is one (the deck chip's "Show collected total"). Names without an action sentence (rail items, header total, Wishlist total) end with the no-price part. Nothing is open.
