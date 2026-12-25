---
tags: [ui, brief]
board: H-1791, H-1792, H-1793, H-1794
status: look approved by RJ 2026-12-24; H-1795 (specs) runs beside the build, done before the merge
updated: 2026-12-24
---
# Brief H-1791: Card symbols and tags in card text

> Design only; `builder` writes the code. **Looked at:** the code named below, `data/cards.json`, and the sample's CSS and markup. The app was not opened. Sizes and line heights are worked out; only the alignment was measured, on a mockup (section 6). Research and policy: [[Riot Card Design Elements 2026-12-24]]. Tag colors and shape: [[Brief H-1790 Keyword Tags]].

## 1. What RJ said
2026-12-24, relayed by the orchestrator, verbatim:
- "No I want the same icon riot is using on the cards for everything"
- "Make them, but don't release them yet" (replaced by the next quote)
- "Let's get it ready for release once tested" (asked whether to wait for Riot's answer or release the icons once tested)
- "Tokens just use whatever it's main line card is (token unit uses unit icon, token gear uses gear icon)"
- "Also, there's the tap icon as well. If a card has tap or keywords or any icon in its description replace it with our icons here. I know some runes are repsented as [C] there should be others too"
- "The simple ones" (which runes the filters and card details use)
- "and make sure the texts on the keywords are white, even in dark mode. they should still be readable"
- "Always just use white text for the keywords. Use the same color for light and dark mode. None of the colors for these icons should change"

**Read as** (by the orchestrator): each rune, the rainbow and each tag has one color set for light and dark. **One exception, *default, proposed*:** symbols with a single color (card types, Might, exhaust, plain any rune, energy circle) follow the text color, or they would vanish in one theme.

**Everything else here is *default, proposed*.**

## 2. Two states, never a mix
| | Without art (switch off, SYM-031) | With art (switch on, as shipped) |
|---|---|---|
| Domains in filters and chips | today's 10 px dot, today's gap | 20 or 18 px disc with a white symbol |
| Card types, Might, Power in filters and Card facts | nothing drawn, no empty space, no hidden words | icon beside the word |
| Energy | plain number, or `[1]` in card text | circled number, although the circle is our own CSS |
| Card text | the exact token, such as `[T]` | icon with a hidden word |

- One switch turns all Riot icons on or off together. An unknown token always stays as its exact text.
- **Keyword tags don't depend on the switch** (H-1790, H-1791). So "looks like today" below means today plus tags.
- RJ decided on 2026-12-24 to release the icons once tested: "Let's get it ready for release once tested". The rule and its limits: section D of [[Card Symbols and Keyword Tags]] (SYM-030 to SYM-035).

## 3. Every place
Sizes are the same at 1440 and 390; only the wrapping differs. "Icon" columns apply with art.

### Changes
| Place and file | 1440 | 390 | Icon, gap |
|---|---|---|---|
| **Domain options**, `shared/search/card-search-bar.html`, `card-filters-sheet.html`, `domain-swatch.ts` | Menu row: checkbox, disc, name, count. Row stays 44 px | Pill in the Filters sheet: check mark, disc, name. Stays 44 px; pills wrap to more rows | 20 px, 8 px gap |
| **Type options**, same files | Menu row: checkbox, icon, name, count | Pill: check mark, icon, name | 20 px, 8 px |
| **Domain and Type chips**, `card-search-bar.html`, `shared/search/card-search.ts` | Icon before the text; row wraps as today | Row scrolls sideways as today | 18 px, 4 px |
| **Fits chip** ("Fits: Fury, Calm") | One disc per domain in the listed order, then the text | Same, never wraps inside | 18 px, 4 px between |
| **Might and Power chips** ("Might 5", "Power 1–2") | Might icon; the plain one-color any-rune icon for Power | Same | 18 px, 4 px |
| **Card facts**, `shared/card-facts/card-facts.ts`, `card-facts-section.ts` | Icon before each value, section 5 | Same; lines wrap between values | 18 px, 4 px |
| **Rules text**, `card-facts-section.ts` (`.rules`) | Tags and icons in the text, section 6 | Same | 1.2em |
| **Reminders**, `shared/collection/keyword-list.ts` (`.definition`) | Same pieces as rules text | Same | 1.2em |

Also add every slot, tag end and joined tag to `/styleguide`.

The filters appear in the Collection, Wishlist, deck editor, and the add-cards dialogs, trades included (`shared/add-cards/add-cards-body.ts`). Card facts and rules text appear in:
- Collection card dialog, also for a friend's cards (`shared/collection/card-dialog.ts`)
- Wishlist details (`shared/wishlist/wishlist-details.ts`), a friend's Wishlist (`pages/friend/friend-wishlist.ts`)
- Deck detail card dialog and side panel (`shared/deck-detail/deck-card-content.ts`); deck editor card sheet (`shared/deck-editor/editor-sheets.ts`), which has no Keywords section

### Stays as is
| Place and file | Why |
|---|---|
| Filter buttons and headings (Domain, Type, Cost, Might) | They name a group; an icon would add noise |
| Energy, Power and Might number buttons (36 px, 44 px on touch) | No room; the heading says what the number is |
| Energy chip ("Energy 2–4") | Its symbol is the number itself, and a range doesn't fit a circle |
| Keywords filter options and chips | [[Brief H-1790 Keyword Tags]]: a tag means text, not a control |
| "Card type as printed", Champion Unit, Signature, Preview | Riot's raw text and yes/no values |
| "Token", "No domain", "Unknown" options and chips | No symbol of their own |
| Deck card tile type line, `shared/deck-detail/deck-card-tile.ts`; `shared/deck/card-tile.ts` | Small grey line in a dense grid; the art beside it already shows the symbols |
| Collection and Wishlist tiles, deck rows, trades lists, scan | They show no domain, type or stat |
| Deck stats (`shared/deck-stats/`), also on the home page | Its patterns already work without color; [[Your Decks Ownership View]] OWN-136 (a) stays |
| Deck checks and notices (`core/legality/rules.ts`), import labels | Sentences; the words are enough |
| Image alt text, page titles, search field and results | Search reads the original text with its tokens |

## 4. Filters and chips
- Icon and name are centered on each other. The icon never shrinks and has no hidden word: the name is right there. Accessible names stay the same ("Remove filter: Fury").
- **Menu, with art:** options without an icon keep a 20 px blank so names line up. **Sheet pills, with art:** no blank, because an off-center word looks wrong in a pill. Without art, both keep today's spacing.
- **Selected pill:** type icons take the label color. The disc keeps its own colors, without a ring (section 7).
- 200% text: sizes in `rem`, so icons grow with the name. Names may wrap; the icon stays beside the first line.

## 5. Card facts
With art, icons in brackets:
```text
Card Type: [champion] Champion Unit
Domain: [fury] Fury, [calm] Calm
Energy: (5) | Power: 1 [calm] Calm
Might: [might] 5
```
- Two domains in Power: `Power: 1 [fury] Fury / [calm] Calm`, matching today's words.
- **Token cards:** `Card Type: [unit] Token`. The icon comes from the card's stored `type` (`unit`, `gear`, `battlefield`), which the component doesn't receive today. Buff, Empowered and XP Tracker have an empty `type`: the word alone.
- An icon and its name never split across lines. Lines wrap at the comma, slash or `|`. The icon may not make the 21 px line taller.
- The energy number is drawn (section 6, Alignment) with a hidden "5" beside it, so it is read and copied once, as today. All icons here sit beside a word or label and are silent. Copied text is the same as today.

## 6. Rules text and reminders
**This changes [[Brief H-1790 Keyword Tags]]**, which says "no arrow end" and "not here: rules text". Labels in the Keywords section keep the plain end. Rules text gets the pointed end because Riot's text has a mark for it, `[>]`. Without the point we would have to print that mark or drop it silently.

### Line rhythm
- 14 px text: lines are 21 px, or 24.5 px in a text with at least one tag (`line-height` 1.5 or 1.75). The whole text uses one value, so lines are evenly spaced.
- Everything is in `em`, so 200% text keeps the same rhythm. Line breaks from the card stay.
- Symbols with nothing between them (`[1][C]`) stay on one line. A period, comma, colon or bracket right after a symbol or tag stays with it. Other wrapping is at the text's own spaces.
- A tag is one unbroken piece. The longest fits a 390 px screen at 200% text. No sideways scroll.

### Alignment (RJ asked for this, 2026-12-24)
Applies to every symbol: Card facts, card text, inside tags, filters and chips. Everything lines up on one **middle line: half the height of the capital letters**, so it holds in every system font.
```css
.symbol { --h: 1.2; height: calc(var(--h) * 1em); width: auto;            /* card text; 1.286 in Card facts (18 px at 14 px text); 1.14 inside a tag */
  vertical-align: calc(0.35em - var(--h) * 0.5em);                        /* fallback for browsers without cap */
  vertical-align: calc(0.5cap - var(--h) * 0.5em); }
.tag { display: inline-block; line-height: 0; font-size: 0.95em; vertical-align: 0.0263cap; }
.tag::before { content: ''; display: inline-block; height: 1.5em; vertical-align: calc(0.5cap - 0.75em); }  /* sets the tag's height */
```
- **Same height, same middle line:** the energy circle, runes, tap, Might and any rune beside each other have equal boxes. Each box fits the symbol's visible edges, so nothing sits off-center in empty space. Its width follows the shape. Exception (SYM-026): inside a tag Fury, Body and Order are drawn lower than the energy circle, in a box of the same size.
- **The number is drawn with the circle,** in one SVG: a digit shape centered by its visible edges, both ways, not typed text. One digit is 13 of the circle's 24 units high; two digits are smaller, 15.4 units wide at most, in a circle of the same size. The shapes come from Archivo 700, the app's headline font (free OFL license). They aren't Riot art.
- **Gaps:** 0.16em between neighboring symbols; the text's own space between a symbol and a word; 0.08em to a bracket or punctuation mark that touches it.
- **Measured on the mockup, not in the app** (by the orchestrator, in a browser at 390 px, 2026-12-24): 44 energy circles, 0 to 12, digits 0 px off center both ways; neighboring symbols have the same height and center, with a 2.4 px gap everywhere; at most 0.01 px off the middle of the capital letters. At 200% text the same, with a 4.8 px gap and nothing wider than the page. The app needs its own test (section 9).
- **Filter options and chips** use fixed sizes instead of `--h`: `--symbol-size-option` (20 px) and `--symbol-size-line` (18 px), on the same middle line.
- **No flex centering beside text:** it centers on the font's line box, not on the letters, and is off by about 1 px in some fonts.

### Pieces
| Token | With art | Hidden word |
|---|---|---|
| `[S]`, `[M]` | Might icon, text color | Might |
| `[T]`, `[E]` | exhaust icon, text color | exhaust |
| `[C]` on a one-domain card; `[R]` `[G]` `[B]` `[O]` `[P]` `[Y]` | that rune as the round disc, the same as in the filters | 1 Fury Power |
| `[C]` on a two-domain card; `[A]` | any-rune icon, rainbow | 1 Power of any domain |
| `[0]` to `[12]` | circle in text color, number in the surface color | 2 energy |

- **Energy circle:** always round, also with two digits. The whole drawing is hidden from screen readers; the hidden word is what is read and copied.
- **Costs inside a tag** (directly after Equip, Empower, Repeat, Flow): 0.3em after the keyword, one color, white in both themes. The any rune is the plain version. The energy circle is white with its number in the tag's fill. Without art, the raw token sits in the same place in white: `Equip [C]`.
- After Add, or after a dash (`[Equip] — [A]`), costs stay outside the tag, in color.
- **Why round runes in text:** without a disc, Fury (2.90), Mind (2.61) and Chaos (1.88) are too faint on the dark dialog in their one color. All six use the disc, so runes in a text look alike. On cards, runes in text have no disc.

### Tag ends
```css
.end   { padding-right: 1.2em;
  clip-path: polygon(0.5em 0, calc(100% - 0.7em) 0, 100% 50%, calc(100% - 0.7em) 100%, 0 100%); }
.joined { margin-right: calc(-0.7em + 2px); }   /* on the first tag, so a wrapped second tag starts at the text edge */
.after { padding-left: 1.2em; }                 /* second tag */
```
- **Joined tags (`[>>]`):** the second tag's left edge is a notch that follows the first tag's point, with a 2 px gap. The gap matters: Empowered and Deathknell have the same color. In the clip shape, the left side becomes `0 0`, `0.7em 50%`, `0 100%`.
- The data has both `[Empowered][>][>>][Deathknell][>]` and `[Level 6][>] [>>][Reaction][>]`. Both look the same: ignore the space for layout.
- If the pair doesn't fit on one line, the second tag moves down whole and keeps its notch.

## 7. Color and contrast
Icons need 3:1, text 4.5:1. All figures are computed.

### Discs: the card's own colors
All six as printed, with a white symbol, the same in both themes and in every place (section 10).

| Domain | Disc | White on disc | Light: surface / raised / accent | Dark: surface / dialog / option / accent |
|---|---|---|---|---|
| Fury | `#df1620` | 4.91 | 4.91 / 4.18 / 1.11 | 3.29 / 2.90 / 2.31 / 1.97 |
| Calm | `#488c38` | 4.13 | 4.13 / 3.51 / 1.33 | 3.92 / 3.45 / 2.74 / 1.66 |
| Mind | `#0f6fa6` | 5.46 | 5.46 / 4.64 / 1.00 | 2.96 / 2.61 / 2.08 / 2.19 |
| Body | `#e87600` | **2.99** | 2.99 / 2.54 / 1.83 | 5.41 / 4.77 / 3.79 / 1.20 |
| Chaos | `#6a4094` | 7.57 | 7.57 / 6.43 / 1.38 | 2.14 / 1.88 / 1.50 / 3.04 |
| Order | `#d2b400` | **2.05** | 2.05 / 1.74 / 2.68 | 7.91 / 6.97 / 5.54 / 1.22 |

- **Below 3:1, kept on purpose:** the white symbol on Order (2.05) and Body (2.99). In filters and Card facts the name is beside it. In card text there is only a hidden word, so someone who sees poorly but uses no screen reader has just the icon.
- **No ring, in either theme.** On the dark dialog the edges of the Chaos (1.88), Mind (2.61) and Fury (2.90) discs are faint, but their white symbol is clear. A ring only in dark mode would change the icon between themes.
- **On a selected (accent) option** the disc edge can disappear (Mind on the light accent is 1.00). The name is beside it.

### Any-rune rainbow: the card's own colors
| Stop | Color | Light: surface / raised | Dark: surface / dialog |
|---|---|---|---|
| Red | `#e5362c` | 4.29 / 3.65 | 3.77 / 3.33 |
| Orange | `#ec6812` | 3.20 / **2.72** | 5.05 / 4.45 |
| Yellow | `#e4bf00` | **1.79 / 1.52** | 9.05 / 7.98 |
| Green | `#22ac39` | **2.99 / 2.54** | 5.42 / 4.77 |
| Blue | `#056fb8` | 5.29 / 4.49 | 3.06 / **2.70** |

One version for both themes. The yellow part is faint on white, and the blue part slightly faint on the dark dialog; the other parts carry the shape. Also kept on purpose.

### The rest
- Types, Might, exhaust, plain any rune, energy circle: text color, at least 9.40 on plain surfaces; label color on a selected option.
- Tags and costs inside them: white on the four fills in [[Brief H-1790 Keyword Tags]], the same in both themes.

## 8. Tokens and accessibility
- **New tokens** in `web/src/styles.scss`: `--rune-disc-fury` and the other five (same in both themes), `--rune-disc-mark` (`#ffffff`), `--rune-any-1` to `--rune-any-5` (the rainbow, same in both themes), `--symbol-size-option` (1.25rem), `--symbol-size-line` (1.125rem). No icon uses `--chart-*`; those values stay for the dot and the charts.
- **Hidden words are part of the line**, using the existing `sr-zero` pattern. The plain `visually-hidden` class is taken out of the line, which can add line breaks to copied text.
- Words don't run together. `[1][C]` reads and copies as "1 energy, 1 Chaos Power". Joined tags have a hidden space between them. Tags copy as their word, without brackets.
- **Forced colors:** icons and runes use `CanvasText`; discs drop their fill and keep the symbol; the energy circle becomes an outline with a `CanvasText` number. Tags are bordered boxes with no clip shape, and joined tags lose the negative margin so borders don't overlap. On a selected option, icons follow the label color.
- **Reduced motion:** nothing here moves. No fade-in, and no layout shift when a dialog opens.
- **Focus:** icons and tags are not focusable and have no role or tooltip. Tab order and focus rings stay as they are.

## 9. Specs first, then acceptance
The requirements are in [[Card Symbols and Keyword Tags]] (SPEC-022).

H-1795 updates: [[Card Search and Filters]] SEARCH-054 and SEARCH-056 (no symbols, 10 px dot, blank space), [[Your Decks Ownership View]] OWN-014a, [[Keyword Explanations]] KW-050 and KW-058 (tokens shown verbatim), and [[Design Direction]] ("Riot's domain symbols" under not copied).

Check at 1440 and 390, light and dark.

**H-1791, tags**
- [ ] Honeyfruit and Baccai Witherclaw: pointed and joined tags, no `[>]` or `[>>]` visible, a 2 px gap between joined tags.
- [ ] Blighted Battleaxe: `[1][C]` is inside the Equip tag in white; in the reminder after it, outside a tag. Akali, Brash: `[1][A]` is outside the Add tag.
- [ ] Every line in one text is equally tall (24.5 px with tags, 21 px without), also at 200% text. 390 px at 200%: no sideways scroll, no clipped word.

**H-1792 to H-1794, switch off**
- [ ] Filters, chips and Card facts match a screenshot from before, pixel for pixel. Card text differs only by tags.
- [ ] No hidden word, empty space or extra accessible name.

**H-1792 to H-1794, switch on**
- [ ] Every place in "Changes" shows its icon at the size and gap given; every place in "Stays as is" is unchanged.
- [ ] Measured: white symbols on the Fury, Calm, Mind and Chaos discs at least 3:1. Order, Body and the rainbow have exactly the colors in section 7 and are not a failure. Every rune, rainbow and tag has the same color in light and dark; numbers in energy circles at least 4.5:1.
- [ ] `Card Type: Token` shows the unit icon on Bird, the gear icon on Gold, and none on Buff.
- [ ] Copying Reckless Innovator's text gives "1 energy, 1 Chaos Power" once, with no extra line breaks. A screen reader reads the same.
- [ ] **Alignment, measured in a browser** at 390 px, at 100% and 200% text, in Card facts, card text and inside a tag, for 0 to 12: the digits' center is within 0.5 px of the circle's, both ways; the circle and the symbols beside it have the same height and the same vertical center within 0.5 px, and that center is within 0.5 px of the middle of the capital letters; gaps between neighboring symbols differ by at most 0.5 px. Exception: inside a tag Fury, Body and Order are lower than the circle (SYM-026).
- [ ] Forced colors: every icon, number and tag is visible. Tab order is the same as before.
- [ ] An unknown token such as `[Q]` shows as `[Q]`.

## 10. Questions for RJ
**Answered 2026-12-24.** The orchestrator asked: "Go with this look and my four picks?" RJ, relayed, verbatim: "Everything looks great. Let's fix the spacing for the energy costs tho as they look a little misaligned with the number inside and with the rest of the icons". Read as yes to all four: the card's own colors for runes and rainbow; keyword tags may go live before Riot answers (since then the icons may too); tag letters in normal case; Deck stats unchanged.

The colors keep to RJ's earlier words: "None of the colors for these icons should change" and "perfect 1:1 copies". Darker shades for Order, Body and the rainbow were offered and not chosen. Nothing here is open.
