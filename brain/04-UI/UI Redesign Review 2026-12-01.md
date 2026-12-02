---
tags: [ui, review, redesign]
date: 2026-12-01
board: H-784
status: rj-picked
owner: ui-engineer
---
# UI Redesign Review 2026-12-01

Board item: **H-784** (RJ-named, P1). RJ's words (2026-12-01, chat): "let's also include a full ui redesign. use the ui agent to determine possible improvements to the UI, both mobile and desktop".
Direction law: [[Design Direction]] (Direction A, teal). Related: [[UI Index]], [[Brief H-706 Search and Deck Editor]], [[Brief H-707 Collection Folders]], [[Brief H-708 Wishlist]], [[Brief H-731 Deck Stats Chart]], [[Brief H-733 Motion Fluidity]], [[Critique H-723 Collection Places]], [[Critique H-730 Deck Stats]], [[Review H-728 Wishlist]], [[Dialog Conventions]].

> **Everything below is *default, proposed*** by the ui-engineer. Nothing here is RJ-decided except his quoted words. Nothing gets built until RJ picks items by ID (R-01, R-02, ...); each pick becomes its own `builder` item.

> **RJ's picks (2026-12-01, chat, multiple choice):** build the **whole top 10** (R-01, R-02, R-06, R-03, R-05, R-40, R-20, R-11, R-08, R-21) with the home rework. R-42: "Same showcase for all" (signed-in users see the same Home). R-03: "3-across compact grid" on phones by default. R-11: "Yes, one Add deck" (one entry offering New deck or Import deck). Everything else in this note stays *default, proposed*; the other questions in §5 are still open. **RJ, later the same day:** R-53 "full color with Indeck ribbon or badge"; R-27 "yes" (example Top 8 on Tournaments until real data); R-32 "yes - keep it to the username" (phone account tab label is the username); R-08 "headline font" (all dialog titles in Archivo). Builds: H-787 (Home, R-40), H-788 (R-01, R-05, R-06, R-02, R-08), H-789 (R-03, R-20, R-11, R-21, R-53, R-27, R-32).

## Summary

**Verdict.** The app is coherent, calm and clearly "not Riot". Direction A holds up. The problems are not the look but **space and hierarchy**: on desktop the app sits in a 72rem (1152px) column, so a 1440 screen leaves 288px empty and the card grids show 4 to 5 cards across. On phones the deck and collection pages stack 4 to 6 rows of header before the first card. Page headers, back links, dialog titles and loading states each work a little differently on each screen. **Recommendation: evolve Direction A ("A, tuned for density"). Don't change direction.** No ADR is needed.

**Top 10 improvements, ranked** (impact first, then effort):

| Rank | ID | Change | Where | Impact | Effort |
|---|---|---|---|---|---|
| 1 | **R-01** | Wider app canvas: app screens use up to ~90rem, reading pages stay 72rem or narrower | desktop | high | M |
| 2 | **R-02** | Deck detail: compact summary header (name row, one meta line, one ownership meter, stats beside it), so the cards start near the top | both | high | M |
| 3 | **R-06** | Skeleton loading for Collection, Decks, Deck detail and the editor (today a disabled toolbar over a blank page for 2 to 5 s) | both | high | M |
| 4 | **R-03** | Denser card grids: smaller desktop tile minimum, and a 3-column compact or remembered List view on phones | both | high | M |
| 5 | **R-05** | One page-header pattern for every page: back link, title, one line, count, actions | both | med-high | S |
| 6 | **R-40** | Home: drop the full-screen hero and 80svh bands, and build the new sections from real shared components (feeds H-786) | both | high | M |
| 7 | **R-20** | Collection on phones: fewer header rows (place switcher as the title, sticky search row), and the FAB shrinks to an icon while scrolling | mobile | high | M |
| 8 | **R-11** | Decks: one "Add deck" entry (New deck + Import deck together) instead of an outlined button at the top and a FAB at the bottom | both | med | S |
| 9 | **R-08** | Dialog consistency: one title style (Archivo or system, not both), Material selects instead of native ones in Move, import dialogs grow before they scroll | both | med | S |
| 10 | **R-21** | Collection tile deck band: one line, count first, no wrap over the card frame ("2 in Generated Locked / A") | both | med | S |

