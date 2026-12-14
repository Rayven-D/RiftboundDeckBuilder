---
tags: [loop, validation, ui, redesign]
date: 2026-12-04
branch: claude/redesign-b-workspace-e9224f
head: fccdcd3
archived: true
archived_on: 2026-12-13
---
# Validation: Redesign B, after round 6

2026-12-04 · Redesign B round 6 (exploration branch, no board items, no ledger line) · **FAIL** · checks: unit, build, lint,
e2e, RB / RM / RP Accept checks, RJ regressions, basics · failures: 25 e2e specs, RP-08, RP-06 (at 390), 3 controls off
the 10px corner.

Lessons applied: L-002 (no `NG0` or unhandled errors in the unit output: 0 found), L-008 (every number below comes from a
probe I ran; the probe scripts were throwaway Playwright scripts, run against http://localhost:4202). L-001, L-003,
L-004, L-007, L-009 do not apply (no spec or board change).

Method: Playwright (Chromium) against the running dev server, Guest with Small test data, clicking through the app
(no reloads). Viewports 1440x900, 1024x768, 768x1024 (touch emulation, so `pointer: coarse`) and 390x844 (touch),
dark and light. Screenshots: `G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B-validation/`.

## Suites

| Check | Result |
|---|---|
| `npm test -- --watch=false` | PASS, 147 files, 2173 tests, no `NG0` codes |
| `npm run build` | PASS |
| `npm run lint` | PASS ("All files pass linting.") |
| `npm run e2e` (own server on 4311, 4202 untouched) | **FAIL, 142 passed, 25 failed, 1 skipped (168)** |

### e2e failures (all 25)
Only `card-sheet.e2e.ts` and `wishlist.e2e.ts` were touched on this branch (`git diff dev...HEAD --stat -- web/e2e`); the
others still assert the pre-redesign layout.

| Spec | Failing | Cause |
|---|---|---|
| `fade-click.e2e.ts` | 12 | 10 with `strict mode violation: locator('.theme-toggle') resolved to 2 elements` (sidebar toggle plus phone-header toggle are both in the DOM). 2 (AC 87, 1440 and 375) "a tile or row under one of the centres after the switch" > 0 expected; not diagnosed. |
| `motion.e2e.ts` | 5 | check 1 (1440 and 375): Card / List now starts `::view-transition-old/new(site-header)` UA fades, the test expects `[]` (RM-08 gives the header group its own named animation). check 4 and check 18 (theme toggle): the same `.theme-toggle` strict-mode error. check 18 (Card / List, reduced motion): `document.getAnimations().length` is 1, not 0. The one animation is `section-nav-fade`, the scroll-driven mask from RB-09 (it moves nothing; a time-based animation count of 0 holds). |
| `redesign-h788.e2e.ts` | 5 | R-01 x=32 vs 272 (the sidebar shifts content, 2 specs); OWN-159 dialog title weight 700 vs 800 expected; R-06 (1440 light and dark) cannot find `header nav` link "Collection" (nav is now the sidebar). |
| `redesign-h789.e2e.ts` | 1 | R-03 phone Collection: a layout assertion differs (the switcher heading row); not diagnosed. |
| `card-sheet.e2e.ts` | 2 | AC 1: sheet top corners expect `8px`, get `20px` (round 2 chose 20px). AC 20: dialog centre is 2.5 px off `720 - 7.5` (the sidebar shifts the viewport centre). |
| `wishlist.e2e.ts` | 1 | AC 14: 6 columns expected at 1440, 4 found (the sidebar takes 240px). |

Verdict on the e2e failures: test debt from rounds 1 to 6 plus a few intended changes (corners, columns, x offset), not
regressions in what RJ asked for. They still fail the suite; suggested fix: update the selectors (`.theme-toggle` ->
scope to `.sidebar-tools` or `.header-actions`), expectations (x=272, 4 columns, 20px, 700) and let the reduced-motion
animation count ignore `ScrollTimeline` animations. Two specs (fade-click AC 87, redesign-h789 R-03) need a look at the
cause.

## RB / RM / RP Accept checks (live, Playwright)

| ID | Result | Evidence |
|---|---|---|
| RB-01 | PASS | 1024x768, nothing stored: sidebar 68 px, Collection 4 tiles across, deck section links (Legend...Sideboard) all fit (scrollWidth = clientWidth 654) and the view toggle sits beside them. Expanding at 1024 stores `expanded` and gives 240 px; collapsing at 1440 stores `collapsed` (68 px). Light: same. |
| RB-02 | PASS | 1440 expanded: row 1 search 272-855 plus chips 863-1398, row 2 Lock/Filters at 272, Sort ends 1398 (content edges 272 and 1398). Collapsed: one row, 100-1398. 1024: rows end at 100 and 982 (content edges). |
| RB-03 | PASS | Hover on the theme toggle, expanded: tooltip at y 812 (above the toggle, top 844), `overlapsCollapse` false. In the rail the tooltip opens to the right (x 64). Dark and light. |
| RB-04 | PASS | Toast centre 835 = workspace centre 835 at 1440; 541 = 541 at 1024 (rail). `--sidebar-current` on `html`, overlay padding 240 px / 68 px. |
| RB-05 | PASS | 0 elements with `title` in the sidebar (expanded and rail). Tabbing the rail: Collection, Wishlist, Tournaments, Sign in, Dark theme, Expand sidebar each show a `matTooltip` at x 64-67 within 450 ms. |
| RB-06 | PASS | Nav icon tops 108, 150, 192, 234 expanded and in the rail (identical). |
| RB-07 | PASS | Focus ring `solid 2px`, outline-offset 2px on the theme toggle, Collapse and the Sign in button; nav rows keep -2px. Dark and light. |
| RB-08 | PASS (computed) | `.fill--checker` `background-size: 8px 8px`, `background-position: 0 0`, stack radius 999px, height 8px. Visual closeup seen in the 768 deck screenshot (two even rows). |
| RB-09 | PASS | 390 and 768: `.section-nav` overflows (566 vs 248 / 420) and has `mask-image` fading the trailing 24px, flipping to a leading-edge fade at scroll end; `scroll-snap-type: x`. At 1440 / 1024 the row fits, mask `none`. |
| RB-10 | PASS | Crumb box at x 268 with 4px padding, so the text starts at 272 = h1 left (272), 1440. |
| RB-11 | PASS | Brand row 57 px tall (centre 28.5), crumb centre 28.5. |
| RB-12 | PASS | Home and Tournaments example labels: 11px, letter-spacing 0.88px, weight 700, sans, uppercase; no monospace text in `main`. |
| RB-13 | PASS | Deck detail banner y 285, after the header band (81-261), before the section bar (375). |
| RB-15 | PASS | Place panel top 281, search input top 282 (1 px). |
| RB-16 | PASS | `.site-header` background `rgb(21,24,28)` (dark) / `rgb(246,247,249)` (light), `backdrop-filter: none` at 1440. (Phone blur not probed.) |
| RM-01 | PASS | Route change frozen: Decks icon and label sit above the pill (`m-route-90-1440-dark.png`). `sidebar-nav` and `tab-items` groups exist, 120 ms UA fade. Collapse frozen at 60 / 180 ms: icons sharp, no ghost block. |
| RM-02 | PASS | Escape sampled per frame: Load test data dialog backdrop 0.0000845 at 111 ms, removed at 127 ms; card dialog 0.000086 at 122 ms, removed at 147 ms. |
| RM-03 | PASS | During Card to List and back: 0 animations targeting `.panel` (20 frames each). Route-entry single rise not separately probed. |
| RM-04 | PASS | Collapse uses `vt-sidebar`, UA fade-in/out 120 ms with `plus-lighter` kept, groups 260 ms. Frames at 60 / 110 / 180 ms show no dip. |
| RM-05 | PASS (code) | `empty-state.ts`: `animation: fade-in var(--dur-med) var(--ease-enter) both`, no translate. |
| RM-06 | PASS | Place change: `.bar` is `display: block`, `transform` transition 220 ms (13 sampled frames); grid host animation 120 ms. Reduced motion: no animation. |
| RM-07 | PASS | Phone tab change frozen at 100 ms: one pill (`tab-indicator` group 220 ms), `tab-items` layer 120 ms; icons readable above it, light and dark. Active pill 48x28, radius 999. |
| RM-08 | PASS | `site-header` UA fade 120 ms. |
| RM-09 | PASS | Switching `prefers-color-scheme` flips the header background in the first frame, 0 animations. |
| RP-01 | PASS (code only) | `index.html` has `interactive-widget=resizes-content`; `app.ts` sets `--kb-inset` from `visualViewport`; sheets use it. No real keyboard available. |
| RP-02 | PASS | 768x1024 touch: rail 88 px, every item shows its label (11px), items 71x56. |
| RP-03 | PASS | No 2px top line on the phone tabs; only the pill and teal label. |
| RP-06 | **FAIL (minor)** | At 430 the note wraps to its own row at x 16 (= buttons). At 390 and 360 it sits beside "Import deck" at x 157, so the Accept "left edge matches the buttons' left edge" does not hold at 390. It reads fine, not floating. |
| RP-07 | PASS | Wordmark 85x44; header targets 44 px. |
| RP-08 | **FAIL (minor)** | 390px desktop window (classic scrollbar), Sign in sheet: panel x 0-380, pixels at x 380-389 are the page canvas colour. The overlay container is 380 wide, so `100vw` clamps. With touch emulation (overlay scrollbars) the panel is 0-390. Top 8 scrollbar not probed. |
| RP-09 | PASS | Focused tab link has 10px radius, outline offset -4px. |
| RP-10 (defaulted) | PASS | `.page-fab` radius 10px. |

Skipped by design: RP-05, RB-14, RP-04, RM-10.

## RJ regressions

| Decision | Result | Evidence |
|---|---|---|
| No thick left-edge borders | PASS | Scan of every element for `border-left-width >= 3` and thin absolute pseudo-elements at left: 0 on Collection, Decks, Deck detail, Tournaments, Wishlist, Home, dark and light. |
| Every control on the 10px corner | **FAIL (minor)** | Off-10px: Decks "Clear filters" text button 6px; deck detail "Expand" (Deck stats) 6px; deck detail "Rule check" text button 0px. Expected exceptions seen: Card/List inner segment 7px, "More actions" icon button 999px, Card / Missing tabs 0px, select inner trigger 0px (its form-field outline is 10px). Sidebar items, Sign in, theme toggle, Collapse, FAB, search, chips, tab links: 10px. |
| Sign in and theme toggle at the foot of the sidebar | PASS | 1440: Sign in button at (12, 796) 215x40; theme toggle (12, 844); Collapse (183, 844). |
| Sign in row above, theme + collapse icon row below, Collapse an icon button | PASS | Same geometry: Sign in above the tools row; theme left, Collapse right (chevron-only button, tooltip "Collapse sidebar"). |
| Phone tab bar unchanged in function | PASS | 390: Decks, Collection, Wishlist, Events, Sign in; Sign in opens the bottom sheet; the 5th tab works; tab bar height 64. |

## Basics

| Check | Result | Evidence |
|---|---|---|
| Console | PASS | 0 errors and 0 warnings on every session run (1440, 1024, 768, 390; dark and light; dialogs, sheets, collapse, theme change). |
| Reduced motion | PASS | `reducedMotion: reduce`, route changes, place change, collapse / expand, theme toggle, dialog open, phone tab change: 0 animations longer than 1 ms. Only transitions of 0.01 ms (the global block) and the scroll-driven `section-nav-fade` mask remain. |
| Focus visible in footer and rail | PASS | Tab pass in the rail: Sign in, theme toggle, Expand each solid 2px, offset 2px, 10px corners; screenshots `k-rail-focus-*`, `d-footer-focus-*`. |
| AA contrast, dark | PASS | Nav label 7.47, active label 15.46, WORKSPACE 7.47, theme and collapse icons 7.47, Sign in border 4.26 (needs 3), crumbs 7.14 / 14.77, phone tab labels 7.45 / 9.99, footer 7.14 / 9.57. |
| AA contrast, light | PASS | Nav label 5.65, active 15.42, WORKSPACE 5.65, icons 5.65, Sign in border 3.14, crumbs 5.97 / 16.3, tab labels 5.66 / 4.84, footer 5.97 / 5.11. |

## Not checked
- A real on-screen keyboard (RP-01), Safari, Firefox, a signed-in account menu (test data has no signed-in state).
- `design:accessibility-review` and `design:design-critique` were not run.
- Light theme was checked by the same numeric probes at all four widths and by screenshots at 1440, 1024 and 768; the phone light screenshots were only sampled.
- fade-click AC 87 and redesign-h789 R-03 failure causes were not investigated.

## Round 7 re-check (head 7cba2dc)

2026-12-04 · Redesign B round 7 (exploration branch, no board items, no ledger line) · **PASS** · checks: unit, build, lint,
e2e, every round-6 failure, changed e2e expectations, regression sweep · failures: none (3 notes below).

Lessons applied: L-002 (0 `NG0` lines in the unit output), L-008 (every number below is from a probe I ran). Method:
Playwright (Chromium) throwaway specs and scripts. The 4202 server was not running when I started (connection refused), so I
served the same worktree on port 4313 (`ng serve --port 4313`), used it, and stopped it; 4202 was never touched. Screenshots:
`G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B-validation-r7/`.

| Check | Result |
|---|---|
| `npm test -- --watch=false` | PASS, 147 files, 2173 tests, 0 `NG0` |
| `npm run build` | PASS |
| `npm run lint` | PASS |
| `npm run e2e` (port 4312) | **PASS, 167 passed, 1 skipped (screenshots-only), 0 failed, 10.1 min** |

### Round-6 failures, re-probed live
| Item | Result | Evidence |
|---|---|---|
| Wishlist columns | PASS | `ul.grid` columns (grid width, tile): 1440 = 6 (750 px, 112 px); 1024 = 3 (506, 158); 768 = 4 (648, 150); 390 = 2 (358, 173); 360 = 2 (328, 158). Dark and light identical. |
| Deck detail tiles | PASS | Main-deck tiles across (tile width): 1440 = 6 (116 px); 1024 = 3 (166); 768 = 4 (150); 390 = 3 (114); 360 = 3 (104). |
| Phone Collection 3-across | PASS | Small data: 390 = 3 across, 114 px; 360 = 3 across, 104 px. |
| fade-click AC 87 | PASS (suite) | `fade-click.e2e.ts` passes all tests in the full run, including AC 87 (e) at 1440 and 375 and AC 88 / 89. Not re-probed by hand. |
| RP-06 hero note | PASS | Home, touch: note at x 16 under "Import deck" (x 16, bottom 410, note top 422) at 390; same at 360 (button bottom 447, note top 459). |
| 10 px corner | PASS | Decks "Clear filters" 10px (both the text button and the empty-state button), deck detail "Expand" 10px, "Rule check" 10px. |
| Reduced motion | PASS | `reducedMotion: reduce`, animations over 0.02 ms sampled per frame for 900 ms: route change 0, Card to List 0, section-nav click 0 (1440 and 390); section-nav `mask-image: none`, `animation-name: none` at 390. Cold load: 0 at 1440 and 390 (counting only animations over 0.02 ms). Counting everything, a cold load shows 2 animations (`fade-in`, plus a `padding-bottom` transition at 390), the global 0.01 ms ones; nothing visible moves. 10 of 10 cold loads were identical. |
| RP-08 phone sheet | PASS, with the gutter strip kept | Sign in sheet at 390: touch (overlay scrollbars) pane x 0-390 = overlay 390. Desktop window (classic scrollbar, `scrollbar-gutter: stable`) pane 0-380 = overlay 380; the 10 px to the right is the page gutter. |

RP-08 judgment: the builder's reason holds. The strip is the reserved scrollbar gutter, which no fixed overlay can paint over;
the pane now fills the whole overlay (100% not 100vw). The same gutter sits beside every desktop dialog backdrop. It only
shows in a desktop browser window narrower than 40rem (a window that narrow is rare), and removing `scrollbar-gutter: stable`
would bring back H-095's sideways shift. In the screenshot (`sheet-390-desktop.png`) the strip is barely visible against the
dimmed page. Not a failure. RJ's call stays as the builder put it.

### Changed e2e expectations (round 7 table): fair or hiding a regression?
All fair for the redesign; none hides a regression of an RJ decision.
- **Dialog title weight 800 -> 700 (OWN-159 / R-08): fair.** RJ's decision was "headline font" (the family). The test still
  asserts `Archivo Variable` for every dialog title, and the live probe shows card-dialog title `Archivo Variable 700 26px` at
  1440 and 1024, `700 20px` at 390, dark and light. The weight comes from option B's headline type (Brief H-786 line 19 says
  "weight 700 ... R-08's 'headline font' is unchanged, only its weight"). **NOTE:** the spec text of OWN-159 may still say 800;
  `spec-writer` should align it (the brief already does; spec-writer was editing specs during this run, I did not check the
  final text).
