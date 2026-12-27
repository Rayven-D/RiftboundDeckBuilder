---
tags: [ui, brief]
board: H-1790
status: look approved by RJ 2026-12-24; H-1795 (specs) runs beside the build, done before the merge
updated: 2026-12-24
---
# Brief H-1790: Keyword tags

> Design only; `builder` writes the code. **Looked at:** the code named below and the sample's tag CSS. The app was not opened. Contrast is computed from the hex values. Color groups and policy: [[Riot Card Design Elements 2026-12-24]].

**Icons (runes, card types, Might, Power) are separate work: RJ chose exact SVG copies, released once tested (2026-12-24).** The domain dots and all icon-free labels stay as they are.

## What RJ said
2026-12-24, relayed by the orchestrator, verbatim: "I also like the coloring for the keywords too". Later that day, verbatim: "and make sure the texts on the keywords are white, even in dark mode. they should still be readable". Then, about the shades below, verbatim: "Always just use white text for the keywords. Use the same color for light and dark mode. None of the colors for these icons should change". **So: white text on all four colors, and the same four shades in both themes.** The orchestrator reads this as: keyword tags in four colors, from a small hand-kept keyword-to-color list. **Everything else here is *default, proposed*.** The tag is our own CSS shape, font and shades, not a copy of Riot's.

## 1. Where tags go
One component changes: `web/src/app/shared/collection/keyword-list.ts`. Its outlined chip becomes a colored tag in every place that uses it:
- Collection card dialog
- Wishlist details
- Card details on a friend's Wishlist
- Deck detail card dialog and panel, your own decks and other decks

**Not here:** the deck editor's card sheet (it has no Keywords section), rules text ([[Brief H-1791 Card Symbols]]), card tiles, deck rows.

**Keywords filter group: no tags, in options or chips.** The tag shape means "text, not a control" (KW-055). Four fills would compete with the accent that marks a selected option, and a long list in four colors is harder to scan. Every `keywords` list in `data/cards.json` is empty today, so there is nothing to show there yet either.

## 2. Shape and size
```css
.tag {
  --slant: 0.5em;
  display: inline-block; box-sizing: border-box; max-width: 100%;
  margin-bottom: var(--space-1); padding: 2px 0.95em;
  font-size: var(--font-size-sm); font-weight: 700; line-height: 1.4;
  white-space: nowrap;
  background: var(--kw-other); color: var(--kw-text);
  clip-path: polygon(var(--slant) 0, 100% 0, calc(100% - var(--slant)) 100%, 0 100%);
}
@media (forced-colors: active) { .tag { clip-path: none; border: 1px solid CanvasText; } }
```
- Same size at desktop and phone: 14 px text, about 24 px high. The gaps stay: `--space-1` to the reminder, `--space-3` between rows.
- App font, spelling as printed. No capitals, no slanted letters, no arrow end (rules text gets one: [[Brief H-1791 Card Symbols]]).
- Values stay inside the tag: `Shield 3`, `Level 3, 6`. A value never changes the color.
- A tag is one unbroken piece, as in [[Brief H-1791 Card Symbols]] section 6: the longest fits a 390 px screen at 200% text, and there is no sideways scroll. It is never cut or shortened. (Changed 2026-12-25, H-1746: this said a long name wraps inside the tag; the build keeps it on one line.)

## 3. Colors
Color comes from `keywordId` (already lower-case, value removed). **A keyword that is not in the list is grey.** Add the four fills and one shared `--kw-text: #ffffff` to `web/src/styles.scss`, the same in both themes.

| Fill token | `keywordId` | Fill, both themes | White text | On dark dialog `#262b31` | On white |
|---|---|---|---|---|---|
| `--kw-timing` | accelerate, action, ambush, deploy, flow, hidden, legion, quick-draw, reaction, repeat, show off | `#0b836b` | 4.69 | 3.04 | 4.69 |
| `--kw-combat` | assault, backline, disarm, shield, tank | `#ce3b74` | 4.66 | 3.06 | 4.66 |
| `--kw-ongoing` | deathknell, deflect, empowered, ganking, hunt, level, temporary | `#697d00` | 4.63 | 3.08 | 4.63 |
| `--kw-other` | add, buff, burn, empower, equip, mighty, predict, stun, unique, vision, weaponmaster, anything else | `#6d7580` | 4.66 | 3.06 | 4.66 |

- **One set for both themes** (RJ, quoted above; the four values are computed). The text is `#ffffff` in both. Every fill is dark enough for white text (4.5:1) and light enough to stand out from
  the dark dialog (3:1), so **no lighter edge is needed**. There is almost no room either way: don't adjust a fill without recomputing.
- The dark dialog is the lightest dark surface a tag sits on. The other dark surfaces give 3.45 or more.
- **Yellow-green against green:** the two stay clearly apart in normal vision (color difference 31, where 10 is easy to see), and in simulated red-blind (32)
  and green-blind (45) vision. In simulated blue-blind vision, which is rare, they are closer (15).
- **Weakest pairs in simulated color blindness:** magenta and grey (8, red-blind), magenta and green (8, green-blind), yellow-green and grey (8, blue-blind). Color is never the only signal:
  the word carries the meaning.
- The yellow-green is darker and more olive than the printed lime. White on a brighter lime can't reach 4.5:1.

## 4. Accessibility
- Tags stay text: not focusable, no role, no tooltip. A screen reader reads the keyword, then its reminder, as today. The color group is not announced.
- Forced colors: the tag becomes a bordered box.
- The text sits in the vertical middle of its tag, by the height of the capital letters: the `.tag` rule under "Alignment" in [[Brief H-1791 Card Symbols]].
- Motion: none, so nothing changes under reduced motion.
- 200% text at 390 px: the slant and side padding grow with the text. Nothing is cut and the page does not scroll sideways.

## 5. Change first (`spec-writer`)
The requirements are in [[Card Symbols and Keyword Tags]] (SYM-040 to SYM-043).

- [[Keyword Explanations]] KW-050: the chip becomes a colored tag; add the four groups and the grey fallback.
- [[Current State]] says "no curated alias or date tables". The keyword color list is a small exception and needs writing down.

## 6. Acceptance
- [ ] 1440 and 390, light and dark: Hidden, Shield 3, Deflect and Stun show the four groups in the values above.
- [ ] A keyword missing from the list is grey.
- [ ] Every host in section 1 shows the same tag. The Keywords filter looks as before.
- [ ] Measured tag text is at least 4.5:1 in both themes.
- [ ] Forced colors: every tag has a border and readable text.
- [ ] 390 px at 200% text: every tag stays in one piece and fits; no sideways page scroll.
- [ ] Tags are not in the Tab order, and the reading order is unchanged.

## 7. Questions for RJ
1. ~~Are the new, darker shades right?~~ Answered 2026-12-24: white text always, the same color in both themes. The orchestrator reads this as these four shades.
2. ~~Letter style?~~ Answered 2026-12-24: the app's font, normal case. The orchestrator asked "Go with this look and my four picks?" RJ, relayed, verbatim: "Everything looks great. Let's fix the spacing for the energy costs tho as they look a little misaligned with the number inside and with the rest of the icons".
