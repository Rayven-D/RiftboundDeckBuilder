---
archived: true
archived_on: 2026-12-24
reason: finished UI brief or review, built
tags: [ui, critique, redesign, motion, mobile]
date: 2026-12-04
status: proposed
owner: ui-engineer
branch: claude/redesign-b-workspace-e9224f
---
# Critique Redesign B 2026-12-04: mishaps, motion and a mobile audit

> **Summary.** Redesign B (rounds 1–5) is in good shape. The console is clean, reduced motion stops the sidebar view
> transition and the route transitions, the phone sheet follows the finger 1:1 and Back closes it with the scroll
> restored, contrast holds in both themes, and no thick left stripe is left on desktop. What's left falls into three
> groups:
> 1. **The sidebar at 1024px.** It is fully expanded at exactly 64rem. Collection drops to 2 tiles across and the
>    deck section links are cut off at "Si" (RB-01).
> 2. **Four motion bugs.** The active nav pill covers the label it moves to (RM-01). The dialog scrim cuts off halfway
>    through its fade on close (RM-02). The deck side panel slides in again on every Card / List switch (RM-03). The
>    sidebar collapse dips through the canvas (RM-04).
> 3. **Phone and tablet.** The on-screen keyboard can cover inputs in bottom sheets (RP-01). The 768px tablet rail
>    shows icons only, with tooltips that a touch screen never shows (RP-02).
>
> **Counts:** 0 blocker, 8 major, 28 minor. All fixes below are *default, proposed*. RJ decided none of them.
> RJ's request (2026-12-04, via the orchestrator): "run the UI-builder and validator to check for any mishaps and
> improve movement", then "let's also run an audit through mobile as well".

Related: [[Redesign Option B 2026-12-04]], [[Brief H-733 Motion Fluidity]], [[Design Direction]].

## What I looked at
- Dev server from the worktree, http://localhost:4202. Guest with **Small** test data. Chromium through Playwright.
- Desktop: 1440×900 and 1024×768, dark and light. Pages: Home, Collection (expanded and rail), Decks, deck detail
  (Card and List views), Wishlist (guest gate), Tournaments, the Load test data dialog and the card dialog. I tabbed
  through the sidebar footer and checked reduced motion.
- Phone and tablet: 360×740, 390×844, 430×932 and 768×1024. Pages: Home, Collection, Decks, deck detail, the deck
  editor and its Add cards sheet, Tournaments, the account tab (Sign in sheet), the card sheet (open, swipe to close,
  Back, scroll restore), stacked dialog sheets, a toast, and Add to your collection.
- **Measured:** I froze view transitions mid-flight with `document.getAnimations()` (pause plus `currentTime`) and
  took screenshots. I logged dialog exit timings, swept for touch targets under 44px and checked horizontal overflow.
- **Couldn't check:** Playwright MCP can't switch on touch emulation at run time, so `(pointer: fine)` stayed true and
  scrollbars took 10px. I couldn't open an on-screen keyboard, use a real phone, test Safari or Firefox, or see the
  signed-in account menu (test data has no signed-in state).
- **Verified fine (no item):** swipe to close (the sheet tracked 30, 60, 90, 120px and then closed). Back closes the
  sheet and keeps scroll at 300 → 300. Reduced motion: no `vt-sidebar` class and no view-transition pseudo-animations.
  Console: 0 errors, 0 warnings. No horizontal overflow at 360, 390 or 430. The toast sits below the header and never
  overlaps the tab bar, because toasts open at the top (H-671).

Screenshots are in `G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B-critique/` (git-ignored). Each
item below names its file.

---

## Mishaps (RB)

### RB-01 · major · The full sidebar at 1024px crowds Collection and deck detail
- **Where:** `app.scss`, the media query `(min-width: 40.0625rem) and (max-width: 63.99rem)`, and the matching
  `matchMedia` in `app.ts` (`watchShell`, the `narrow` signal).
- **What's wrong:** 1024px is exactly 64rem, so the 240px sidebar is expanded there. Collection then has three
  columns (sidebar, place panel, grid) and shows **2 tiles across** (`16-collection-1024-light.png`). On deck detail
  the section links scroll under the Card / List toggle and stop at "Si", and Edit cards sits alone under the meter
  (`15-deck-detail-1024-light.png`). 1024 is the iPad landscape and small-laptop width.
