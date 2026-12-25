---
tags: [ui, brief]
board: H-1790
status: waiting for RJ's look at the sample; nothing is built until RJ has seen it
updated: 2026-12-24
---
# Brief H-1790: Keyword tags

> Design only; `builder` writes the code. **Looked at:** the code named below and the sample's tag CSS. The app was not opened. Contrast is computed from the hex values. Color groups and policy: [[Riot Card Design Elements 2026-12-24]].

**Icons (runes, card types, Might, Power) are separate work: RJ chose exact SVG copies, not released until Riot says yes (2026-12-24).** The domain dots and all icon-free labels stay as they are.

## What RJ said
2026-12-24, relayed by the orchestrator, verbatim: "I also like the coloring for the keywords too". The orchestrator reads this as: keyword tags in four colors, from a small hand-kept keyword-to-color list. **Everything else here is *default, proposed*.** The tag is our own CSS shape, font and shades, not a copy of Riot's.

## 1. Where tags go
One component changes: `web/src/app/shared/collection/keyword-list.ts`. Its outlined chip becomes a colored tag in every place that uses it:
- Collection card dialog
- Wishlist details
- Card details on a friend's Wishlist
- Deck detail card dialog and panel, your own decks and other decks

**Not here:** the deck editor's card sheet (it has no Keywords section), rules text, card tiles, deck rows.

**Keywords filter group: no tags, in options or chips.** The tag shape means "text, not a control" (KW-055). Four fills would compete with the accent that marks a selected option, and a long list in four colors is harder to scan. Every `keywords` list in `data/cards.json` is empty today, so there is nothing to show there yet either.

## 2. Shape and size
```css
.tag {
  --slant: 0.5em;
  display: inline-block; box-sizing: border-box; max-width: 100%;
  margin-bottom: var(--space-1); padding: 2px 0.95em;
  font-size: var(--font-size-sm); font-weight: 700; line-height: 1.4;
  overflow-wrap: anywhere;
  background: var(--kw-other); color: var(--kw-other-text);
  clip-path: polygon(var(--slant) 0, 100% 0, calc(100% - var(--slant)) 100%, 0 100%);
}
@media (forced-colors: active) { .tag { clip-path: none; border: 1px solid CanvasText; } }
```
- Same size at desktop and phone: 14 px text, about 24 px high. The gaps stay: `--space-1` to the reminder, `--space-3` between rows.
- App font, spelling as printed. No capitals, no slanted letters, no arrow end.
- Values stay inside the tag: `Shield 3`, `Level 3, 6`. A value never changes the color.
- A long name wraps inside the tag. It is never cut or shortened.

## 3. Colors
Color comes from `keywordId` (already lower-case, value removed). **A keyword that is not in the list is grey.** Add the four fills and a `-text` token for each to `web/src/styles.scss`, in both themes.

| Fill token | `keywordId` | Light fill / text | Contrast | Dark fill / text | Contrast |
|---|---|---|---|---|---|
| `--kw-timing` | accelerate, action, ambush, deploy, flow, hidden, legion, quick-draw, reaction, repeat, show off | `#0f6b5a` / `#ffffff` | 6.42 | `#2fb39a` / `#14181c` | 6.83 |
| `--kw-combat` | assault, backline, disarm, shield, tank | `#b82e63` / `#ffffff` | 5.82 | `#ee7fa8` / `#14181c` | 7.00 |
| `--kw-ongoing` | deathknell, deflect, empowered, ganking, hunt, level, temporary | `#a3c334` / `#14181c` | 8.85 | `#a3c334` / `#14181c` | 8.85 |
| `--kw-other` | add, buff, burn, empower, equip, mighty, predict, stun, unique, vision, weaponmaster, anything else | `#5f6770` / `#ffffff` | 5.74 | `#a9b2bc` / `#14181c` | 8.31 |

Text sits on the tag's own fill, so its contrast is the same in every host. The lime shape is faint on white (2.02), but the word reads at 8.85 and carries the meaning. Color is never the only signal.

## 4. Accessibility
- Tags stay text: not focusable, no role, no tooltip. A screen reader reads the keyword, then its reminder, as today. The color group is not announced.
- Forced colors: the tag becomes a bordered box.
- Motion: none, so nothing changes under reduced motion.
- 200% text at 390 px: the slant and side padding grow with the text. Nothing is cut and the page does not scroll sideways.

## 5. Change first (`spec-writer`)
- [[Keyword Explanations]] KW-050: the chip becomes a colored tag; add the four groups and the grey fallback.
- [[Current State]] says "no curated alias or date tables". The keyword color list is a small exception and needs writing down.

## 6. Acceptance
- [ ] 1440 and 390, light and dark: Hidden, Shield 3, Deflect and Stun show the four groups in the values above.
- [ ] A keyword missing from the list is grey.
- [ ] Every host in section 1 shows the same tag. The Keywords filter looks as before.
- [ ] Measured tag text is at least 4.5:1 in both themes.
- [ ] Forced colors: every tag has a border and readable text.
- [ ] 390 px at 200% text: a long tag wraps inside its shape; no sideways page scroll.
- [ ] Tags are not in the Tab order, and the reading order is unchanged.

## 7. Questions for RJ
1. **Are these shades right?** (a) our own shades, tuned for both themes (recommended); (b) closer to the printed colors. White on Riot's printed lime is only 2.38, so lime keeps dark text either way.
2. **Letter style?** (a) app font, normal case (recommended, easier to read); (b) capitals, closer to the card.
