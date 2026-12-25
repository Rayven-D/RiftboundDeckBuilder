---
archived: true
archived_on: 2026-12-24
reason: finished UI brief or review, built
tags: [ui, review, a11y]
date: 2026-12-01
board: H-730
spec: SPEC-005
status: done
---
# Critique H-730: Deck stats chart

Post-build review by `ui-engineer` of the uncommitted tree on `loop/board-2026-12-01-0906`, against [[Brief H-731 Deck Stats Chart]] and SPEC-005 OWN-129 to OWN-139. Looked at in Playwright on `/styleguide` ("Deck stats (H-730, fixture values)": `#sg-stats-open`, `#sg-stats-editor`) at 1440 (light) and 390 (dark and light). Real Deck detail was not looked at (no energy/might/domains in the test data yet). 1024 and 768 were not checked separately; the 48rem container switch is the only difference. Forced colors and reduced motion were checked in code only.

**Verdict: nothing blocks; one real bug (tab order on phone).** The chart reads well, patterns separate neighbours in both modes, and the keyboard and tooltip behaviour match the brief.

## Measured
- Tokens match brief §1. Recomputed from the live custom properties: Calm dark `#2fa866` on `#242a31` = 4.77, Order dark `#ab8c18` = 4.48, Fury dark `#e0554a` = 3.84, Fury dark on the tooltip `#2d343c` = 3.34, Unknown dark `#7b8692` = 3.91. All equal the brief to 0.01 and all are 3:1 or better.
- Patterns: the six read as intended at 32 px bars and in the 12 px swatches (Fury solid, Calm dots, Fury + Calm bands, No domain vertical stripes, Chaos crosshatch); the 1 px ink shadow shows the 2 px gap between segments, dark and light.
- Keyboard: one tab stop for the bars plus one for the stacked bar; focus opens the tooltip; ArrowRight and End move; Escape hides it while focus stays. Each column is named "Energy 2: 4 cards" and described by "Fury: 1 of 4 (25%). Calm: ...". The tooltip is `aria-hidden`, not a live region.
- Tooltip position: 1440, Energy 2 tip bottom 489 is above the column top 497; 390, Energy 1 tip left 12 and Energy 8+ tip right 367 of 390 (inside the viewport); on the stacked bar it opens above (bottom 590 vs bar top 600). The 150 ms close delay lets the pointer cross into it.
- Table: `aria-expanded` toggles with "Show as table" / "Hide table"; at 390 the wrapper is 309 px wide with 535 px of content, it is a focusable region, the first column stays at left 0 when scrolled, with an opaque surface background; the "All" row is 13 / 5 / 4 and matches the list. No page-level horizontal scroll at 390 (scrollWidth 375). Columns are 34 px wide at 390 (needs 24).
- Editor disclosure: the button is 48 px, `aria-expanded="false"`, and the summary "13 cards · Average might 2.2" shows (hidden below 30rem by design).

## A. Fix now
1. **Phone tab order is wrong.** DOM order in `deck-stats.html` is might, **distribution**, energy, but below 48rem the grid shows might, **energy**, distribution (`grid-template-areas` in `deck-stats.scss`). Tab goes to the stacked bar first and then to the energy bars, against the visual order (WCAG 2.4.3). Fix: put the `.part.energy` block before `.part.dist` in the template; the grid areas already place them correctly at 48rem and wider. Check: at 390, Tab goes energy bars, then stacked bar; at 1440 the visual order is unchanged.

## B. Suggestions (P2 or P3)
1. P3: stacked-bar active segment shows two rings at once (the `.is-active .seg` accent outline and the 44 px `:focus-visible` ring around the button). Keep the accent on hover and tap only, or drop the focus ring's `outline-offset: 0` so the two read as one.
2. P3: the stacked-bar tooltip covers the "Domain distribution" heading on phones. Acceptable (it is above the bar by design), but the 6 px arrow and the 44 px hit area put the tip about 10 px above the bar; consider opening it below the bar when the heading would be covered.
3. P3: no `scroll` or `resize` handling for an open tooltip (it is absolutely positioned inside `.body`); a rotate or resize while it is open leaves it misplaced until the next hover. Close it on `resize`.
4. P3: add one forced-colors and one reduced-motion screenshot to `deck-stats.e2e.ts` or the validation note; both are by code reading only here.
5. P3: at 390 the table's last two category headers (Chaos) are clipped by the scroll edge. This is expected, but a faint right-edge shadow or fade would show that more is there.