- **Fix:** move the auto-rail range up to **below 80rem (1280px)**. Use `max-width: 79.99rem` in the CSS and the same
  query in `app.ts`. Inside that range, show Collapse / Expand as well. Base the default on the width: rail below
  80rem, expanded from 80rem. Only an explicit choice stored in `device-sidebar` overrides that default. Store
  `expanded` or `collapsed` instead of the current "key present means collapsed", so the user's choice wins at every
  width.
- **Accept:** at 1024×768 with nothing stored, the sidebar is the 68px rail. Collection shows at least 4 tiles across.
  Every deck section link and the view toggle fit on one row, or RB-09's fade shows.

### RB-02 · major · The Decks toolbar wraps at 1440 and leaves Sort on a row of its own
- **Where:** `pages/decks/decks-page.scss`, the toolbar row (search, ownership chips, Lock, Filters, Sort).
- **What's wrong:** at 1440 with the sidebar expanded, "Sort by / Last updated" drops to a second line, aligned right
  and alone. The first row ends 8px short of the content edge (Filters ends at x 1390, the edge is at 1398)
  (`10-decks-1440-dark.png`). With the sidebar collapsed it fits on one row (`09-…`). So this is a width problem that
  the sidebar created.
- **Fix:** make the wrap deliberate. Row 1 holds search (`flex: 1 1 16rem`), Lock, Sort and Filters. Row 2 holds the
  ownership chips, starting at the left content edge. Use two flex groups with `flex-wrap: wrap` on the parent and
  `flex-basis: 100%` on the chip group whenever the toolbar is narrower than about 70rem. A container query on the
  toolbar does this best: `@container (max-width: 70rem)`.
- **Accept:** at 1440 expanded, 1440 collapsed and 1024, no control sits alone on a row, and both rows end on the
  content edges (±1px).

### RB-03 · major · The theme toggle's tooltip covers Collapse in the expanded sidebar
- **Where:** `app.html`, `<app-theme-toggle tooltipPosition="right" />` in `.sidebar-tools`.
- **What's wrong:** on focus or hover, "Switch to dark theme" opens to the right, straight over the Collapse chevron
  beside it, so you can't see or aim at it (`18-sidebar-footer-focus-theme-1440-light.png`).
- **Fix:** bind the position to the state, `[tooltipPosition]="railed() ? 'right' : 'above'"`. The `input()` already
  exists.
- **Accept:** with the sidebar expanded, the toggle's tooltip opens above it and doesn't overlap the Collapse button.
  In the rail it opens to the right.

### RB-04 · minor · Toasts center on the window, not on the workspace
- **Where:** global snack-bar overlay (`styles.scss`, the Notices block).
- **What's wrong:** "Test data loaded." is centered on the 1440 window (x 543–886). The content column's center is at
  x 840, so the toast sits off-center over the page header band (`05-collection-1440-dark.png`).
- **Fix:** expose the sidebar width at the root. Set `--sidebar-current` on `html`, for example
  `html:has(.sidebar.collapsed)`, instead of only on `:host`. Then give the snack bar's overlay wrapper
  `padding-inline-start: var(--sidebar-current)` from 40rem.
- **Accept:** the toast's center is within ±2px of the workspace column's center, both expanded and in the rail.

### RB-05 · minor · The rail items and Collapse use native `title` tooltips
- **Where:** `app.html`: `[attr.title]` on `.sidebar-brand`, the nav `a` and `.sidebar-toggle`, plus
  `account-menu.ts` in the rail.
- **What's wrong:** a native `title` never shows on keyboard focus, waits about 1 second and looks like the OS. The
  theme toggle next to them uses `matTooltip` (300ms, our surface). The same row behaves two different ways.
- **Fix:** replace `title` with `matTooltip`, `matTooltipPosition="right"`, `[matTooltipShowDelay]="300"` and
  `[matTooltipDisabled]="!railed()"` (Collapse always on). Keep the accessible names as they are: the visually hidden
  label, or `aria-label`.
