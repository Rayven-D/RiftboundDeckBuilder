---
tags: [ui, design]
status: decided
date: 2026-11-24
---
# Design Direction

> **H-1420 (RJ 2026-12-13, "Bugs + all copy as proposed"):** strings in this note that changed since: the sidebar has no "Workspace" eyebrow; Tournaments shows no "Winning decks will appear here." line; Home's How it works tiles have no subtitles.

Owner: **builder** with RJ; `ui-engineer` advises (briefs, critiques, proposals). **Since 2026-12-04: the workspace redesign (Redesign B, next section) on top of Direction A.** Status before that: **decided 2026-11-23: direction A (Table Tool)**; accent is **teal `#14B8A6`** since 2026-11-24 (was blue `#378ADD`, see "Fluid pass and teal accent"), with the changes listed under "Decision" below.

Hard limits for every direction ([[Riot Developer Rules]], [[Product Vision]]): our own visual
identity, **no Riot or Riftbound logos**, nothing designed to look like Riot's official site or
the game's UI, and no "official" wording. Card art from the API is allowed and is the visual
centrepiece. The Legal Jibber Jabber notice always sits in the footer.

## Workspace redesign (RJ, 2026-12-04, Redesign B)
**This section wins over the older sections below where they disagree** (header tabs, account top right, corners,
accent left-edge bars). ADR: [[ADR-0011 Workspace Redesign]] (`accepted`, RJ 2026-12-06, H-827). Full build record,
tokens and the seven rounds: [[Redesign Option B 2026-12-04]]; audit: [[Critique Redesign B 2026-12-04]];
checks: [[Validation Redesign B 2026-12-04]]. Build H-820.

**RJ's words (2026-12-04, chat):**
- "look like a professional enterprise application with smooth animations, ease out transitions, and overall a better
  experience for the user"
- "on desktop, i like the side panel for navigation and the breadcrumbs. but i like the "roundness" of the 3rd. I'm
  not the biggest fan of the left big boarder, keep it uniform like 1/3"
- "let's make it not so fully round, but between what's already on the search/dropdown and the signin buttons"
- "let's move the sign in on the desktop to the bottom of the left nav drawer, as well as the toggle for light/dark
  mode"
- "just keep the Collapse to a simple icon button. switch the rows for signin and the collapse/theme toggle."

