---
archived: true
archived_on: 2026-12-24
reason: finished UI brief or review, built
tags: [ui, critique, collection]
updated: 2026-12-01
---
# Critique H-685

Quick look at the H-188 Collection changes and the H-753 rail motion. Dev build, 5,000 generated sample set, 1440 and 390 wide, light theme. Screenshots: `.playwright-mcp/c1440.png`, `d1440.png`, `c390.png`, `d390.png`.

- **Dialog details line:** "GNA-001a · 2 copies" over "Generated 1 (GNA) · #001a" reads cleanly at 1440 (side-by-side) and 390 (bottom sheet). No issue.
- **Tile accessible name:** "Ashen Warden 1, GNA-001a, 2 copies, 2 in Generated Locked A" (name, printing, count, place). No issue.
- **Count line:** "12,502 copies of 1,667 cards" under the title at both widths. No issue.
- **"Not counted" line order:** not shown, it needs unresolved cards (fixture sample with `/api`). Not checked.
- **H-753 rail motion:** the bar slides 8 to 96 px in about 0.2 s (`--dur-med`), appears in place on first load; with reduced motion it jumps (duration about 0). Skeleton rows not seen (folders load too fast). Phones use the place dropdown, no rail. No issue.
- **Miss (H-778):** the 1440 rail has a 2 px overflow (234 vs 232) so a scrollbar shows with only 3 rows.
- Minor, not filed: the "Where your copies are" rows show "Generated Locked A > . GNA-001" with a leading dot after the folder link; 5 console errors are the missing `/api` proxy (services not running).