- **Accept:** in the rail, tabbing to any icon shows its tooltip to the right within about 300ms, and no element has
  both a `title` and a tooltip.

### RB-06 · minor · Nav icons jump 22px up when the sidebar collapses
- **Where:** `app.scss`, `.sidebar.collapsed .nav-eyebrow { height: 0; margin: 0 }`.
- **What's wrong:** Decks sits at y 113 when expanded and y 91 in the rail (`05-…` against `08-collection-rail-…`).
  The icons' x doesn't change (33px), so they could stay perfectly still, but the eyebrow collapsing moves them up.
  During the collapse the icons ghost in two places.
- **Fix:** keep the eyebrow's block size in the rail: drop `height: 0; margin: 0` and keep `visibility: hidden`.
  Or swap it for a 1px hairline of the same total height.
- **Accept:** every nav icon's `getBoundingClientRect().top` is the same (±1px) expanded and in the rail.

### RB-07 · minor · Two focus-ring styles side by side in the sidebar footer
- **Where:** `theme-toggle.ts` (outset ring) and `app.scss` `.sidebar-toggle:focus-visible { outline-offset: -2px }`.
- **What's wrong:** the theme toggle's ring sits outside the button and Collapse's sits inside, on the same row.
- **Fix:** give the sidebar's icon buttons (`.sidebar-toggle`, the rail Sign in) `outline-offset: 2px`, the same as
  the theme toggle. The full-width nav rows keep −2px. The sidebar's 12px padding leaves room, so nothing clips.
- **Accept:** a Tab pass shows the same ring offset on the theme toggle, Collapse and the rail Sign in.

### RB-08 · minor · The Deck stats bar's "jagged line"
- **Where:** `shared/deck-stats/_fills.scss` `.fill--checker`, and `deck-stats-compact.scss` `.stack` (height 8px,
  radius 2px).
- **What's wrong:** the Unknown-domain checker is a 6px tile with 3px squares inside an 8px bar, with a 1px inset ink
  edge on the segment. That gives 1⅓ rows of squares and reads as a zigzag (`12-deck-stats-jagged-line.png`). Its
  2px corner also doesn't match the pill ownership meter above it. This probably predates the redesign; fix it anyway.
- **Fix:** in the compact stack, set `background-size: 8px 8px` on `.fill--checker` (4px squares, exactly two whole
  rows) and `background-position: 0 0`. Use `.seg:only-child { box-shadow: none }` (a single segment needs no divider)
  and `.stack { border-radius: var(--radius-pill) }`. Check that the full Deck stats section's stack uses the same
  maths.
- **Accept:** a 2× element screenshot of the compact card shows two even rows of squares with no partial row, and
  pill ends.

### RB-09 · minor · The deck section links scroll with a hard cut and nothing shows there's more
- **Where:** `deck-detail-sections.scss`, `.section-nav` (`overflow-x: auto`, scrollbar hidden).
- **What's wrong:** at 1024 the row ends at "Si". On a phone it ends at "Main 39" (`P07-deck-detail-390-dark.png`).
  Nothing tells you it scrolls.
- **Fix:** while the row overflows, fade its trailing edge (and its leading edge once scrolled) with
  `mask-image: linear-gradient(to right, #000 calc(100% - 24px), transparent)`. Toggle a class from a `scroll` /
  `ResizeObserver` check. Add `scroll-snap-type: x proximity`, and `scroll-snap-align: start` on the links.
- **Accept:** at 390 and 1024 the last visible link fades out instead of being cut, and the fade goes away at the end
  of the row.

### RB-10 · minor · The breadcrumbs start 4px right of the content edge
- **Where:** `app.scss` `.crumb { padding: var(--space-1) }`.
- **What's wrong:** "Home" starts at x 276, but the h1 and the panels start at x 272.
- **Fix:** `.breadcrumbs ol { margin-inline-start: calc(-1 * var(--space-1)); }`.
- **Accept:** the first crumb's text and the h1 share a left edge (±1px) at 1440 and 1024.

### RB-11 · minor · The brand row doesn't line up with the top bar
- **Where:** `app.scss` `.sidebar-brand` (min-height 40px, margin-bottom 12px, inside 12px padding).
- **What's wrong:** "Rift Builder" is centered at y ≈ 31 and the breadcrumbs at y ≈ 29. The top bar's hairline at
  y 56 stops at the sidebar edge, so the two columns read as unrelated.
