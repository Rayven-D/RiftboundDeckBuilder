---
tags: [ui, redesign, exploration]
date: 2026-12-04
status: rj-picked (2026-12-04; ADR-0011 accepted 2026-12-06, H-827)
owner: builder (redesign session B)
branch: claude/redesign-b-workspace-e9224f
---
# Redesign Option B 2026-12-04: Enterprise workspace

> **Summary.**
> **Idea:** Rift Builder as a productivity tool. A left sidebar holds the brand and the four sections, a slim top bar
> holds breadcrumbs and the account controls, and every page opens with a ruled header band (title, count, actions).
> Panels and side summaries read as one workspace. Card art stays the only loud thing on screen.
> **Status:** exploration build for RJ to compare with A and C. Nothing pushed, no PR, no board rows. Everything
> below is *default, proposed* unless it quotes RJ.
> **Update 2026-12-04:** RJ picked B (with C's roundness) and iterated it through rounds 2 to 7 below; it goes to `dev` as
> build H-820 ([[ADR-0011 Workspace Redesign]], [[Design Direction]] "Workspace redesign").

RJ's words (2026-12-04, via the orchestrator): "let's do another UI refactor, to look like a professional enterprise
application with smooth animations, ease out transitions, and overall a better experience for the user."
Related: [[Design Direction]], [[Brief H-733 Motion Fluidity]], [[UI Redesign Review 2026-12-01]].

Screenshots, before and after, 1440×900 and 390×844, dark theme:
`G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B/` (git-ignored; `before-*.png`, `after-*.png`).

## 1. Tokens

### Colour (dark is the default; light follows the device or the toggle)
Four surface steps, each one a little lighter, so the regions read without heavy borders. Teal stays the accent
(RJ made teal final on 2026-11-25, H-258), so the accent tokens are unchanged.

| Token | Dark | Light | Use |
|---|---|---|---|
| `--color-sidebar` (new) | `#101316` | `#eef1f4` | sidebar, phone tab bar |
| `--color-sidebar-hover` (new) | `#1a1e23` | `#e3e7ec` | sidebar item hover |
| `--color-sidebar-active` (new) | `#17302f` | `#d9efec` | active sidebar item, active phone tab pill |
| `--color-bg` | `#15181c` (was `#1b1f24`) | `#f6f7f9` (was `#f4f6f8`) | canvas |
| `--color-surface` | `#1d2126` (was `#242a31`) | `#ffffff` | panels, tiles |
| `--color-surface-raised` | `#262b31` (was `#2d343c`) | `#e9edf1` | dialogs (dark), menus |
| `--color-border` | `#2b3138` | `#dde1e6` | hairlines |
| `--color-border-strong` | `#6f7a86` | `#7f8994` | control edges |
| `--color-text` | `#e8eaed` | `#161a1f` | body |
| `--color-text-muted` | `#9ca5af` | `#56606b` | secondary |
| accent / accent text / focus | unchanged (`#14b8a6` / `#2dd4bf`; light `#0f766e`) | | |

Contrast (WCAG 2.1, computed with the relative-luminance formula, 2026-12-04):

| Foreground | Dark: sidebar / canvas / surface / raised | Light: sidebar / canvas / surface / raised |
|---|---|---|
| text | 15.46 / 14.77 / 13.43 / 11.83 | 15.42 / 16.30 / 17.48 / 14.85 |
| muted text | 7.47 / 7.14 / 6.48 / 5.72 | 5.65 / 5.97 / 6.40 / 5.44 |
| control edge (needs 3:1) | 4.26 / 4.07 / 3.70 / 3.26 | 3.14 / 3.32 / 3.55 / 3.02 |
| accent (fill / outline) | 7.49 / 7.15 / 6.50 / 5.73 | 4.83 / 5.11 / 5.47 / 4.65 |
| accent text, focus ring | 10.01 / 9.57 / 8.69 / 7.66 | 4.83 / 5.11 / 5.47 / 4.65 |
| danger | 8.38 / 8.00 / 7.27 / 6.41 | 6.24 / 6.59 / 7.07 / 6.01 |
| warning | 8.57 / 8.19 / 7.44 / 6.56 | 5.94 / 6.28 / 6.73 / 5.72 |

Label on the accent fill: 5.81 dark, 5.47 light (unchanged). Text on the active sidebar item (dark): 10.10.
The `theme-color` metas and `THEME_BG` follow the new canvas (`#15181c` / `#f6f7f9`).

### Type
- Headlines stay Archivo but at its **normal width and weight 700** (was 112 % and 800): a product-UI grotesk instead of
  a poster face. `--font-size-xl` (desktop h1) 1.625rem (was 1.75rem), tracking −0.02em.
- Body stays the system font (Segoe UI on Windows, which reads as Fluent). Section labels (`.eyebrow`) are sans 11 px
  700 uppercase (were mono).

### Spacing, radii, layout
- Spacing scale and radii unchanged (4 px steps; 4 / 6 / 8 px corners).
- `--header-height` 3.5rem everywhere (was 4rem from 40rem). `--sidebar-width` 15rem, `--sidebar-rail` 4.25rem.
- Buttons with `.button` are 40 px tall on a mouse (fine pointer), 44 px on touch.

### Motion
| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` (unchanged) | state changes, exits |
| `--ease-enter` | `cubic-bezier(.22,1,.36,1)` (unchanged) | entrances |
| `--dur-fast` | 120 ms | hovers, exits |
| `--dur-med` | 220 ms | route rise, dialogs, notices, empty states |
| `--dur-panel` (new) | 260 ms | sidebar collapse, deck side panel |

No bounce, transform and opacity only. Reduced motion: the existing global block ends every animation, and the sidebar
toggle skips its view transition (`startScopedTransition` checks `prefers-reduced-motion`).

## 2. What changed, per screen

**App shell** (`app.html`, `app.scss`, `app.ts`)
- From 40rem: a left **sidebar** (`aside#app-sidebar`): our favicon mark + "Rift Builder", a "Workspace" group label,
  Decks / Collection / Wishlist / Tournaments with icons, and a **Collapse** control at the bottom. The active item has
  a teal wash and a 3 px accent bar on the inner edge; the bar slides to the new item on a route change (the H-733 S10
  view transition, now vertical).
- 40–64rem: the sidebar is always a 68 px **icon rail** (labels stay in the DOM, visually hidden; a `title` tooltip).
- From 64rem: **Collapse / Expand** (`aria-expanded`, `aria-controls`), remembered per device in `localStorage`
  `device-sidebar` (outside the `rift.` cache, like `device-theme`). The change runs in one scoped view transition
  (`vt-sidebar`): the sidebar, top bar, page and footer glide to their new width on 260 ms ease-out, the old picture
  fades out in 120 ms, the new one in. Snapshots keep their natural size, so nothing stretches.
- **Top bar**: breadcrumbs (`nav[aria-label=Breadcrumb]`: Home › section › page; the page part is the document title,
  so a deck shows its own name), then the theme toggle and account control. A hairline always; a soft shadow once the
  page scrolls under it.
- Footer: unchanged content (Legal Jibber Jabber left, Privacy notice / What's new right), now inside the workspace
  column.
- Phones (≤ 40rem): no sidebar or breadcrumbs. The header keeps the wordmark and toggle; the bottom tab bar is unchanged
  except the sidebar colour and a pill behind the active tab's icon.

**Global** (`styles.scss`)
- Page header band: `.page-header` gets a bottom rule and padding from 40rem, so title, lede and count sit apart from
  the work area.
- Overlays share one surface: menus and dialogs get a hairline edge and the deeper lift shadow; dialog actions sit on
  their own ruled footer strip; the scrim is cooler and fades on 220 ms.
- Notices (snack bars) are raised toasts in the theme's colours with a 3 px teal left edge, instead of Material's
  inverted light bar. Position and timing unchanged (top, H-671; H-733 S7 motion).
- Warning banners (test-data banner, lock-removal notice, editor search notice) are inline alerts: a tinted surface and
  a 3 px warning bar on the left instead of a full orange outline.
- Thin, quiet scrollbars.

**Collection**: the place list (Master collection, Card Inbox, In decks, folders) is a bordered secondary panel, like a
second navigation column. Header band as above.

**Decks list**: header band; the sticky toolbar gets the top bar's soft shadow once it sticks.

**Deck detail**: the deck header (name, meta line, ownership meter, Edit cards, Deck stats card) is the page header band.
The right-hand card panel is a raised panel that slides in 12 px from the right on 260 ms the first time it shows.

**Home**: content unchanged; inherits the shell, the new type and the sans section labels.

**Empty states**: a solid hairline instead of a dashed one, and a short 6 px rise on arrival (220 ms).

## 3. Deliberately not touched
- Behaviour: no feature, copy or flow change. The sidebar holds the same four links as the old tabs; the phone tab bar
  is the same five columns.
- Card art, ownership treatments (full / partial / none), chips, the deck stats chart colours, the Collection grid's
  column maths (`tileMin` stays 9rem), virtual scroll, the card dialog and phone sheets.
- Teal accent and its tokens (RJ's final pick).
- Home's sections, entrance and examples; Tournaments, Wishlist, editor and history pages beyond what the shell and
  global tokens give them.

## 4. Risks and trade-offs
- **Width:** the sidebar takes 240 px, so at 1440 the content column is about 1130 px (was 1376). Collection shows 5
  tiles across at 1440 (was 7). Collapsing gives the space back (rail 68 px).
- **Two left columns on Collection** (sidebar + place panel) is dense on a 1024–1280 screen.
- **Breadcrumbs repeat the h1** on top-level pages (Home › Decks over "Decks"). They earn their place on deck pages.
- The breadcrumb's page part reads `document.title`, so it depends on each page setting a good title (they do today).
- `vt-sidebar` relies on `animation: revert` restoring the browser's own group morph; checked in Chromium only.
- Not checked: Safari / Firefox, a real phone, light theme at every size (spot-checked only), keyboard pass of the
  rail tooltips.

## 5. Tests changed (old visual details only)
- `app.spec.ts`: the desktop nav now has an icon on every item (was only Wishlist, WISH-002), and the header actions
  follow the breadcrumbs (was the tabs nav).
- `theme.service.spec.ts`: the `theme-color` defaults are the new canvas colours.
- `tooling/dialog-surface.spec.ts`: the dark dialog border token value.

## 6. Open questions for RJ (all *default, proposed*)
1. **Sidebar default:** expanded on desktop, rail on tablets, remembered per device. *Default, proposed:* keep.
2. **Breadcrumbs on top-level pages:** keep them everywhere for consistency, or show them only below a section
   (deck detail, editor, history)? *Default, proposed:* everywhere.
3. **Home inside the workspace:** keep the marketing-style hero, or turn Home into a dashboard (counts, recent decks)
   for signed-in users? *Default, proposed:* keep the hero now; dashboard later as its own item.
4. **Headline font:** Archivo at normal width (this option) or back to the semi-expanded 800? *Default, proposed:*
   normal width.
5. **Collection density with the sidebar:** drop the tile minimum to 8.5rem to get 6 across at 1440 again?
   *Default, proposed:* yes, as a follow-up (it touches `tileMin` in `collection-page.ts` and its tests).

## 7. Round 2 (2026-12-04): rounder, and uniform edges

RJ's words (2026-12-04, via the orchestrator, verbatim): "on desktop, i like the side panel for navigation and the
breadcrumbs. but i like the "roundness" of the 3rd. I'm not the biggest fan of the left big boarder, keep it uniform
like 1/3"

Kept from round 1: the desktop sidebar (rail, collapse, remembered per device), the breadcrumb top bar, the page header
bands, the tokens and motion above. The phone bottom bar is unchanged.

**Roundness, taken from option C** (`claude/redesign-c-premium-a542fa`): only C's radius scale and its rounded shapes.
C's glass blur, font and palette were **not** taken; they are not needed for the shapes to read.
- Radius tokens: `--radius-sm` 6px (was 4), `--radius-md` 10px (was 6), `--radius-lg` 14px (was 8), new `--radius-xl`
  20px and `--radius-pill` 999px. The Material corner scale is C's (6 / 10 / 12 / 16 / 20, full = a true pill), so
  Material buttons match.
- Pills: every `.button` and Material button (Edit cards, Export CSV, Sign in, Load), the sidebar items, the Collection
  place rows, the Decks toolbar chips, the deck section links (Legend, Champion, Main…), the ownership meter.
- Segmented control: Card view / List view is a pill track with the chosen view as a raised pill (teal icon), as in C.
- Larger radii: panels, tiles, menus, alerts and toasts 14px; dialogs, phone sheets (top corners), empty states and the
  Home step tiles and example panel 20px. Menu items are rounded rows inset from the panel edge.

**Uniform edges, no left stripes:**
- Sidebar: the active item is a filled rounded pill (`--color-sidebar-active`, text 10.10:1); the 3px accent bar at the
  window edge is gone. The pill is the `.nav-indicator` element, so a route change still moves it (H-733 S10).
- Warning alerts (test-data banner, lock-removal notice, editor search notice): one even 1px warning-tinted border all
  round, 14px corners (was a 3px left bar).
- Notices (toasts): one even hairline (was a 3px teal left edge).
- Collection place list: the current place is a filled rounded row; the 3px sliding left bar (H-753) is no longer drawn
  (its element and script stay, hidden), so that row no longer slides between places. *Default, proposed:* fine as is.
- Checked for other left stripes: none left (the remaining 2px underlines are the bottom of tab rows, e.g. the deck
  card panel's Card / Missing tabs, left as tabs).
- Fix found on the way: beside the place panel, Collection's sticky search bar bled 9px over the panel's rounded edge;
  it now bleeds only into the column gap.

Contrast: no colour changed in round 2, so the tables in section 1 hold. Tests: 2173 pass, no test changed in round 2;
build and lint clean. Screenshots: `G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B2/` (`after-*`:
home, dialog, collection, decks, deck-detail at desktop and phone, dark; collection and deck-detail also `-light`).

## 8. Round 3 (2026-12-04): one control corner

RJ's words (2026-12-04, via the orchestrator, verbatim): "let's make it not so fully round, but between what's already
on the search/dropdown and the signin buttons"

Chosen by eye: search and dropdowns were 6px and buttons were full pills, so every interactive control now shares
**`--radius-control: 10px`** (at 36–44px tall). A segment nested 3px inside a track uses **`--radius-control-inner:
7px`**.
- On `--radius-control`: `.button` and every Material button (filled, outlined, text, tonal and protected, via
  `mat.button-overrides`); the Material form-field outline (Sort select); the Collection search box, Type / Set / More
  filter buttons, sort select, icon buttons, Clear all, the filter menu's mode track and menu inputs; the Decks search
  box, select and icon controls; the Decks ownership chips; the deck section links; the Card / List track; the sidebar
  items and their active fill; the Collection place rows and their active fill; the theme toggle; menu items.
- On `--radius-control-inner`: the chosen Card / List segment and the chosen filter-mode segment.
- Kept from round 2: panels, alerts, tiles, menus and toasts 14px; dialogs, sheets, empty states and Home tiles 20px;
  the even 1px borders. They look right next to 10px controls.
- Left fully round (small or circular, *default, proposed*): count badges, removable filter chips (Decks and the
  Collection "Excluded from decks" chip), the ownership meter and sign-in progress bar, radios, avatars, the phone tab
  icon pill, icon-only Material buttons (Material's own circle), and Material's `corner-full` token (slide toggles and
  other M3 pieces).

Tests: 2173 pass, none changed; build clean. Screenshots: `G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B3/`
(Collection and Deck detail at 1440×900 dark and light, Collection on a phone, the Load test data dialog).

## 9. Round 4 (2026-12-04): account and theme at the foot of the sidebar

RJ's words (2026-12-04, via the orchestrator, verbatim): "it looks good. let's move the sign in on the desktop to the
bottom of the left nav drawer, as well as the toggle for light/dark mode"

- **From 40rem** (wherever the sidebar shows), the sidebar ends in a footer below a hairline:
  1. the theme toggle (icon, its tooltip now to the right) beside **Collapse**;
  2. the account control at the very bottom. Signed out it is a full-width outlined **Sign in** (40px on a mouse, 44px
     on touch, 10px corners), and it opens the same Sign in dialog. Signed in it is the full-width account trigger
     (avatar, username, chevron), with the same account menu and the same items.
- The account menu now opens **upward from the trigger's left edge** on desktop (`yPosition above`, `xPosition after`),
  so it never runs off the bottom of the screen or under the rail. On phones it opens as before (upward, ending on
  the right).
- **Rail** (40–64rem always; from 64rem when collapsed): the toggle, Expand and the account stack as centred 44px
  icon buttons. Sign in becomes a person icon, named "Sign in" (the label is visually hidden) with a "Sign in"
  tooltip. Signed in, only the avatar shows, with the account name as its tooltip and accessible name.
- **Top bar from 40rem:** breadcrumbs only.
- **Phones:** unchanged. The header keeps the wordmark and its own theme toggle, and the tab bar keeps the account tab.
  There are two toggle instances in the DOM, but CSS displays only one at any width. There is still one account
  component (one `SyncService.start()`), now placed in the sidebar; it still renders the phone tab.
- Tab order from 40rem: sidebar nav, theme toggle, Collapse, account, then the breadcrumbs and the page.
- Not shown: the signed-in menu in a screenshot. Test data gives no signed-in state, and signing in needs a real email
  link. The menu's position and items are covered by the account-header specs.

Tests changed (they asserted the old header placement):
- `app.spec.ts` SYNC-158 (a): one toggle in the phone header (the only child of `.header-actions`) and one in the
  sidebar footer, with the deferred account control after the toggle.
- `pages/gated-pages.spec.ts` SYNC-009 / AC 46: the header holds only the toggle; the sidebar footer holds the toggle
  and Sign in.
- `core/sync/account-header.spec.ts` SYNC-150 (g): the menu opens above on both widths, `xPosition` before on a phone
  and after from 40rem.

Tests: 2173 pass. In the full run one known timing-sensitive spec (`shared/dialog-history.spec.ts` AC 12) failed
once; it passes alone and is unrelated to this change. Build and lint clean. Screenshots:
`G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B4/` (desktop expanded signed out, collapsed, light, the
Sign in dialog from the sidebar, phone Collection).

## 10. Round 5 (2026-12-04): Collapse as an icon, rows swapped

RJ's words (2026-12-04, via the orchestrator, verbatim): "just keep the Collapse to a simple icon button. switch the
rows for signin and the collapse/theme toggle."

- The sidebar foot now reads, top to bottom: the account control (Sign in, or the account trigger), then one icon row
  with the theme toggle on the left and Collapse on the right (*chosen by eye*: the row is pinned to the bottom edge,
  and Collapse sits at the end, where the sidebar's edge moves).
- Collapse is an icon-only 44px button with the theme toggle's size, 10px corner and muted colour. Its accessible name
  and tooltip are "Collapse sidebar" / "Expand sidebar", with `aria-expanded` as before.
- Rail: the person icon (or avatar), then the theme toggle, then the Expand chevron at the bottom. Phones unchanged.
- Tab order from 40rem: nav, account, theme toggle, Collapse.
- Tests changed: `app.spec.ts` SYNC-158 (a) (the account control now comes before the toggle, and Collapse follows
  the toggle) and `pages/gated-pages.spec.ts` SYNC-009 / AC 46 (the toggle is found inside `app-theme-toggle` now that
  Sign in is the footer's first button). 2173 pass; build and lint clean. Screenshots:
  `G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B5/` (expanded, collapsed, footer close-up; dark).

## 11. Round 6 (2026-12-04): critique fixes, motion and the mobile audit

RJ's words (2026-12-04, via the orchestrator, verbatim): "run the UI-builder and validator to check for any mishaps and
improve movement" and "let's also run an audit through mobile as well". The findings and their Accept checks are in
[[Critique Redesign B 2026-12-04]].

**Built: 32 of 36** (the 30 below, plus RB-16 and RP-10 under Defaulted).

**Fixed (30):**
- **Majors:**
  - RM-01: the nav icons and labels are their own view-transition layer (`sidebar-nav`, `tab-items`), drawn above
    the sliding pill.
  - RM-02: the scrim fades out on `--dur-fast`. Measured: 0 at 104 ms, removed at 125 ms.
  - RM-03: the deck panel has no entrance of its own; 0 panel animations during Card ↔ List.
  - RB-01: the rail is automatic below 80rem and the stored `expanded` / `collapsed` choice wins at any width.
    Measured at 1024: 68 px rail, 4 tiles across.
  - RB-02: the Decks toolbar wraps into two full rows in reading order (search + chips / Lock, Filters … Sort).
    Measured at 1440 expanded: both rows end at 272 and 1398.
  - RB-03: the theme tooltip opens above while expanded and to the right in the rail; no overlap with Collapse.
  - RP-01: `interactive-widget=resizes-content`, plus `--kb-inset` from `visualViewport` that lifts the bottom sheets.
    Not checked on a real phone keyboard.
  - RP-02: on touch screens the rail shows a caption under each icon. Items are 56 px tall; the rail is 5.5rem
    instead of 5rem, so "Tournaments" fits.
- **Minors:**
  - RB-04: toasts centre on the workspace; `--sidebar-current` now lives on `html`.
  - RB-05: the rail uses `matTooltip` instead of `title`.
  - RB-06: the nav icons don't jump when collapsing.
  - RB-07: icon buttons have an outset focus ring.
  - RB-08: the checker uses an 8 px tile, the bar has pill ends, and a single segment has no divider.
  - RB-09: deck section links fade at the overflowing edge (a scroll-driven mask) and snap.
  - RB-10: the breadcrumbs sit on the content edge.
  - RB-11: the brand row is header height, so the hairline runs the full width.
  - RB-12: the example panel labels use the sans eyebrow type.
  - RB-13: the deck test-data banner comes after the header band.
  - RB-15: the place panel's top lines up with the search box.
  - RM-04: the collapse uses the browser's own cross-fade, only faster, so nothing dips.
  - RM-05: empty states fade only.
  - RM-06: the Collection place row slides as a filled bar, and the grid fades in on a place change.
  - RM-07 + RP-03: one pill slides under the phone tabs, with no line on top; the account tab has the pill too.
  - RM-08: the breadcrumb cross-fades on `--dur-fast`.
  - RM-09: an OS theme change switches the whole page in one frame (`theme-switching`). A cross-fade isn't possible
    there, because the stylesheet has already switched by the time the listener runs.
  - RP-06: the hero note aligns with the buttons on phones.
  - RP-07: the wordmark is 44 px tall.
  - RP-08: sheets are 100vw wide and the Top 8 scroller hides its scrollbar.
  - RP-09: the tab focus ring has 10 px corners.

**Defaulted (*default, proposed*, RJ can reverse):**
- RB-01: auto-rail below 1280 px, with the user's choice remembered at any width.
- RB-16: an opaque desktop top bar; phones keep the blur.
- RP-10: the floating Add button uses the 10 px control corner (was 14 px), as listed in §8.

**Skipped, with reasons:**
- RP-05 (phone toast over the app header): it goes against RJ's H-671 rule (2026-11-26) that a notice opens "just under
  the sticky header so it never covers the header or the account control". It needs RJ's call, not a default.
- RB-14 (filled active icons): the icon set has no filled Decks, Collection or Tournaments. Dropping Wishlist's filled
  swap changes WISH-002, so `spec-writer` decides first.
- RP-04 ("Search cards" on phones): this changes SEARCH-010's copy, so it goes through `spec-writer` first.
- RM-10 (sliding Card / List thumb): optional, and skipped as asked.

Tests: 2173 pass, none changed (RM-06's grid fade sits in a helper below `setSort`, so H-733 check 14 still holds).
Build and lint clean. Screenshots: `G:/Projects/RiftboundDeckBuilder/.claude/redesign-2026-12-04/B6/`.

## 12. Round 7 (2026-12-04): the validator's round 6 failures

The validator FAILED round 6 ([[Validation Redesign B 2026-12-04]]) on e2e and four small checks. This round fixes
them. Behaviour and RJ's decisions are unchanged.

**Product fixes:**
- **Wishlist, 6 columns at 1440 (WISH-005, RJ 2026-12-02).** Cause: the 240 px sidebar leaves a 750 px grid at 1440
  beside the 22rem details panel, and a 9rem minimum fits only 4 columns there. Fix (`wishlist-page.scss`): from 80rem the
  tile minimum is a sixth of the grid, held between 6.75rem and the 9rem default. Measured columns (grid width):
  1920 = 6 (1032 px), 1440 = 6 (750 px, 112 px tiles), 1366 = 5, 1280 = 4, 1024 = 3, 768 = 4, phones = 2. That
  keeps "3 at 1024, 4 at 768, 2 on phones". WISH-005's "each at least 9rem (144 px)" sentence no longer holds at 1440
  (112 px). The 9rem minimum was *default, proposed*, so `spec-writer` should update the text (follow-up, not filed:
  no board edits on this branch).
- **Deck detail, ≥ 6 tiles across at 1440 (Brief H-786 R-01).** The first full run found 5, for the same reason as the
  Wishlist (an 8rem minimum beside the sidebar and the deck panel). The same fix is in `deck-detail-sections.scss`: from
  80rem the minimum is a sixth of the grid, held between 6.75rem and `--tile-min`. It now measures 6. Phones keep
  OWN-158's three across, and the h789 R-03 sizes are unchanged.
- **RP-06:** below 40rem the hero's "Free account" note sits on its own row (`flex-basis: 100%`). At 375 it is at
  x 16, under the buttons.
- **10 px corners:** Decks "Clear filters" (`decks-page.scss` `.text-button`, was 6 px), Deck stats "Expand"
  (`deck-stats-compact.scss`, was 6 px) and Deck detail "Rule check" / "More" (`deck-detail.scss` `.text-button`, was
  0) now use `--radius-control`.
- **Reduced motion:** under `prefers-reduced-motion: reduce` the section row's scroll-driven edge mask
  (`section-nav-fade`) is removed, so no animation of any kind runs. The row keeps the plain edge, as in browsers without
  scroll timelines.
- **Reduced motion, page load:** the second full run caught `cold-load` H-733 check 16 failing about 1 run in 8.
  The global reduced-motion block gives every element a 0.01 ms transition, so the sidebar nav icons started two such
  transitions (colour, font-weight) as the active link was set on load. In the sidebar and the phone tab bar the
  duration is now 0 s under reduced motion, so none starts. 10 of 10 repeats pass.
- **RP-08, partly:** the phone sheets are `width: 100%` of the overlay, not `100vw`. **The 10 px strip in a 390 px
  desktop window stays.** It is the page's reserved scrollbar gutter (`scrollbar-gutter: stable` on `html`, H-095
  fix 8), and fixed overlays can't paint over it: a 390 px pane was clipped at 380 in the probe. Real phones have
  overlay scrollbars, so there is no gutter and the sheet is 0-390 (the validator's touch probe). Removing the gutter
  would bring back H-095's sideways shift, which changes behaviour, so this round does not do it.

**Not product bugs (diagnosed):**
- `redesign-h789` R-03 (phone Collection): the 3-across grid is intact (105.7 px tiles at 375, 87.3 at 320). The only
  difference was the place heading's weight, 700 instead of 800: round 1's headline type, as in §1.
- `fade-click` AC 87 (e), 1440 and 375: the click-during-fade behaviour is unchanged. The test's dry run found no
  point with a tile under it after the switch. At 1440, round 6 RB-13 (the guest banner below the deck header) and the
  narrower grid leave only the Legend tile on the first screen. Its middle row falls in the gap above the next heading
  in List view. The dry run now also tries points at 20 % and 80 % of the tile's height.

**Test expectations changed (each changed line has a comment naming the round or finding):**

| Spec | Was | Now | Why |
|---|---|---|---|
| `fade-click` (10 tests) | `.theme-toggle` | `.theme-toggle:visible` | Round 4 / RB-05: one toggle in the sidebar footer, one in the phone header, both in the DOM |
| `fade-click` AC 87 (e) | points across the tile's middle row | also rows at 20 % and 80 % | RB-13 and the sidebar, see above |
| `fade-click` AC 88 (1440) | 1440 x 480 window | made just tall enough to show D1 (about 534 px), scroll range still asserted ≥ 20 | RB-02: two toolbar rows beside the open sidebar push D1 to about 530 px |
| `motion` checks 4 and 18 | `.theme-toggle` | `.theme-toggle:visible` | RB-05 |
| `motion` check 1 (1440, 375) | no `site-header` animation in Card / List | the header's own old/new cross-fade allowed, still no group move | RM-08 gives that cross-fade a `--dur-fast` duration |
| `motion` check 18 (Card / List) | (unchanged, 0 animations) | passes again | the section mask is now removed under reduced motion |
| `redesign-h788` R-01 | wordmark and content at x 32 | header wordmark has no box, sidebar 240, content at x 272, width = workspace − 64 | the workspace shell (round 1) |
| `redesign-h788` R-01 reading pages | left 32 | left 272, still 704 wide | same |
| `redesign-h788` OWN-159 | dialog titles Archivo 800 | 700 | round 1 headline type |
| `redesign-h788` OWN-159 card dialog title | 28 px | 26 px | round 1 type scale: `--font-size-xl` is 1.625rem (was 1.75rem) |
| `redesign-h788` R-06 | `header nav` link | `aside.sidebar nav.site-nav` link | the desktop nav is in the sidebar |
| `redesign-h789` R-03 | heading weight 800 | 700 | round 1 headline type |
| `card-sheet` AC 1 | top corners 8 px | 20 px | round 2 (option C roundness, `--radius-xl`) |
| `card-sheet` AC 20 | centre at 720 − 7.5 | centre at half the overlay's width, which is < 1440 | **the 2.5 px offset is real but correct**: round 1's thin scrollbars are 10 px, not 15, so the overlay is 1430 wide and the dialog is centred at 715 |
| `wishlist` AC 14 / AC 20 | 6 columns | (unchanged) | passes again after the product fix |

**Results:** full `npm run e2e` on port 4311: **167 passed, 1 skipped** (the screenshots-only test), 0 failed (third full
run; the first two found the Deck detail columns and the cold-load race above). Unit: 2173 passed (147 files), no `NG0`
lines. Build clean, lint clean. The 4202 dev server was left running.

**Follow-ups for RJ / `spec-writer` (not filed: no board edits on this branch):**
- WISH-005 / AC 20's "each at least 9rem (144 px)" text: 112 px at 1440 now; 6 columns (RJ's decision) holds.
- RP-08's 10 px gutter strip in narrow desktop windows: removing `scrollbar-gutter: stable` below 40rem would fix it at
  the cost of H-095's no-shift rule. RJ's call.