## How this was looked at

- Dev server (`npm --prefix web start`, :4200), Playwright, at **1440×900** and **375×812**. The Playwright browser profile still held a signed-in **emulator** test account ("RJ Tester", `tester@example.com`) with the generated **Large** test set (12,502 copies, 1,667 cards, decks Generated Locked A / B / Open) in the offline Firestore cache. The auth emulator wasn't running, so the app ran offline (console: 5 expected `ERR_CONNECTION_REFUSED` errors to `127.0.0.1:9099` and the Firestore offline warning; no app errors). No real credentials were used. `services` wasn't started, so the card art is the generated "SAMPLE" art.
- Signed-out state: an isolated browser context (Collection gate, "Load test data").
- Screenshots are kept out of the vault (there's no `assets/` folder convention in `brain/04-UI/`). They were taken in the git-ignored `.playwright-mcp/rd/` and are described in text here.
- Skills used: design-critique, accessibility-review, design-system, ux-copy (and dataviz for the meters).

**Seen filled:** Home (1440 dark, 375 dark), Decks list (1440 dark and light, 375 dark), Deck detail (1440 dark, 375 dark), Deck stats Expand dialog (1440 dark, but the test data has no domains or energy, so it only shows its "unknown" state), Deck editor (1440 dark, 375 light), Version history (1440 dark, one version only), Collection Master (1440 dark and light, 375 dark), card dialog (1440 light) and phone card sheet (375 dark), Move dialog (1440 light), Add to your collection and Import deck dialogs (1440 light), account menu (1440 light), header and phone tab bar, What's new (1440 light).
**Seen empty or placeholder only:** Wishlist (signed in, empty; 1440 dark, 375 light), Tournaments (placeholder; 1440 dark), Collection signed out (gate).
**Not seen live (judged from code, earlier critiques and briefs):** Card Inbox, In decks and folder views (only the rail was seen), folder dialogs (no folders in the data), Wishlist filled and its sidebar ([[Review H-728 Wishlist]]), Privacy, Rule check dialog, the deck card sheet with its step bar, and the deck stats chart with real data ([[Critique H-730 Deck Stats]]). Not every screen was seen in both themes; tokens are shared, so light and dark findings carry over except where noted.

## 1. Cross-app findings

### 1.1 Navigation, header, tab bar
- The desktop header is good: sticky, quiet, wordmark aligned to the content edge. The active tab has **both** a filled pill and the 2px underline. Two signals for one state; the underline alone was RJ's 2026-11-23 choice ("straight 2px bottom border"). → **R-30**.
- **Wishlist is the only desktop tab with an icon** (also [[Review H-728 Wishlist]] departure 2). → **R-31**.
- The phone tab bar (Decks, Collection, Wishlist, Events, avatar) reads well and is 64px tall. The avatar cell has no visible label, unlike the other four. It has an accessible name ("Account: …"). → **R-32** (question for RJ).

### 1.2 Layout grid and widths (desktop)
- `--content-max-width: 72rem` is used by header, main and footer (`app.scss`). At 1440: **1152px used, 288px empty**. Deck detail puts a 22rem side panel inside that, so the card grid gets ~770px = **4 cards across**, and the deck page is **4,626px tall** at 1440. Collection gets 5 across beside the rail.
- Reading pages (What's new) centre a ~560px column. Every other page left-aligns to the content edge. → **R-01**, **R-33**.

### 1.3 Type scale
- Tokens: 12 / 14 / 16 / 20 / 28px plus Archivo for h1 and h2. Component SCSS has **~67 raw `font-size` px values** (mostly 20 and 24px icon sizes, also 18, 22, 26, 11 and 10px). → **R-34**.
- On phone Deck detail, **94 of 154 text nodes are 12px** (counted on the live page). Meta lines ("Unit", "Imported", "Updated …", chips) carry real information at 12px. → **R-35**.
- Section headings on Deck detail use the 28px display face even for one-card sections (Legend, Chosen Champion). That's loud for a dense tool. → **R-14**.

### 1.4 Spacing and tokens
- The spacing scale (`--space-1…7`) is used consistently. The token debt is the font sizes (above) and per-page header spacing: the h1 top sits at **104px** (Tournaments), **108** (Decks), **110** (Collection), **120** (Wishlist) and **156** (editor and history, under a back link). → **R-05**.
- Colour: one accent, used with restraint; ownership chips are text plus icon everywhere I looked (OWN-033 holds). Two teal fills compete on Decks (the "All 3" chip and the active pill in the header). Fine on its own; **R-30** removes one.

### 1.5 Motion
- The route fade-and-rise works and respects the tokens. While data loads, each page **fades in to a disabled, blank shell** and then pops its content 2 to 5 s later. The motion is fine; the empty frame is the problem → **R-06**.
- Home's entrance runs on every first home visit, including for signed-in returning users. → part of **R-40**.

### 1.6 Empty states
- Shared `app-empty-state` (deck mark, heading, line, action) is consistent across Wishlist, Tournaments and the sign-in gate. In light mode the deck mark is very faint (decorative, so not a WCAG fail). Wishlist's action reads "+ Add cards" with a typed "+" where other buttons use the `add` icon. → **R-36**.
- Tournaments is a big empty box on a public tab. → **R-27**.

### 1.7 Dialogs and sheets
- [[Dialog Conventions]] made the frame and sizes consistent. Still mixed: the **card dialog title** is Archivo 800, while **Move, Add to your collection and Import deck** titles are system font at normal weight. **Move uses native `<select>`** ("From") while the page uses Material selects (Sort). The two import dialogs are ~550px tall on a 900px screen but already **scroll inside**. → **R-08**.
- The phone bottom sheet (grab handle, sticky title, ✕) works well.

### 1.8 Loading
- No skeletons outside the Collection rail. Decks, Collection grid, Deck detail and Wishlist show a disabled toolbar and nothing else. On the phone Collection the blank lasted more than 3 s. Deck tile art on the phone list stayed blank grey for 5+ s. → **R-06**.

### 1.9 Focus and accessibility (found this pass)
- Touch targets on phone Deck detail: every control is 44px or more (measured). Exceptions elsewhere: the Collection and editor **filter chips Type / Set / More are 36px** (also in [[Critique H-723 Collection Places]]). → **R-24**.
- Focus returned to "Move…" after closing the Move dialog, with a visible ring: good.
- Card tiles' accessible names are full and useful ("Ashen Warden 1, GNA-001a, 2 copies, 2 in Generated Locked A").
- Copy contradiction in Deck stats: "Deck domains unknown: this deck has no known Legend." while a Legend is shown above. → **R-16**.

## 2. Per-screen items

Format: **ID** · tag · impact · effort · why.

### Shell and global
1. **R-01** · desktop · high · M · App screens (Collection, Decks, Deck detail, editor, history, Wishlist) use `--content-max-width-app: 90rem` (fluid to 1440, gutters as today); reading pages (What's new, Privacy) use `--content-max-width-read: 44rem`; Home bands decide in H-786. Today 20% of a 1440 screen is empty and grids show 4 to 5 cards.
2. **R-05** · both · med-high · S · One page header everywhere: optional back link (one style: teal arrow link as on Deck detail; the editor and history use a grey "Back to …"), h1, one muted line, count line, actions right-aligned on the h1 row (desktop) or icon actions (phone). Same top offset on every page.
3. **R-06** · both · high · M · Skeletons in the real layout: tile-shaped blocks (card aspect) for grids, deck-tile blocks for Decks, row blocks for the editor list; reserve their sizes so nothing jumps. No shimmer under reduced motion.
4. **R-08** · both · med · S · Dialogs: one title style (proposal: Archivo 800 at 20px for every dialog title, matching the card dialog). Material select for Move "From". Import dialogs: let the content grow to `max-height: calc(100svh - 4rem)` before it scrolls.
5. **R-30** · desktop · low · S · Active nav tab: underline only (drop the pill fill), per RJ's 2026-11-23 rule.
6. **R-31** · desktop · low · S · Drop the bookmark icon from the desktop Wishlist tab (needs spec-writer: WISH-002 says both bars).
7. **R-32** · mobile · low · S · Phone account cell: add a short label ("You" or "Account") under the avatar so all five cells read the same (question for RJ).
8. **R-33** · desktop · low · S · Reading pages left-align their column to the content edge like every other page (or keep centred: pick one and apply it to both What's new and Privacy).
9. **R-34** · both · low · M · Type tokens: add `--icon-sm/md/lg` (16 / 20 / 24px) and `--font-size-2xl` (display), and replace the raw px sizes in component SCSS.
10. **R-35** · mobile · med · S · Raise phone meta text from 12 to 13px (`--font-size-xs` stays 12 on desktop); keep chips at 12.
11. **R-36** · both · low · S · Empty states: icon component for the "+" in actions; deck mark at a slightly higher light-mode opacity.

### Home (signed in and out)
12. **R-40** · both · high · M · Remove `100svh` hero and `min(80svh, 44rem)` band minimum heights. At 1440 the hero leaves ~250px blank above and below the content and the page is 2,666px tall for four sections. Use content-driven heights with the `--band-space` rhythm.
13. **R-41** · mobile · med · S · Headline wraps leave orphans at 375 ("Know what you / own." and "Own what you / need."). Use `text-wrap: balance` and a fluid clamp size. The fan sits below the first screen; shrink it or put it after the copy at a smaller size.
14. **R-42** · both · high · L · Signed-in visitors get the marketing hero today. Proposal: signed in, the first band is a short "Your decks" strip (3 most recent decks with their ownership meter, plus Collection and Wishlist counts and a Continue link). The showcase follows. **Needs RJ** (H-785 decides scope).
15. **R-43** · both · med · S · "Deck view is coming soon" and "Coming soon: decks that made Top 8" are out of date (Deck view is built). Fix in the H-786 copy.

### Decks list
16. **R-11** · both · med · S · One creation entry. Desktop: "New deck" (outlined) and "Import deck" (filled) side by side in the title row, no FAB. Phone: one FAB "Add deck" that opens a two-option sheet (New deck / Import deck). Today there's an outlined button at the top and a FAB floating at the bottom right.
17. **R-12** · both · med · M · Deck tile: show the Legend name; replace the bare "100%" under the art with a thin ownership meter plus text ("55 of 66 copies"). "Imported" is low value as the second line; show the source only when it's an event.
18. **R-13** · desktop · med · S · Toolbar has 8 controls in one row (search, 4 chips, Lock select, Filters, Sort). Group the 4 ownership chips as one segmented control and move Lock into Filters.
19. **R-17** · both · low · S · Page line "Decks you want to build. Cards you own are shown in full color." The second sentence describes Deck detail, not the list. Proposed: "Decks you want to build."

### Deck detail
20. **R-02** · both · high · M · Compact summary header: row 1 name + format chip + lock state; row 2 one muted line (source · legality status · Rule check link); row 3 an ownership meter "55 of 66 copies · 28 of 31 cards" with Edit cards and ⋮ on the right. Compact stats sit to the right on desktop and collapse under the meter on phones. Today, on a phone, the first card starts at **931px** (below the 812px screen).
21. **R-03** · both · high · M · Grid density: desktop tile minimum from `--tile-min: 9rem` to ~8rem with R-01 (5 to 7 across). Phone: Main Deck (39 cards) is ~3,200px at 2 columns; offer a 3-column compact tile (art + count chip only, details in the sheet) or remember List view per device.
22. **R-14** · both · med · S · Section headings: 20px (not 28px display) with the count line. On desktop, put Legend and Chosen Champion side by side in one row.
23. **R-15** · both · low · S · Battlefields / Runes / Sideboard tiles show empty grey boxes while the art loads; same skeleton as R-06.
24. **R-16** · both · med · S · Deck stats compact with no data shows "40 cards" over a hatched bar plus "Expand" to a dialog of "isn't in the card data yet". Proposed: a single line "Stats show once card data has energy and domains." and no Expand until there's something to show. Fix the "no known Legend" line when a Legend is present (spec-writer to confirm the rule).

### Deck stats Expand dialog
25. **R-18** · desktop · low · S · Wide dialog (52rem) is mostly empty in the unknown state; with R-16 it's rarely opened empty. Content and contrast were measured in [[Critique H-730 Deck Stats]] (passes).

### Deck editor
26. **R-50** · mobile · high · S · Save is top-right while Discard is in the bottom bar next to Add cards. Proposed: bottom bar = "Add cards" + **Save** (filled); Discard moves to the top as a text button or into ⋮. Keep the main action in thumb reach.
27. **R-51** · mobile · med · S · Deck rows truncate names ("Cinder Rec…") because the stepper and ⋮ share the row. Put the stepper under the name or drop ⋮ to a long-press / swipe. The name matters most.
28. **R-52** · desktop · med · S · Search results are large tiles (4 across, 2 rows on screen). Use the compact tile from R-03 so 6 to 8 show.
29. **R-53** · both · med · S · Search result art is darkened when a card has "Own 6 · 0 in deck". In the rest of the app, dark art means "you don't own it". Show full art plus an "In deck n" badge instead (question for RJ; check against SPEC-006).
30. **R-54** · both · low · S · Back link style differs (grey "Back to …"); covered by R-05.

### Version history
31. **R-55** · desktop · low · S · Preview pane is one tall column of rows; use two columns at desktop width. Version card's "View" has odd left padding beside "New deck from this version".
32. **R-56** · both · low · S · With one version only: add a muted line "A new version is saved each time you save the deck."

### Collection (Master, Card Inbox, folders, In decks)
33. **R-20** · mobile · high · M · Before the first card the phone shows: title + export icon, count line, place button, search + 2 icon buttons (~290px). Proposed: the place switcher *is* the heading row ("Master collection ▾", count beneath), search row sticky. The extended FAB "Add to your collection" covers half a tile row; shrink it to an icon FAB once the user scrolls (label returns at rest).
34. **R-21** · both · med · S · Tile deck band "2 in Generated Locked A" wraps to two lines and sits over the card's printed footer. One line, ellipsis, count first ("2 in Generated Lock…"); keep the full text in the accessible name (already there). Card Inbox: see [[Critique H-723 Collection Places]] P2 (hide the deck band there).
35. **R-22** · desktop · low · S · Rail: "+ New folder" uses a typed "+" and is indented off the rail rows' left edge; use the `add` icon and the row's left edge. The helper line could sit under the button.
36. **R-23** · desktop · low · S · "Export CSV" is a large outlined button in the title row, as heavy as primary actions elsewhere. Move it to a ⋮ or a text button (the phone already uses an icon).
37. **R-24** · mobile · med · S · Filter chips Type / Set / More are 36px: make them 44px on coarse pointers.

### Card dialog and phone sheet
38. **R-25** · both · low · S · Deck rows read "Generated Locked A › · GNA-001": the chevron sits mid-row. Put the printing first and the chevron at the end, or drop the chevron (the link colour already says it's a link).
39. **R-26** · both · low · S · "Move…" (outlined button) plus a "Move" link per row is two ways to do one thing. Keep the per-row links and drop the button, or keep the button and drop the links (prefer the rows: they say *from where*).

### Move and folder dialogs
40. **R-28** · both · med · S · Move "To" lists the current place ("Card Inbox · Here now") as a choosable radio. Show it disabled or leave it out. A **locked, complete** deck is offered as a destination: check against SPEC-015 (spec-writer question if unclear).
41. **R-29** · both · low · S · Move title in system font (see R-08); the copies stepper's − and + are icon-only with no visible boundary. Use the editor's stepper style.

### Wishlist
42. **R-60** · both · low · S · Empty state fine. Filled state per [[Review H-728 Wishlist]] F1 to F3 (already filed there). Title row has no one-line description unlike Decks and Collection (R-05).

### Tournaments
43. **R-27** · both · med · S · Until the catalog is connected, show the Home example Top 8 panel labelled "example" with one line ("Winning decks will appear here."). Better than a large empty box on a public tab. Signed out, no deck controls (unchanged).

### What's new and Privacy
44. **R-61** · desktop · low · S · Reading column alignment (R-33). Otherwise clean; version and date line reads well.

### Account menu
45. **R-62** · both · low · S · The status line "Offline · changes are saved on this device · 1675 changes not synced yet" wraps over two lines with two dots. Proposed: "Offline. 1,675 changes waiting to sync." (number formatted). Fine otherwise.

### Import dialogs
46. **R-63** · both · med · S · Scroll inside a short dialog (R-08). The help line under the text box is 12px and long; split it into "One card per line: 3x Lightning Rush" with the set-code note behind a "Formats" disclosure.

## 3. Proposed overall direction

**Option 1: Evolve Direction A ("A, tuned for density"). Recommended.**
Keep slate surfaces, the single teal accent, Archivo headlines, the 4 / 6 / 8 radii, chips with text plus icon, and Material. Change the *system around the content*: a wider app canvas (R-01), one page-header pattern (R-05), skeletons (R-06), denser tiles (R-03), calmer section headings (R-14), and tokens for icon and display sizes (R-34). It fixes what's actually wrong (space, hierarchy, consistency), keeps everything RJ already approved, and can ship screen by screen.

**Option 2: Bigger shift (for example a B-style "binder" feel, or a sidebar app shell).**
A left sidebar nav on desktop would free the header and suit a tool with five areas, but it changes RJ's header decisions (ADR-0006 import placement already moved, tabs, account control) and doubles the nav work with the phone bar. A binder or scoreboard look would restart the visual identity RJ picked twice (2026-11-23, 2026-11-24). The cost is high and the user problems found here don't need it.

**Recommendation: Option 1.** No ADR is needed for anything in this review: these are [[Design Direction]] updates (content width tokens, type tokens) that RJ approves in chat. An ADR would only be needed for a sidebar shell (changes ADR-0006's header placement) or replacing Angular Material. R-42 (signed-in home) is a spec question for H-785, not an ADR.

## 4. What this means for the home rework (H-786)

RJ decided (2026-12-01, per the board): the home page showcases **Deck building + stats, Collection folders, Wishlist, Locks + version history**, with the **tournament content at the bottom**. For the brief, *default, proposed*:
1. **No full-screen hero, no 80svh bands** (R-40). The hero is a compact two-column block (copy + actions left, one visual right) about 60% of the first screen at 1440, so the first showcase band peeks above the fold.
2. **Each showcase band uses the real shared component with example data**, labelled "example" (Design Direction already requires that): deck tile + compact deck stats (`deck-stats-compact`) for Deck building; the place rail rows and a tile with its deck band for Collection folders; a wishlist tile with its "Needed for" chip for Wishlist; the lock badge plus two version-history rows for Locks + version history. That shows the real product and needs no new art. The current fake "Rift Builder / Deck view" panel bars can stay as the frame.
3. **Band order:** Deck building + stats → Collection folders → Wishlist → Locks + version history → Winning decks (Top 8 panel, compact, last) → footer. Alternate panel left / right on desktop; on phones copy first, then the panel, full width.
4. **Width:** bands at the R-01 app width or a 80rem compromise; the copy column capped at ~36rem for reading.
5. **One action per band**, pointing at the real screen (Decks, Collection, Wishlist, a deck's history). Signed out, actions that need an account open sign-in, as today.
6. **Copy:** remove "Deck view is coming soon" (built). Keep RJ's headline "Know what you own. / Own what you need." with `text-wrap: balance` (R-41).
7. **Motion:** keep the one-time entrance, shorten it to under ~1s, and play it only for signed-out first visits (signed-in users go straight to work). Nothing on scroll (unchanged rule).
8. **Signed-in variant (R-42):** a question for RJ before H-785 is written.
9. **No meta statistics** anywhere (ADR-0003): deck stats are the deck's own cards, Top 8 is placings only.

## 5. Questions for RJ

1. **R-01:** wider app screens (up to ~90rem at 1440), reading pages narrower: yes or no?
2. **R-42:** when you're signed in, should Home start with *your* decks (a short "continue" strip) or show everyone the same showcase?
3. **R-03:** on phones, should big deck sections default to a 3-across compact grid, or remember List view?
4. **R-11:** one "Add deck" entry (New deck + Import deck together) instead of a top button plus a floating button?
5. **R-53:** in the deck editor, should search results show full-colour art with an "In deck" badge (instead of darkened art for cards not in the deck)?
6. **R-27:** Tournaments before real data: show the example Top 8 panel (labelled example), or keep the empty box?
7. **R-32:** label the phone account tab ("You" or "Account"), or keep the avatar alone?
8. **R-08:** every dialog title in the headline font (Archivo, like the card dialog), or all in the plain body font?
9. Which IDs do you want built, and in what order? (Suggested first batch: R-01, R-05, R-06, R-02, R-08: one PR in the Decks/shell area, then Collection R-20, R-21, R-24.)