- **Fix:** make the brand row exactly as tall as the header: `min-height: calc(var(--header-height) - var(--space-3))`
  with the sidebar's top padding, so its center is y 28. Optionally add a hairline under it at y 56, so the top
  bar's rule runs the full window width.
- **Accept:** the brand text and the breadcrumbs share a vertical center (±1px). If you add the rule, it is
  continuous at y 56.

### RB-12 · minor · Mono uppercase labels left on the example panels
- **Where:** `pages/home/home-examples.ts`, `pages/home/top-eight-example.ts` and `pages/tournaments/tournaments-page.ts`
  ("RIFT BUILDER / DECKS · EXAMPLE", "… / TOURNAMENTS · EXAMPLE").
- **What's wrong:** round 1 moved `.eyebrow` to an 11px sans. These labels still use the old letter-spaced mono look,
  so the two label styles appear on one screen (`02-home-1440-dark.png`, `20-tournaments-1440-dark.png`).
- **Fix:** use the `.eyebrow` type: sans, 0.6875rem, weight 700, letter-spacing 0.08em, uppercase. Keep the wording.
- **Accept:** no `font-family: var(--font-mono)` on these labels, and they match "HOW IT WORKS" in size and tracking.

### RB-13 · minor · The test-data banner sits in different places on different pages
- **Where:** `pages/deck-detail` (the banner comes before the back link and the deck header).
- **What's wrong:** on Collection and Decks the banner comes after the page header band. On deck detail it is the
  first thing on the page (`11-deck-detail-1440-dark.png`).
- **Fix:** put it after the deck header band, before the section bar, to match the other pages. Behavior doesn't
  change.
- **Accept:** on all three pages the banner is the first block below the header band.

### RB-14 · minor · Only Wishlist gets a filled icon when active
- **Where:** `app.ts`, the `nav` and `tabs` arrays (`activeIcon` only on Wishlist, from WISH-002).
- **What's wrong:** an active Decks, Collection or Tournaments keeps its outlined icon, and an active Wishlist fills
  in. The active state looks different depending on the section.
- **Fix:** if the icon set has filled versions, add an `activeIcon` to all four. If it doesn't, keep only the teal
  icon tint for all four. WISH-002 is the source of the Wishlist icon, so check with `spec-writer` before dropping the
  filled swap.
- **Accept:** all four items change their active look the same way.

### RB-15 · minor · On Collection the place panel and the search row start at different heights
- **Where:** `collection-page.scss`, `.rail` against the sticky `app-card-search`.
- **What's wrong:** the panel's top is at y 273 and the search box's top at y 282, a 9px step at the start of the
  work area (`05-…`).
- **Fix:** `.rail { margin-top: var(--space-2); }`, or remove the sticky bar's top padding while it isn't stuck.
- **Accept:** the two tops are within ±1px of each other.

### RB-16 · minor · The see-through top bar tints with card art
- **Where:** `app.scss` `.site-header` (86% canvas plus `backdrop-filter: blur(12px)`); the Decks toolbar does the same.
- **What's wrong:** while Collection scrolls, the red and orange card frames blur through the top bar as a colored
  haze (`06-collection-scrolled-1440-dark.png`). That fights "card art is the only loud thing" and the enterprise
  calm.
- **Fix:** make the bar opaque from 40rem with `background: var(--color-bg)`, keep the hairline and the scroll
  shadow, and drop the blur there. Keeping the blur on phones is fine. This also paints less.
- **Accept:** a screenshot scrolled to 700px shows no tint in the top bar.

---

## Motion (RM)

The rules stay as they are ([[Brief H-733 Motion Fluidity]]): transform and opacity only, `--dur-fast` / `--dur-med` /
`--dur-panel`, enter on `--ease-enter`, exit and state changes on `--ease-out`, one moving element per interaction,
nothing under reduced motion, and input never blocked. `startScopedTransition` already handles reduced motion, overlays
and click-through (OWN-162).