- **Tile sizes: fair but a spec lag.** Wishlist is 112 px at 1440 (spec WISH-005 says "at least 9rem, 144 px"; RJ's decision
  is 6 columns, which the 240 px sidebar makes impossible at 9rem). Deck detail tiles are 116 px at 1440 (≥ 6 across is RJ's
  H-786 R-01). The 3 / 4 / 2 counts and phones' 3 across are unchanged. The faces stay readable in the screenshots
  (`wish-1440-dark.png`, `deck-1440-light.png`). **NOTE** for `spec-writer`: WISH-005 / AC 20 minimum.
- **x = 32 -> 272, sidebar 240, R-06 nav selector, 28 -> 26 px card title, 8 -> 20 px sheet corners:** consequences of the
  shell and type scale, each still asserts a concrete value.
- **Card-sheet AC 20 centring:** now derived from the overlay's own width and asserts `room < 1440`; the centre is still
  checked within 1 px. Fair.
- **`.theme-toggle:visible`:** fair (two toggles in the DOM by design, RB-05).
- **motion check 1:** allows only the UA fade-in / fade-out / plus-lighter pseudo-animations of `::view-transition-*(site-header)`
  through a strict regex; `deck-section-bar`, `deck-panel`, `site-footer`, `tab-bar` and any group move still fail. Fair.
- **fade-click AC 87 (e):** adds sample points at 20 % and 80 % of the tile's height and drops points hidden under the sticky
  bar or off screen; the assertion (a click lands on the same control) is unchanged. Fair.
- **fade-click AC 88 (1440):** the window grows to 534-ish px to show D1 and the scroll range is still asserted. Fair.

### Regression sweep
Home, Collection (with Small data), card dialog, Decks, deck detail, Wishlist, Tournaments at 1440, 1024 and 390, dark and
light: screenshots `sw-*-<width>-<theme>.png`; console errors and warnings 0 on every one of the six sessions (the Home
390 screenshot shows Tournaments, the brand link click did not navigate on the phone; `home-390.png` from the hero probe is
the real Home). No visual defects seen in the screenshots I opened (wishlist 1440 dark, deck detail 1440 light, collection 390
light, decks 1024 dark); the rest were captured, not all opened.

### Not checked
- `design:accessibility-review` and `design:design-critique` (not re-run; round 6 changed no markup).
- A real keyboard / device, Safari, Firefox, the signed-in account menu.
- fade-click AC 87 by hand (suite only).
- Wishlist and deck detail probes used the e2e seed with Firebase blocked, so a "Couldn't sync" toast shows in those screenshots.
