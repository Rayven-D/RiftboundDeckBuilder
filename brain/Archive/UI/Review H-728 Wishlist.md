---
archived: true
archived_on: 2026-12-24
reason: finished UI brief or review, built
title: Review H-728 Wishlist
status: review
board: H-728
date: 2026-12-01
tags: [ui, review]
---

# Review H-728: Wishlist page against Brief H-708

Looked at the builder's Playwright captures (`page-*`, `details-*`, `add-*`, `tabbar-*`, light and dark) and the aria snapshots, and cross-checked the code. No live session, so hover, motion, keyboard order and measured contrast were not run; contrast uses the brief's measured token values (same tokens used).

## Verdict

| Width / theme | Verdict | Note |
|---|---|---|
| 1440 light / dark | Pass with fixes | Sidebar, ring, grid (4 cols), count, sort all as §3.1/§4.6. Fix F1, F3 |
| 768 light / dark | Pass with fixes | 4 cols, dialog with Previous/Next in the head. Fix F1 |
| 390 light / dark | Pass with fixes | 2 cols, icon-only Add, sheet chrome and step bar right. Fix F1, F2 |
| Tab bar 390 / 320 | Pass | Five equal cells, no ellipsis, filled active icon, avatar centred |
| Add cards 1440 / 768 / 390 | Pass with fixes | Fix F2 |

## Bugs and brief mismatches

| # | What / where | Brief / WISH | Fix | Severity |
|---|---|---|---|---|
| F1 | "Needed for" rows in details show a stray leading dot on the right: "Generated Open ........ · needs 1" (`wishlist-details.ts` row-end, `· needs {{ d.needs }}`). The dot is a separator that has lost its left neighbour; the link's accessible name reads "Generated Open · needs 1" (fine) | §4.3 ("needs 2" right, tabular) | Drop the dot from the visible right-hand text ("needs 1"); keep the dot (or comma) only in the accessible name | should-fix |
| F2 | Add cards sheet at 390: a blank band sits between the title row and the search bar, and the search placeholder is clipped ("Search cards by nam") | §3.5, H-698 chrome | Remove the empty slot above the search (reserved filter/chips row with nothing in it?) and shorten the placeholder or let it ellipsise, e.g. "Search cards" in add mode | should-fix |
| F3 | 1440 sidebar: content is cut at the sidebar's bottom edge mid-section ("You own" heading is the last thing visible) with no visible scroll cue | §4.6 | Acceptable as is (it scrolls on its own); optional: a faint bottom fade or visible scrollbar. Check the sidebar is keyboard-scrollable (tabindex or focusable content inside) | nice |
| F4 | Tile "Needed for" chip truncates to "Needed for Generated ..." at all widths. Expected with the long test deck name; tooltip and accessible name carry it | §3.3 | Keep. Confirm `title` is set with the full deck name (WISH-060) | nice (verify) |

No other mismatches found: tile text and order, "Want 1" at 1, chip absent with no gap, delete icon replacing minus at 1, Want 99 shown, Printing help text, count line, Sort, skip link, `complementary "Card details"`, `aria-current` on the selected tile, dialog titled by the card name.

## Builder's departures

All approved by RJ 2026-12-01 (H-745: "i revewed the ui and i liked all the changes").

1. Native `<select>` Printing at every width: **keep**. It is 44 px, matches the Sort control look in the shots, and avoids a second select implementation. Update brief §4.2 to say so.
2. Bookmark icon on the desktop Wishlist tab only, other tabs bare: **change (should-fix)**. The shot shows the one icon making Wishlist look different from its neighbours, and it is not a state signal on the inactive tab. Either keep the spec (WISH-002) and accept the inconsistency until all tabs get icons, or, better, ask spec-writer to drop the desktop icon. Recommendation: remove the desktop icon (RJ to confirm, because WISH-002 says both bars). Until then it is spec-compliant, so low risk.
3. All tiles in the tab order: **keep**. Seven to a few hundred tiles is long to Tab through, but the skip link and `[` / `]` cover it; revisit with a roving stop only if RJ finds it tiresome. Nice.
4. `playing_cards` icon on the chip: **keep**. Reads as "deck" and matches the Decks tab icon.
5. "Added X." as a visually hidden polite region: **keep**. It is what §3.5 specifies (no toast). Make sure the text changes each time even for the same card (otherwise a second Add of the same card is not announced): should-fix to verify.

## Accessibility

- **Contrast:** same tokens as the brief's measured values (chip text, outline, ring, danger). The muted "Want n" and help text use `--color-text-muted`; no new colours. Dark shots read fine; sheet "Previous" is correctly dimmed when disabled (it is still text plus chevron).
- **Targets:** tab cells, stepper, select, Close, Add all look at or above 44 px in the shots (Add buttons measure about 44 high at 390).
- **Names:** tile names match §3.2 ("Iron Current 49, GNA-049a, want 3, needed for Generated Open"). Stepper plus button is named "Want one more" and minus "Remove … from wishlist"; both fine.
- **Focus:** the 1440 snapshot order is title, Add cards, search, sort, filters, tiles, Skip link, sidebar: as §9. The Skip link is the sole route past 7+ tiles; fine.
- **Live regions:** two polite `status` elements on the page (hidden status plus the count line), plus the Want value's `aria-live` in the stepper, plus the Add dialog's status. Watch for double announcement on a stepper press (value and count line both change). Should-fix to verify with a screen reader or a 5-second test: the count line should speak the changed total only once.
- **Dialog / sheet:** both expose `dialog "<card name>"`; good.
- **Not checked from stills:** reduced motion, forced colors, hover lift, `[` and `]`, focus ring on selected tile.