### RM-01 · major · The active nav pill covers the label it moves to
- **Where:** `styles.scss`, `::view-transition-group(nav-indicator) { z-index: 2 }` above the `sidebar` group (z 1).
- **What's wrong:** the pill is a background, but during a route change and during the collapse its snapshot is drawn
  **over** the sidebar snapshot. Frozen at 90ms, the Decks icon is completely hidden under the pill
  (`09-route-change-mid-90ms-rail.png`). It also shows mid-collapse at 110ms (`07-sidebar-collapse-mid-110ms.png`).
  The label disappears for about 200ms and then pops back, every time.
- **Fix:** layer it as icons over pill over sidebar background.
  1. Give the nav list its own name: `.site-nav ul { view-transition-name: sidebar-nav; }`. Its snapshot is
     transparent, and the active pill isn't in it, because the pill has its own name.
  2. `::view-transition-group(sidebar-nav) { animation: none; z-index: 3; }`. Old and new cross-fade on `--dur-fast`
     (the UA cross-fade with only the duration set, so `mix-blend-mode: plus-lighter` stays and nothing dips).
  3. The pill stays at z 2 and the sidebar at z 1.
  Under `vt-sidebar`, let `sidebar-nav` morph like the other groups.
- **Accept:** frozen at 50%, 90ms and 150ms of a Collection → Decks change, the Decks icon and label sit above the
  moving pill. The same holds mid-collapse.

### RM-02 · major · The dialog scrim cuts off halfway through closing
- **Where:** `styles.scss` `.cdk-overlay-backdrop { transition: opacity var(--dur-med) … !important }`, and
  `DIALOG_MOTION` (exit 120ms) in `shared/motion.ts`.
- **What's wrong:** on close, the surface leaves in 120ms (measured) but the scrim fades over 220ms. Material removes
  the overlay at 120ms, so the scrim vanishes at about 50% opacity, in one frame.
- **Fix:** time the exit to match.
  ```scss
  .cdk-overlay-backdrop { transition: opacity var(--dur-fast) var(--ease-out) !important; }
  .cdk-overlay-backdrop.cdk-overlay-backdrop-showing { transition-duration: var(--dur-med) !important; }
  ```
  The enter stays at 220ms, and the exit now ends with the surface.
- **Accept:** sampled every frame on Escape, the backdrop's opacity reaches 0 at or before the frame the overlay is
  removed, for both the card dialog and Load test data.

### RM-03 · major · The deck side panel slides in again on every Card / List switch
- **Where:** `deck-detail-sections.scss`, `.panel { animation: panel-in var(--dur-panel) … }`.
- **What's wrong:** the note says it slides in "the first time it shows". In fact it replays every time the panel is
  re-created. On Card → List it was caught at 80ms, 2px off place (`13-card-to-list-panel-replays-80ms.png`), while S1
  says the panel stays still. On route entry it also slides 12px sideways while `main` rises 6px: two motions for one
  click.
- **Fix:** delete `animation: panel-in` and its `@keyframes`. The route rise already brings the panel in, and the
  panel's content changes already use S6 (`playEnter`).
- **Accept:** during Card ↔ List, `document.getAnimations()` has nothing whose target is `.panel`. On route entry only
  the `main` rise plays.

### RM-04 · minor · The sidebar collapse dips through the canvas
- **Where:** `styles.scss`, the `html.vt-sidebar::view-transition-old(*)` / `-new(*)` rules.
- **What's wrong:** the old picture fades out over 120ms (`route-out`) and the new one fades in over 260ms
  (`fade-in`). Both replace the UA cross-fade, which also drops its `plus-lighter` blend. Between about 60 and 180ms
  both pictures are partly transparent, so the canvas shows through and the labels ghost.
- **Fix:** don't replace the UA cross-fade, only time it.
  ```scss
  html.vt-sidebar::view-transition-old(*),
  html.vt-sidebar::view-transition-new(*) {
    animation-duration: var(--dur-fast); /* contents swap fast… */
    animation-timing-function: var(--ease-out);
  }
  /* …while the groups glide on --dur-panel (keep the existing group rule and the object-fit rule). */
  ```
  Together with RB-06, the icons are identical in both pictures, so only the labels fade while the frame glides.