**What that means (RJ's choices):** a left sidebar for navigation on desktop with breadcrumbs in a slim top bar;
rounder shapes than Direction A but no full pills on controls; even 1 px borders all round (no thick left-edge bars on
alerts, notices or the active nav item); at the foot of the sidebar, Sign in (or the account menu) above one row of
icon buttons, theme toggle and Collapse. Phones keep the bottom tab bar.

**Builder and ui-engineer values, *default, proposed*** (details in [[Redesign Option B 2026-12-04]] §1 and §7–§12):
- Corners: `--radius-control` 10 px on every interactive control (buttons, inputs, selects, tabs, sidebar items, menu
  rows), `--radius-control-inner` 7 px for a segment nested in a track, 14 px panels, alerts, tiles, menus and toasts,
  20 px dialogs, sheets and empty states. Small round things (count badges, filter chips, meter, avatars, icon-only
  buttons) stay fully round.
- Surfaces: a darker sidebar step (`--color-sidebar`, `-hover`, `-active`) and graphite canvas / surface / raised
  tokens; teal accent unchanged (H-258). Headlines Archivo at normal width, weight 700.
- Layout: the sidebar is 240 px and collapses to a rail; it is a rail automatically below 80rem (1280 px) unless the
  user chose, and the choice is remembered per device. Opaque top bar on desktop; phones keep the blur. Wishlist and
  deck detail tile minimums shrink from 80rem so 1440 keeps 6 across.
- Motion (round 6): nav labels draw above the sliding active pill; collapse uses a fast cross-fade; dialog scrims fade
  out on `--dur-fast`; the deck panel has no entrance of its own; reduced motion runs zero animations, scroll-driven
  masks included.

## No middle dot separators (RJ, 2026-12-11)
**RJ decided (chat, 2026-12-11):** remove the `·` (middle dot) separator from UI text ("yeah i hate it. i want to remove it"), and "Go with idea B (layout does the separating) i like those chips too". No `·` separates parts in any UI text, `aria-label` or CSS `content`. This section wins over older text here that quotes a dot (for example the deck source line under "Decision").

**Idea B rules, *default, proposed*** (every string mapped in [[Brief No Middle Dot]]):
- A label followed by a count or qualifier gets a chip: "Missing" [32 copies], "Main Deck" [37 / 40], "3 cards selected" [6 copies]. The chip is `app-meta-chip`: a neutral tint `--color-chip-bg` (8 % of `--color-text`), `--color-text-muted`, 12 px weight 600, fully round. It has a visually hidden ", " for screen readers and is never on card art.
- Item + attribute rows: the name left, the attribute muted and right-aligned ("Main binder" ... "3 copies"). When the row has a trailing control or two or more attributes, the attribute goes on a muted second line instead.
- A value made of parts: one part per line, the later lines muted (the deck source date under the event name).
- Lines of separate facts: separate items in a wrapping flex row with `gap: var(--space-3)`, no glyph.
- Browser tab titles only: `<page> | Rift Builder`. Plain-text-only strings (tooltips, `aria-label`, notices, messages) use a comma or brackets ("Ion Arc (OGN-012)").

## Decision (RJ, 2026-11-23)
- **Direction A, Table Tool**, with a **blue accent `#378ADD`** (RJ changed it from teal `#1D9E75` on 2026-11-23). Light mode uses `#185FA5`. Labels on the blue fill are dark navy `#031A33` (4.9:1). Accent as *text* on slate uses the lighter `#85B7EB` (`--color-accent-text`), because `#378ADD` is only 4.0:1 on the surface. Dark slate surfaces: bg `#1b1f24`, surface `#242a31`, raised `#2d343c`, border `#343c45`.
- **Ownership label borrowed from B/C:** a chip ("1 of 3 available"; "3 of 3 locked in" in a locked deck, SPEC-005 v0.3 / SPEC-008 SHARE-040) with a state icon. Fully available is filled with the blue accent; partly available has an accent outline; none available is a plain outlined chip. Always text plus icon (SPEC-005 OWN-033).
- **Deck source line is secondary:** the "1st, Regional Championship: Europe · dates" line under a deck name is small (`--font-size-xs`) and muted, read as a description rather than a heading.
- **Import is the main action:** it moved out of the tabs to the far right of the header as a raised, accent-filled button with an upload icon. Tabs are now Your decks, My collection, Tournaments.
- **Angular Material (M3) is allowed** (RJ: "don't be afraid to use it"). It is themed from the accent (`web/src/_theme-colors.scss`, generated by `ng generate @angular/material:theme-color`) with its corner tokens set to the same 4 / 6 / 8 px radii *(superseded by Workspace redesign, 2026-12-04: 10 px controls, 14 px panels, 20 px dialogs)*, and its surfaces mapped to the slate tokens.
- **Icons:** inline SVG from Material Symbols (Apache 2.0) through `app-icon` (`web/src/app/shared/icon.ts`); only the icons in use are shipped, instead of a 4 MB icon font and with no Google Fonts request.
- **Built (branch `loop/ui-direction-a`):** theme and tokens, header, `app-ownership-chip`, `app-card-tile` (full / partial left-to-right / none treatment, 1 px divider at the fill edge), `app-deck-heading`, and a preview page at `/styleguide` (sample data, not in the nav).

## Fluid pass and teal accent (RJ, 2026-11-24)
H-085 (filed as H-065 at first; that ID is a different item on `dev`), branch `loop/H-065-fluid-ui`. RJ asked for "something fluid, but that doesn't hinder the actual user experience" and picked: fluid pass + home redesign, a teal or green accent instead of blue, and a fixed bottom tab bar on phones. **This replaces the blue `#378ADD` accent.** Direction A otherwise stands (slate, Archivo, 4/6/8px radii, chips with text + icon).

**Accent (WCAG contrast measured against the slate tokens):**
| Token | Dark | Ratios | Light | Ratios |
|---|---|---|---|---|
| `--color-accent` (fill, borders, owned) | `#14B8A6` | bg 6.65, surface 5.82 | `#0F766E` | bg 5.05, surface 5.47 |
| `--color-accent-contrast` (label on fill) | `#042F2E` | 5.81 on fill | `#FFFFFF` | 5.47 on fill |
| `--color-accent-text` (accent as text), `--color-focus` | `#2DD4BF` | bg 8.90, surface 7.78, raised 6.76 | `#0F766E` | bg 5.05, surface 5.47, raised 4.65 |
| `--color-accent-hover` | `#2DD4BF` | label 7.77 | `#115E59` | white 7.58 |

- **Teal is final** (RJ, 2026-11-25, H-258). The green alternative and the `/styleguide` Teal / Green switch were removed; there is no `data-accent` attribute and no green-only tokens.
- Material theme regenerated from `#14B8A6` (`ng generate @angular/material:theme-color`). Favicon front card `#14B8A6`; `favicon.ico` (16/32/48) and `apple-touch-icon.png` (180) re-rendered from the SVG with headless Edge. `theme-color` meta has dark `#1b1f24` / light `#f4f6f8` variants.

**Motion tokens** (`styles.scss`): `--ease-out` cubic-bezier(.2,.8,.2,1) for UI, `--ease-enter` cubic-bezier(.22,1,.36,1) for entrances, `--dur-fast` 120ms, `--dur-med` 220ms, `--dur-slow` 600ms, `--shadow-rest` / `--shadow-lift`. Motion distances (H-734, [[Brief H-733 Motion Fluidity]]): `--move-rise` 6px (route rise, small enters), `--move-shift` 12px (Previous / Next direction cue), `--move-enter` 8px (dialogs rise, notices come down). In-page changes that animate use `shared/scoped-transition.ts` (`startScopedTransition`: a class on `<html>` picks the view-transition CSS; nothing under reduced motion, during another transition, or while a dialog / menu is open); one-off enters use `shared/motion.ts` `playEnter`; every `MatDialog.open` spreads `DIALOG_MOTION`.
- Buttons (`.button`, Material buttons) step up 1px on hover and press in (`translateY(1px) scale(.98)`, 90ms) on click. Linked cards with `.lift` (home step tiles, Import option cards) rise 2px with a deeper shadow. Whatever rises keeps the pixel rows it left under the pointer, or it trembles there (H-1897, H-1898; the card's border width goes in `--lift-edge`). A button's height is its least height: at large text sizes it grows with its label; the Collection place name gets its own row above the tools then, and the band on a card grows (H-1842). A button's icon is level with its text, and a filled button's label is at least 4.5:1 against its fill at rest, hover, focus and pressed, in both themes (H-1954; *default, proposed*). `.zoom-art` scales card art 1.03 inside its frame (home example tiles, Top 8 Legend cards). Hover moves only for a fine pointer. Focus rings are never animated.
- **Reduced motion:** one global block: animations and transitions jump to their end (delays removed, so nothing stays hidden), hover/press transforms off, route transitions skipped.
- **Route transitions:** Angular `withViewTransitions()` (skipped on first load and under reduced motion via `onViewTransitionCreated`). Only `<main>` (`view-transition-name: main`) fades out in 120ms and rises 6px into place in 220ms. The header (`site-header`) and phone tab bar (`tab-bar`) have their own names and don't animate.

**Shell:**
- *(Superseded on desktop by Workspace redesign, 2026-12-04: above 40rem the nav tabs, wordmark, account and theme toggle are in the left sidebar and the header is a breadcrumb bar, opaque; below, the phone shell is unchanged.)* The header is sticky and translucent slate with a backdrop blur. Its bottom border appears once the page has scrolled. Its row is limited to `--content-max-width` with the same side padding as `main` (`--content-gutter`), so the wordmark and Import line up with the page content's edges at every width. `scroll-padding-top` keeps focused elements clear of it. Nav tabs are 44px tall.
- **Phones (< 40rem)** *(2026-12-04: phones keep this shell, but the header now also holds the theme toggle at top right, the bar has five tabs with the account as the fifth, and the active tab is a filled pill, not a top accent bar; see SYNC-150 (g), Workspace redesign)*: the header holds only the wordmark. A **fixed bottom tab bar** has Decks (playing_cards), Collection (stacks), Tournaments (trophy, new icon) and Import (upload, in an accent-filled icon pill with an accent label). Each tab is 64px tall with an icon over a short label. The active tab gets the accent color, a short accent bar on its top edge, and `aria-current="page"`. The bar pads for `env(safe-area-inset-bottom)` (`viewport-fit=cover`), and the page reserves room below the footer, so the Legal Jibber Jabber notice sits above the bar. The top tabs and the bar are both `nav aria-label="Main"`, but only one is ever displayed.

**Widths and page header (H-788, R-01 / R-05; RJ picked the review's top 10 on 2026-12-01; values *default, proposed*).** App pages use `--content-max-width: 88rem` with a 2rem gutter from 64rem (header, main and footer share it). Reading pages (What's new, Privacy) keep their text to `--reading-max-width: 44rem`, left-aligned to the content edge. Every page header has the same parts and spacing: optional back link (accent text, arrow, destination name, 44 px hit area), a title row with the `h1` (28 px; 24 px on phones) and its actions at the right, an optional one-line lede and count line, then `--space-5`. While a list loads for more than 200 ms it shows a skeleton in its real layout (surface-raised blocks, no shimmer).
- Built (H-788): `--content-max-width` is the content width; the gutters sit outside it. The back link is the shared `app-back-link`; the title row is `.page-title-row` with `.page-actions`; lede and count use `.page-lede` / `.page-count` (styles.scss). Skeletons render whenever a page is loading and the CSS class `skeleton-delayed` reveals them after 200 ms with a compositor-run opacity step, so they appear even while the main thread is busy (root cause and fix: `web/src/app/shared/skeleton.ts`).

**Density and entries (H-789; R-03, R-11, R-20, R-21, R-53, R-27, R-32. RJ 2026-12-01: "3-across compact grid", "Yes, everywhere", "One button with a menu", "full color with Indeck ribbon or badge", "yes - keep it to the username"; everything else *default, proposed*).**
- **One compact tile on phones (40rem and below):** Deck detail Card view, Collection and the deck editor's search results are three tiles across, 8 px apart (109 px wide at 375 with an overlay scrollbar, about 91 px at 320). The tile is the art; overlays are 20 px tall at 12 px weight 600, 4 px in from the art edge (**H-1200, RJ 2026-12-09: the `×N` badge is no longer an overlay of this kind: it is at the bottom right (RJ: "Move it to the bottom right"), 4 px in, 26 px tall at 14 px, stacked 28 px up above the bottom-left chip or pill, rule COLL-125 v0.25.1**); Deck detail adds the ban label top left ("Banned" / "Ban soon") and the state chip with the short count ("1 of 3") bottom left; Collection has its one-line deck band; the editor has the **In deck** badge bottom left and a full-width 44 px outlined icon-only **Add** under the art. Names, types and ownership text move to the accessible name and the sheet. Above 40rem nothing changes.
- **In deck badge (DECK-146):** an accent pill (`--color-accent`, label `--color-accent-contrast`) with a 14 px check and "In deck", bottom-left of the art, a badge and not a ribbon, apart from `×n` (which counts the copies in the draft, DECK-125). Result art is always full colour.
- **Add deck (OWN-157):** above 40rem one filled **Add deck** button (add icon, 18 px chevron) in the title row opens a menu: New deck (edit icon), Import deck (upload icon). On phones the page FAB **Add deck** opens the "Add deck" sheet: two 56 px rows, icon, label and a muted hint ("Build it card by card", "Paste or upload a deck list").
- **Collection phone header (COLL-121):** the location switcher is the heading row (place icon, name in Archivo 800 *(700 since the Workspace redesign, 2026-12-04)* at 20 px, chevron; "Location: <place>"), Export CSV at the right; the count line 2 px under it; the search row is pinned under the site header with an always-on 1 px edge. The `h1` stays, visually hidden.
- **Example panels:** Home's last band and Tournaments (CAT-080; no line above it since H-1420) use one wrapper, `figure[app-top-eight-figure]`: caption "Rift Builder / Tournaments" with the chip "Real results", a visually hidden sentence, an inert body. Home's other panels carry the chip "Example" (H-2000).
- **Phone account tab (SYNC-150 v0.25):** a 28 px avatar in the icon slot and the username as the tab label (same label style as the other tabs, ellipsis in its column); "Account" with the person icon when there is no username.

**Home:**
- *(Superseded 2026-12-01 by H-787, see "Home rework" under Home page below: no viewport-tied heights, a shorter entrance.)* The hero fills the first screen on desktop and tablet (`100svh` minus the header), with its content centered and a bigger ownership fan (11rem cards). "Free" is now a quiet note beside the two buttons.
- **Removed:** the "Decks → Collection → Tournaments →" arrow-link row under the hero, because it duplicated the nav.
- **Entrance, once per page load** (only the first home visit, not on return): the headline lines, lede and actions rise in with an 80ms stagger. The fan pile rises in, the front card is dealt right and the back card left (the TCG metaphor). Then the 1-of-3 card fills left to right to ⅓ and the 3-of-3 card fills fully (`app-card-art` `animateFill`), and the chips appear. Done by about 1.47s. It is CSS only and the resting style is the end state, so the content shows if the animation doesn't run. It uses transform, opacity and clip-path only, so nothing shifts.
- Below the hero, every section is a band with the same top border and vertical rhythm (`--band-space`) on the same content edges. The step tiles are now cards in their own "How it works" band. Ownership and Winning decks are each at least `min(80svh − header, 44rem)` tall on desktop, content centered. RJ's earlier rules hold: both panels have the same width, Winning decks is no taller than Ownership, Winning decks keeps panel left / copy right, and the Legend cards stay full, 8 across on desktop, swiping on phones.
- The Top 8 panel is always open: one event, nothing to open or close, no motion (H-2000, H-1981).
- Nothing fades in on scroll. No parallax, tilt, WebGL or stock photos, and no new dependencies.

**Import:** each option card accepts a dropped file. While a file is dragged over it, the card shows an accent outline and tint and reads "Drop to import". Dropping opens that card's dialog with the file loaded through the dialog's single upload path (`loadFile`: same checks, same messages). The dialog's text box also accepts a dropped file. A file dropped beside the cards is ignored instead of opening in the browser. Keyboard and click paths are unchanged.

**Empty states:** the faded deck-stack mark (`app-deck-mark`, shared with the hero fan) sits above the heading, with more padding and a centered action row.

**New UI strings** (for RJ): "How it works" (visible eyebrow on the steps band; it was already the nav's accessible name), "Drop to import" (Import card while dragging), "Accent", "Teal", "Green" (`/styleguide` only). The tab bar labels reuse the existing nav labels plus "Import".

## Screen names (RJ, 2026-11-23)
- Tabs and page titles are **Decks** and **Collection** (were "Your decks" and "My collection"). "Collection" over "Cards": "Cards" reads as a database of every card (a likely later feature), while Collection is what you own and matches the Import card's title.
- In running text and buttons, keep plain sentence wording: "Add to your decks", "In your decks", "one click into your decks".

## Home page and headline font (RJ, 2026-11-23)
- Reference: riftatlas.com (layout ideas only; our own identity). Ideas came from ui-builder; RJ picked:
  - **`/` is the home page for everyone** (was a redirect to `/decks`); the wordmark links home; unknown paths go home.
  - **Headline:** "Know what you own. / Own what you need." (second line in `--color-accent-text`).
  - **Hero visual: ownership fan** (`pages/home/ownership-fan.ts`): three tilted placeholder cards (missing, 1 of 3, 3 of 3) with their chips, our deck-stack mark faded behind. Real card art drops into the same `app-card-art` later.
  - **Headline font: Archivo**, self-hosted (`@fontsource-variable/archivo`, OFL, no Google Fonts request), heavy (800) and semi-expanded (112%) *(superseded by Workspace redesign, 2026-12-04: normal width, weight 700)*, via `--font-display`. Used for h1, h2, `.display` and the wordmark; body text stays the system font.
- Page sections: hero (two import buttons, "Free" (RJ, 2026-11-23; was "Free · No account · Stored in your browser"), arrow links); three step tiles with dividers (Add your cards, Add a deck, See what's missing); "Ownership" feature with a framed example deck panel; "Winning decks" feature (panel left of the text, same size as Ownership's): one real event, always open, its Top 8 as full Legend cards with placing and Legend name (`pages/home/top-eight-panel.ts`; placings only, no stats, no player names; H-2000). Example content is labelled "example".
- Shared pieces added: `.eyebrow` (mono uppercase label), `.arrow-link` (text link with →), `app-card-art` (ownership image treatment, used by the tile and the fan), `sampleCardArt()` (abstract placeholder art).
- Not copied on purpose: Rift Atlas's font, cyan, wording; Play / Sealed; a card search box (no card data yet); language picker; anything popularity-based. (Riot's domain symbols were on this list until 2026-12-24, when RJ decided to release copies of Riot's card symbols once tested: [[Card Symbols and Keyword Tags]], [[ADR-0018 Riot Icons and Keyword Colors]]. Riot has not allowed it.)
- Later ideas from ui-builder, not built yet: returning-user summary in the hero ("3 decks · 412 cards · Continue"), card search with a Ctrl+K hint once card data exists, footer Privacy / About / Contact, a dismissible "Card data coming soon" banner, `kbd` hints.
- **Home rework (H-787, 2026-12-01; [[Home Page]] SPEC-017, [[Brief H-786 Home and Redesign]] §1; R-40).** Built on `loop/H-787-home-rework`. Supersedes the section list above.
  - **Order:** hero → How it works → Deck building + stats → Collection folders → Wishlist → Locks and history → Winning decks (always last) → footer. One `h1`; each band is a `section` labelled by its `h2`. Same page signed in or out (RJ, R-42); no sign-in panel, no "Your decks" strip.
  - **Layout:** no `100svh` / `80svh` heights; `--band-space` is `clamp(2.5rem, 1.5rem + 4vh, 5rem)`. Hero two columns from 40rem (`minmax(0, 36rem) 1fr`), one column on phones. `h1` `clamp(2.25rem, 1.5rem + 3vw, 3.125rem)`, each line `text-wrap: balance` (the brief's 3.5rem cap wrapped each line in the 36rem column at 1440, so it is 3.125rem). Fan cards 9rem from 64rem, 8rem from 40rem, 7rem on phones. Showcase bands: copy and panel `0.8fr / 1.2fr` from 64rem (`1fr 1fr` from 40rem), sides alternate right / left / right / left / right through `grid-template-areas` (no CSS `order`); phones: copy, action, then panel.
  - **Measured (Playwright, signed out):** 1440×900: hero bottom 339 px from `main`, band 3 `h2` top 830 px. 375×812: hero buttons end at 425 / 485 px, `h1` "Know what / you own." "Own what / you need.". No horizontal scroll at 320 px; band actions 44 px; light and dark both checked.
  - **Panels** *(seven since H-2000, with real cards: [[Brief H-2000 Home Real Cards]] has the current list)***:** real shared components with static example data (`pages/home/home-examples.ts`): `app-deck-tile` + `app-deck-stats-compact` (`[expandable]="false"`, new input); `app-place-rail` + `app-collection-tile` with the deck band; two `app-wishlist-tile`; `app-lock-badge` + two `app-version-row` (new, extracted from Version history, which uses it too); `app-top-eight-panel`. Each panel body is `inert` with `pointer-events: none`; the `figcaption` ("Rift Builder / … · example") stays outside and carries a visually hidden one-sentence text alternative. Panels are container-query sized (deck tile and stats side by side from a 36rem panel; rail and tile from 28rem). No hover effect on panels.
  - **Actions:** Add to your collection `/collection?add=1`, Import deck `/decks?import=1`; steps as before; Build a deck `/decks/new` (signed out it shows "New deck" with the sign-in panel, so the link stays), Open Collection, Open Wishlist, Open Decks. Removed: See winning decks `/tournaments` (H-1192, RJ 2026-12-10: no links to Tournaments), "Deck view is coming soon", "Import your cards", the `/styleguide` link, "Coming soon:".
  - **Entrance:** signed-out first Home render per page load only (gate state read once from the sync log), 780 ms in total: lines and lede rise `--dur-med` at 0 / 60 / 120 ms, actions at 180 ms, fan deal-in 120–420 ms, ownership fill 420–660 ms, chips 660–780 ms. Signed in, on return or with reduced motion: final state at once. Nothing on scroll.

## Corners (RJ, 2026-11-23, later the same day)
> **Superseded 2026-12-04** by "Workspace redesign" above (10 px controls, 14 / 20 px panels and dialogs, no square accent edge).
- *(Superseded 2026-12-04 by Workspace redesign.)* Square corners felt too sharp. Now a slight radius: **4px** small controls and chips (`--radius-sm`), **6px** buttons and card art (`--radius-md`), **8px** cards, panels and dialogs (`--radius-lg`). Material corner tokens match (buttons 6px, dialogs 8px, inputs 4px).
- Nav tabs round the **top corners only**, so the active tab's 2px underline stays straight (earlier feedback).
- Import cards keep their left (accent) side square so the blue edge is a straight bar; only the right corners are rounded.

## Import screen (RJ, 2026-11-23)
- Two clickable cards (whole card is a button, with icon, accent edge and chevron): **Collection**, "Import cards to your collection", and **Deck**, "Import deck lists to your decks". Each opens a dialog (**Import collection** / **Import deck**).
- The dialog has a text box to paste into; Import deck also has an **Upload file** button for CSV, Excel (.xlsx) or text (Add to your collection has none since H-1139, RJ 2026-12-10: files come through the Add menu's Import or a drop). An upload is written into the text box (one line per row) so it can be checked and edited the same way. Every line needs a number then the name: `1 Name` or `1x Name`; CSV / Excel rows follow the same rule. Live summary: cards and lines found, lines that need fixing (with line numbers), and section totals for decks. Bad lines are left out; Continue needs at least one good line.
- Until card data and storage exist, Continue shows the parsed list on the Import page marked "Not saved yet". Empty states link to `/import?type=collection` or `?type=deck`, which opens that dialog.
- Excel support (`read-excel-file`, MIT) is loaded only when an .xlsx is picked.

## Notices (snack bars): top of the page (RJ, 2026-11-26, H-671)
- RJ, in chat: "Let's also display the notices at the top of the page instead of the bottom, on all formats (mobile, tablet desktop)" and "All notices, not just the deck ones. All notices will move to the top." **Every notice opens top-centre: just below the sticky header, and on phones with no dialog open over the top bar** (spec: [[Accounts and Sync]] SYNC-161, (i) since H-1460). This **supersedes** the bottom placement and its clearances in [[Brief H-101]] (lift over the phone tab bar), [[Brief H-245 H-246 H-247]] and [[Collection Components]] (notices above the floating Add / Import button): a notice is no longer at the bottom, so nothing at the bottom keeps room for it.
- **Builder defaults, not RJ's words:** offset = `--header-height` + `env(safe-area-inset-top)` + `--space-2` (7 px under the header measured at 768 and 1280, and on phones with a dialog open); on phones with no dialog open `env(safe-area-inset-top)` + `--space-1`; the pane is click-through; one `NOTICE_POSITION` constant (`shared/sync/notice.ts`, via `noticeOptions()`) is the only place the position lives, and a unit test scans every `snackBar.open(` in `web/src/app` for it. A notice raised from a full-screen dialog shows above it. Kinds, text, lifetime and actions (SYNC-087) are unchanged.
- The styleguide toggles for the lock (`styleguide-page`) follow the H-670 states: an incomplete deck's toggle is operable with hidden reason text, not `aria-disabled`.

## Footer notice (RJ, 2026-11-23)
- Riot's Legal Jibber Jabber statement keeps Riot's wording (it is the required notice, [[Card Data & Images]] #6) but is set at the extra-small size with tight padding, so it takes one or two lines.

## Deck stats chart colours (H-730, measured 2026-12-01)
Tokens `--chart-*` in `web/src/styles.scss`, values from [[Brief H-731 Deck Stats Chart]] §1 (*default, proposed*, the ui-engineer's; RJ has not chosen them). SPEC-005 OWN-136 (b) asks for each domain fill at 3:1 or better against the surface it sits on (WCAG 1.4.11). Ratios per WCAG 2.1 relative luminance; the chart sits on `--color-surface`, the tooltip on `--color-surface-dialog`. Each category also has its own fill pattern (brief §2), so colour is never the only signal.

| Token | Light | vs #ffffff | Dark | vs #242a31 | vs tooltip #2d343c |
|---|---|---|---|---|---|
| `--chart-fury` (solid) | `#b3261e` | 6.54 | `#e0554a` | 3.84 | 3.34 |
| `--chart-mind` (stripes /) | `#2b6cb0` | 5.42 | `#4a8fe0` | 4.34 | 3.77 |
| `--chart-body` (stripes \) | `#c26a00` | 3.92 | `#d3711c` | 4.24 | 3.69 |
| `--chart-calm` (dots) | `#23995a` | 3.64 | `#2fa866` | 4.77 | 4.14 |
| `--chart-chaos` (crosshatch) | `#7a3fb0` | 6.63 | `#a47be6` | 4.52 | 3.93 |
| `--chart-order` (horizontal stripes) | `#8f7000` | 4.68 | `#ab8c18` | 4.48 | 3.89 |
| `--chart-none` (vertical stripes) | `#6b7580` | 4.69 | `#9aa3ad` | 5.66 | 4.93 |
| `--chart-unknown` (checker) | `#8a939d` | 3.12 | `#7b8692` | 3.91 | 3.40 |
| `--chart-unmapped` (large dots) | `#6b7580` | 4.69 | `#9aa3ad` | 5.66 | 4.93 |

Two-domain categories are diagonal bands of both colours. The pattern ink and the segment divider are the surface colour (`--chart-ink`). Neighbouring segments cannot reach 3:1 against each other (1.01 to 1.82), so they are told apart by pattern, the divider and the names (brief §1).

## Domain colour swatches (H-965, SEARCH-056, measured 2026-12-09)
Since [[Card Symbols and Keyword Tags]], the swatch is the mark only with the icon switch off; with it on, a rune disc takes its place (SYM-020, SYM-031).
A 10 px circle before each Domain option (desktop menu, phone Filters sheet) and before the text of a domain chip (a Fits chip: one per domain). It reuses the `--chart-*` tokens above unchanged (*default, proposed*; RJ has not OK'd the hex values, Open question 9), matched by domain name case-insensitively. No domain, Unknown and a domain with no token show no swatch; the space stays reserved on options. `aria-hidden`, not focusable, same fill selected or not. Component: `web/src/app/shared/search/domain-swatch.ts`. Ratios per WCAG 2.1 relative luminance (WCAG 1.4.11, 3:1). Surfaces: desktop option panel = `--color-surface-dialog` (dark `#262b31`, light `#ffffff`); phone sheet = `--color-surface` (dark `#1d2126`, light `#ffffff`); chip and sheet option button = `--color-surface-raised` (dark `#262b31`, light `#e9edf1`); selected sheet option = `--color-accent` (dark `#14b8a6`, light `#0f766e`).

| Swatch | Light fill | panel / sheet | chip / option | on accent | Dark fill | sheet (`#1d2126`) | panel, chip, option (`#262b31`) | on accent |
|---|---|---|---|---|---|---|---|---|
| Fury | `#b3261e` | 6.54 | 5.56 | 1.19 | `#e0554a` | 4.29 | 3.78 | 1.52 |
| Mind | `#2b6cb0` | 5.42 | 4.61 | 1.01 | `#4a8fe0` | 4.85 | 4.28 | 1.34 |
| Body | `#c26a00` | 3.92 | 3.33 | 1.40 | `#d3711c` | 4.74 | 4.18 | 1.37 |
| Calm | `#23995a` | 3.64 | 3.09 | 1.51 | `#2fa866` | 5.33 | 4.70 | 1.22 |
| Chaos | `#7a3fb0` | 6.63 | 5.64 | 1.21 | `#a47be6` | 5.05 | 4.45 | 1.29 |
| Order | `#8f7000` | 4.68 | 3.98 | 1.17 | `#ab8c18` | 5.01 | 4.41 | 1.30 |

Every swatch is at least 3:1 (lowest 3.09, light Calm on a chip; dark panel ratios equal the dark chip column, lowest 3.78) on every surface it sits on unselected, so no outline is needed there. The one failure is a **selected sheet option**, whose fill is the accent (1.01 to 1.52). Fix: the sheet swatch has a 1 px ring in the option's label colour (`box-shadow: 0 0 0 1px currentColor`), which is `--color-text` on raised (high contrast) and `--color-accent-contrast` on the accent (dark 5.81, light 5.47). The ring is on every sheet swatch, selected or not, so the swatch looks the same in both states. Tokens unchanged. Forced-colors: the fill may drop; labels carry the meaning.

## Candidate directions (kept for history)

### A. Table Tool (calm utility)
Quiet dark-slate surfaces, one cool accent, system fonts, and dense, readable lists. The card images
supply all the colour, and the chrome stays out of the way. It's optimised for a phone at the game
table: big tap targets, sticky filters, and owned/missing shown with icon + colour + text. It's the
lowest effort, the most clearly "not Riot", and it ages well.

### B. Binder (collector's feel)
Warm neutral paper and leather tones, with cards in sleeve-like tiles on a binder-page grid. A
completion % shows as a thin progress bar on each deck tile, and a serif is used for headings only.
It feels personal and collection-first. There's a moderate risk of looking busy, so keep the
ornament minimal.

### C. Scoreboard (event-forward)
High-contrast dark theme with bold sans headings and placing labels ("1st", "Top 4") as strong
badges, plus an event timeline on Tournaments. It celebrates the players and results (Riot rule 8:
honour, don't shame). We must take care that it doesn't drift toward the game's own
fantasy-UI styling.

## Decisions taken in the scaffold (H-009, 2026-11-23)
- **Stack:** Angular 22.3 standalone components and signals, zoneless (the v22 default), lazy-loaded
  routes, SCSS, strict TypeScript, no SSR ([[ADR-0001 Tech Stack]]).
- **Routes:** `/decks` (default), `/decks/:id`, `/collection`, `/import`, `/tournaments`. Unknown
  paths redirect to `/decks`. Route params bind to component inputs.
- **Shell:** a plain-text wordmark "Rift Builder" (renamed 2026-11-23; was "Riftbound Deck Builder", then briefly "Rift Decks") (no logo, no imitation of official
  lettering), a nav list, a skip link, `<main>`, and a footer with the Legal Jibber Jabber notice.
- **Tokens:** CSS custom properties in `web/src/styles.scss`. The neutral palette is dark by default
  and follows `prefers-color-scheme` for light. There's a 4px spacing scale, radii, system font
  stack, and `--owned` / `--missing` colours (never colour alone in the UI: always pair with
  text or an icon).
- **Card images:** a `--card-aspect-ratio: 63 / 88` placeholder (standard TCG card size, *to
  confirm* against the images the API serves), plus a `.card-image` class that reserves space to
  avoid layout shift.
- **Config:** `apiBaseUrl` in `web/src/environments/` (dev `http://localhost:3000`, prod `/api`),
  exposed via the `API_BASE_URL` injection token. Front-end config is public, so it never holds
  secrets or keys.
- **Quality:** ESLint (angular-eslint, including template accessibility rules) and Vitest with jsdom
  (no browser needed). Scripts: `npm run lint`, `npm run build`, `npm test`.
- **Copy:** no metagame language (win rates, tiers, "meta" scores) in the UI ([[ADR-0003 Tournament Results Only]]).

## Name and favicon (RJ, 2026-11-23)
- **Product name: Rift Builder** (RJ, 2026-11-23; briefly "Rift Decks", dropped the same day because a Riftbound site called riftdecks already exists). Replaces "Riftbound Deck Builder" in the wordmark, page titles and the Legal Jibber Jabber notice. This also follows the Riot rule that trademarks can't be used in project names or domains ([[Card Data & Images]] #8); "Riftbound" is a Riot trademark. The repo and folder keep their names.
- **Favicon:** an original deck mark: three stacked square-cornered cards, blue front card (`#378ADD`) with two slate cards behind, dark outline so it reads on light and dark tabs. Files in `web/public/`: `favicon.svg` (source), `favicon.ico` (16/32/48), `apple-touch-icon.png` (180, slate background). No Riot marks.

## RJ feedback
- 2026-11-23: Simplify buttons. Square corners (`border-radius: 0`) on nav links and `.button`. The active nav state is a straight 2px bottom border in the accent colour (previously a curved inset shadow inside a rounded box).
- 2026-11-23: Page descriptions limited to one short line. "Decks I can build" renamed to **Your decks** (nav, title, back link).
- 2026-11-23: Import screen = two option cards: **Owned Cards Import** ("List of cards and their quantity you own") and **Deck Import** ("Created deck list that you want to make"). Square corners, consistent with the buttons.
- 2026-11-23: Picked direction A with the teal accent; ownership as a B/C-style chip; placement / event line under the deck name smaller ("more of an added description"); Import more prominent, at the far right as an elevated button; Angular Material is fine to use.
- 2026-11-23: Accent changed from teal to blue `#378ADD` (tokens, Material theme, favicon).
- 2026-11-23: Import button icon misaligned (fixed: icon marked `matButtonIcon`). Import cards were flat: now clickable cards opening a paste-or-upload dialog. Rename to Collection / Deck with clearer descriptions. Legal footer smaller (wording kept).
- 2026-11-23: Corners too sharp: slight 4-8px radius on cards, buttons, chips, dialogs (tabs top-only). Deck import accepts "MainDeck" / "Main Deck" and "RunePool" / "Rune Pool".
- 2026-11-23: "Something like riftatlas.com": home page at `/`, headline "Import what you own. See what you can build.", ownership fan, Archivo for headlines.
- 2026-11-23: "There's already a Rift Decks": renamed to **Rift Builder**.
- 2026-11-23: Renamed tabs "Your decks" → "Decks" and "My collection" → "Collection".
- 2026-11-23: Headline changed to "Know what you own. See what you need."
- 2026-11-23: Home copy pass (casual, shorter, phone-first). Headline "Know what you own. / Own what you need." (RJ's own wording). Lede states the loop: add cards → add decks → see what you can build and what's missing. Step tiles "Add your cards" / "Paste any deck list" / "Card by card, for every deck". Ownership text mentions shared cards and says deck view is coming soon; Tournaments text starts "Coming soon:". No copy promises Copy-missing or Top 8 import until those are built.
- 2026-11-23: RJ: tournaments are a source of winning constructed decks to add as a goal, not a feature of their own. The home section is now "Winning decks": "Pick a winning deck to work towards.", button "See winning decks" (still links to Tournaments). Keep tournament copy small and goal-focused.
- 2026-11-23: RJ: ownership text was too descriptive (the example panel already shows it) and read in the wrong order. Now follows the panel left to right: "Not yet, half colour, full colour." / "Cards start out dimmed. Collect copies and they fill with colour, until you own them all."
- 2026-11-23: RJ: the ownership section title should say what it is for (knowing which cards finish a deck), not describe the colours. Title now "Collect the cards each deck needs."
- 2026-11-23: RJ: ownership text now "Know what you need at a glance. Collect every copy a card needs to fill it in with colour."
- 2026-11-23: RJ: American spelling ("color") in UI copy. Winning decks panel reworked: events are the top level (native details/summary, first open), each expands to its Top 8 with the Legend card, player and Legend name (`pages/home/top-eight-panel.ts`). Three layouts on `/styleguide` for RJ to pick: A rows, B grid, C swipe. Home uses A until RJ picks.
- 2026-11-23: RJ picked: phones swipe through the Legend cards (C), tablet and desktop show a grid (B) using more width. The Winning decks section is now full width (copy on top, panel below): 8 cards across from 64rem, 4 across from 52rem, a swipe row below 52rem. Options removed from `/styleguide`.
- 2026-11-23: RJ: Winning decks keeps the same flow as Ownership (panel on the left of the text, two columns), with full uncropped Legend cards scaled down, 4 across in two rows; phones swipe. The full-width and cropped versions were tried and dropped.
- 2026-11-23: RJ: the Winning decks panel must not be taller than the Ownership panel. Full cards are now scaled to fit 8 across in one row; event name and date sit on one line; the panel column matches Ownership's width (both about 598 × 305 px at 1280px).
- 2026-11-23: RJ: ownership text now "Collect every copy you need of a card to fill it with color."