- **Accept:** frozen at 60, 110 and 180ms, no area of the sidebar or the page is darker or lighter than both its start
  and end color (no dip), and the icons stay sharp.

### RM-05 · minor · Empty states rise on top of the route rise
- **Where:** `shared/empty-state.ts`, `animation: empty-in` (opacity plus `translateY(--move-rise)`).
- **What's wrong:** on a route change, `main` rises 6px and the empty state inside it rises another 6px: two motions,
  12px in total (Wishlist, guest Collection).
- **Fix:** opacity only. Use `animation: fade-in var(--dur-med) var(--ease-enter) both` (the global `fade-in`
  keyframes) and drop the translate.
- **Accept:** in a frozen route change, the empty state's offset from `main` stays 0 throughout.

### RM-06 · minor · Changing place in Collection has no motion at all
- **Where:** `shared/collection/place-rail.ts` (the `.bar` element is `display: none` since round 2) and the
  Collection results.
- **What's wrong:** clicking Card Inbox changes the active row in one frame, and the grid swaps in one frame. I
  sampled 20 frames and `getAnimations()` was empty every time. The sidebar's pill slides, but the second navigation
  column jumps.
- **Fix:**
  - (a) Bring back the H-753 bar as the **filled row**. The script still sets its `translateY` and height. Style:
    `display: block; left: 0; right: 0; width: auto; border-radius: var(--radius-control);
    background: var(--color-sidebar-active); z-index: -1;` and, with `.bar--anim`,
    `transition: transform var(--dur-med) var(--ease-out), height var(--dur-med) var(--ease-out)`. Height is a small
    container, which is allowed. Remove the `[aria-current='page']` background, so only the bar draws it. The row's
    text stays above it (the rail is `isolation: isolate`).
  - (b) Results: Brief S12's pattern, the grid container `opacity 0 → 1` over `--dur-fast` `--ease-out` after the new
    rows render. No transform and no per-tile motion (virtual scroll).
- **Accept:** a place change slides the filled row to the new place in about 220ms and fades the grid in over 120ms.
  Under reduced motion both are instant.

### RM-07 · minor · Two active markers on the phone tab bar, moving two different ways
- **Where:** `app.scss`, `.tab-bar .tab-indicator` (the 2px top line, which slides via the `tab-indicator` view
  transition) and `.tab-icon` (the pill, a `background-color` fade in place).
- **What's wrong:** on a tab change the line slides across while the pill fades out in one place and in at another.
  Two motions with no shared logic.
- **Fix:** drop the 2px line (see RP-03). Move `view-transition-name: tab-indicator` to a pill element behind the
  active tab's icon (3rem × 1.75rem, `--radius-pill`, `--color-sidebar-active`). Name the bar's icons and labels layer
  separately, with the RM-01 recipe, so the pill slides under them on `--dur-med` `--ease-out`.
- **Accept:** frozen mid-change at 390, one pill moves between the tabs, the icons stay readable above it, and there
  is no line at the top.

### RM-08 · minor · The breadcrumb cross-fades slower than the page
- **Where:** `styles.scss`, `::view-transition-old/new(site-header)` (UA default, 250ms).
- **What's wrong:** "Decks" over a ghost "…tion" lasts 250ms, longer than the page's 120ms exit
  (`09-route-change-mid-90ms-rail.png`).
- **Fix:** `::view-transition-old(site-header), ::view-transition-new(site-header) { animation-duration: var(--dur-fast); }`.
  Set the duration only, so the UA blend stays and the unchanged parts of the bar don't flicker.
- **Accept:** frozen at 130ms, no old breadcrumb text is visible.

### RM-09 · minor · When the device changes theme, the page changes piece by piece
- **Where:** `core/theme/theme.service.ts` (the `matchMedia(OS_LIGHT)` listener).
- **What's wrong:** the toggle uses `vt-theme` (S3), but with nothing stored, a theme change from the OS runs every
  element's own color transition. Grey half-way frames showed on the header, tiles and buttons
  (`14-…` first capture).
- **Fix:** in the listener, run the update through `startScopedTransition(…, 'vt-theme')`, or through the
  `theme-switching` fallback when it can't animate, just like the toggle does.
- **Accept:** switching `prefers-color-scheme` gives one even cross-fade, with no element on its own timing.

### RM-10 · minor (optional, P3) · The Card / List segment jumps instead of sliding
- **Where:** `deck-detail-sections.scss`, `.view-toggle button[aria-pressed='true']`.
- **What's wrong:** the raised chosen segment changes in one frame (the background), and only the text color fades.
  It's the one segmented control in the app, and it doesn't move like one.
- **Fix:** add a thumb `span` (`--radius-control-inner`, `--color-surface`, `--shadow-rest`) behind the buttons.
  Under `html.vt-view-swap`, give it `view-transition-name: view-thumb`, with its group on `--dur-med` `--ease-out`
  above `deck-section-bar` and the labels layered as in RM-01. Skip this if it adds risk to OWN-162's click-through.
- **Accept:** frozen mid-switch, the thumb sits between the two positions and both labels are readable.

---

## Mobile and tablet audit (RP)

### RP-01 · major · The keyboard can cover inputs in bottom sheets
- **Where:** `web/src/index.html`, the viewport meta (`width=device-width, initial-scale=1, viewport-fit=cover`).
  Affects `.dialog-sheet-panel` and `.card-sheet-panel`.
- **What's wrong:** the Sign in sheet's email field sits at y ≈ 532–586 of 740, and Send link at 599–638
  (`P10-sign-in-sheet-360-dark.png`). The sheets are fixed to the bottom. Without `interactive-widget`, Android
  Chrome keeps the layout viewport when the keyboard opens, so a bottom-fixed sheet stays behind the keyboard. iOS
  behaves the same way with fixed elements. The same risk applies to Load test data and the Add cards search. I
  couldn't open a real keyboard, so this comes from the code and the geometry.
- **Fix:**
  1. Add `interactive-widget=resizes-content` to the viewport meta, so Android shrinks the layout viewport.
  2. For iOS, a small `visualViewport` `resize` listener sets `--kb-inset` = `innerHeight - visualViewport.height`
     and `.dialog-sheet-panel, .card-sheet-panel { bottom: var(--kb-inset, 0) }`. No transition: it follows the
     keyboard, and the global reduced-motion block covers the rest.
- **Accept:** on a real Android and iPhone, with the Sign in sheet open and the email field focused, the field and
  Send link are both above the keyboard.

### RP-02 · major · The tablet rail has unlabeled icons on a touch screen
- **Where:** `app.scss`, `.sidebar.collapsed .nav-label` (visually hidden) in the 40–64rem range (80rem after RB-01).
- **What's wrong:** at 768×1024 the navigation is four bare icons and a person icon (`P12-collection-768-dark.png`).
  A touch screen never shows a `title` or a hover tooltip, so the labels can't be found. The phone tab bar right below
  this width has labels.
- **Fix:** when `(pointer: coarse)` and railed, show the label under the icon as a caption, the way the phone tab bar
  does it. Make the rail items about 56px tall, a 20px icon over an 11px / 600 label, and widen the rail to `5rem`.
  The collapsed desktop rail with a mouse stays icon-only with tooltips (RB-05).
- **Accept:** at 768 with touch emulation, every rail item shows its label, and every item is at least 44 × 44.

### RP-03 · minor · A leftover stripe on the phone's active tab
- **Where:** `app.scss`, `.tab-bar .tab-indicator` (2px accent line at the top of the active tab).
- **What's wrong:** the active tab shows both the pill and a 2px line on top (`P01-…`, `P02-…`). RJ asked for no
  stripes ("keep it uniform").
- **Fix:** remove the line. The pill is the marker. See RM-07 for how it moves.
- **Accept:** at 390, the active tab shows the pill and the teal label only.

### RP-04 · minor · The Add cards search placeholder is clipped
- **Where:** `shared/search/card-search-bar.ts` (`label` = "Search cards by name", SEARCH-010).
- **What's wrong:** at 390 it reads "Search cards by nan" (`P09-editor-add-cards-390-dark.png`). It's worse at 360.
- **Fix:** below 40rem, use the shorter "Search cards". This is a copy change to SEARCH-010, so file it with
  `spec-writer` first.
- **Accept:** at 360 the whole placeholder is visible.

### RP-05 · minor · On phones the toast covers the page title
- **Where:** the notice overlay, top position (H-671).
- **What's wrong:** "Test data loaded." covers "Master collection" and the export button for its whole duration
  (`P05-toast-390-dark.png`).
- **Fix:** *for RJ.* On phones, place the toast over the app header row (wordmark and toggle) at
  `top: calc(env(safe-area-inset-top) + 8px)`, so the page's own title stays visible. The enter direction stays
  downward (S7).
- **Accept:** at 390 the toast doesn't overlap the page's h1 row.

### RP-06 · minor · "Free account" is out of line on the phone Home page
- **Where:** `pages/home/home-page.html`, the hero note after the CTA row.
- **What's wrong:** it starts at x 24 while the buttons start at x 16, so it floats under them
  (`P13-home-430-dark.png`).
- **Fix:** below 40rem, set `margin-inline-start: 0` so it aligns to the content edge, or center it under the
  primary button.
- **Accept:** at 390 and 430 its left edge matches the buttons' left edge (±1px).

### RP-07 · minor · The phone wordmark is a 24px tap target
- **Where:** `app.scss`, `.wordmark`.
- **What's wrong:** it's 85 × 24. It passes WCAG 2.5.8 (24px) but fails our 44px rule.
- **Fix:** `display: inline-flex; align-items: center; min-height: 44px;` (the header row is already 56px).
- **Accept:** the target sweep finds no element under 44px in the phone header.

### RP-08 · minor · Narrow desktop windows: sheets are 10px short of the right edge
- **Where:** `.dialog-sheet-panel` and `.card-sheet-panel` with the global `scrollbar-width: thin`.
- **What's wrong:** at 360–430 wide in a desktop browser (classic scrollbars), the sheets are 350, 380 or 420px wide
  and the scrim shows in a 10px strip on the right (`P04-…`). Horizontal scrollers such as Top 8 show a thin bar with
  arrow buttons (`P01-…`). Real phones use overlay scrollbars, so this is a desktop-only edge case.
- **Fix:** give the sheet panes `width: 100vw; max-width: 100vw`. Hide the scrollbar on the Top 8 scroller
  (`scrollbar-width: none`; it already scrolls by touch and by its own controls).
- **Accept:** in a 390px desktop window the sheet meets both window edges.

### RP-09 · minor · The tab bar's focus ring is a square
- **Where:** `app.scss`, `.tab-bar a:focus-visible { outline-offset: -4px }`.
- **What's wrong:** after the Sign in sheet closes, the Sign in tab shows a sharp-cornered teal box
  (`P11-collection-360-dark.png`). Every other ring is rounded.
- **Fix:** add `border-radius: var(--radius-control)` to `.tab-bar a`. The ring follows the radius in Chromium and
  Safari.
- **Accept:** the focused tab's ring has 10px corners.

### RP-10 · minor · The FAB's corner isn't the control corner
- **Where:** the page FAB ("Add deck").
- **What's wrong:** its corner looks like Material's 16px `corner-large`, while round 3 put every control on 10px
  (`P06-decks-390-dark.png`).
- **Fix:** *for RJ.* Either keep 16px as a "floating surface" exception and write it down in round 3's list, or set
  the FAB's container shape to `var(--radius-control)`.
- **Accept:** whichever RJ picks is written in [[Redesign Option B 2026-12-04]] §8 and matches the build.

---

## Priority for the builder
1. RM-01, RM-02, RM-03, RB-01, RB-03 (each is a visible bug on every use).
2. RP-01, RP-02, RB-02, RM-04, RB-06 (the collapse and touch feel).
3. Everything else, in any order. RB-12, RB-10, RB-07, RP-03, RP-07 and RP-09 are one-liners.

## Open choices for RJ
- RB-01: auto-rail below 1280px, with your choice remembered at any width. *Default, proposed:* yes.
- RB-16: opaque top bar on desktop. *Default, proposed:* yes.
- RP-05: phone toasts over the app header instead of over the page title.
- RP-10: the FAB at 16px or at the 10px control corner.
- RM-10: a sliding Card / List thumb (optional).
