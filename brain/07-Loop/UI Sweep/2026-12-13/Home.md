---
tags: [loop, ui-sweep]
area: home
date: 2026-12-13
commit: 97fa560
---
# UI Sweep 2026-12-13: Home and public pages

## Covered
- Routes: `/`, `/tournaments`, `/changelog`, `/privacy` (+ `#who-we-are`), unknown routes `/nope`, `/import`, `/changelog/x`.
- 1440x900 and 390x844 in light (default) and dark; reduced motion at 390; signed in as A (Large) and signed out (fresh browser context).
- About 40 elements, about 90 scenarios: page probe on every route and size, keyboard tab order on Home (all 21 stops), hero buttons and step tiles (signed in: dialogs open on `/collection?add=1` and `/decks?import=1`; signed out: gate on `/collection?add=1`, `/wishlist`, `/decks/new`), inert panels (Tab skips them; wheel cannot scroll the Top 8 row), hero entrance (first load yes, in-app return no, reduced motion 0.01 ms), footer short line to `#who-we-are` (heading lands at 64 px, not under the header, both sizes), footer `aria-current` on What's new, Back restores scroll on `/changelog`, scroll resets on route change, unknown routes redirect to `/`, hero size (1440: hero 315 px, band 3 `h2` at 822 px; 390: actions above the fold), `h1` no orphan at 390, console (no errors or warnings).

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | spec-drift | `/` · 1440, 390 | Band 7 "Winning decks" text | Scroll to the last band | Only "The Top 8 decks of recent events, with their placings as published." (HOME-024 v0.1.7) | Still shows the second sentence "Add one to your decks and see what you still need to build it.", which promises an action Home no longer offers | home-home-1440-winning.jpg |
| 2 | P3 | ux | `/` and `/tournaments` · 390 | Top 8 example row | Open Home or Tournaments at 390; try to swipe/scroll the first event's row | All eight placings reachable, or a clear cue that it is cut (UX judgement) | Only 1st to 3rd show; the row scrolls (852 px in 322 px) but sits inside `inert`, so it can't be scrolled; "Top 8" chip but 3 visible, no cue | home-home-390-top8-noswipe.jpg, home-tournaments-390-default.jpg |
| 3 | P3 | style | `/tournaments` · 1440, 390 | Lede vs example line | Load the page | The lede under the `h1` reads as the secondary line (UX judgement) | Lede "Recent events and their Top 8 decks." is 14 px muted; the example line "Winning decks will appear here." under it is 16 px, so the second descriptive line outranks the first; two stacked descriptions before the panel | home-tournaments-1440-default.jpg |
| 4 | P3 | layout | `/` · 1440 | Collection and Wishlist example panels | Scroll to bands 4 and 5 | Panels look composed (Design Direction, calm and deliberate) | Collection panel: card tile pinned far right with a wide empty middle; Wishlist panel: two tiles on the left, right half empty | home-home-1440-full.jpg |
| 5 | P3 | ux | `/privacy` vs `/changelog` · all | Date format | Open both pages | One date style across public pages (UX judgement) | Privacy "Effective 2026-11-25" / "Last updated 2026-12-13" (ISO); What's new "December 13, 2026" | home-privacy-390-default.jpg, home-changelog-390-default.jpg |
| 6 | P3 | a11y | `/tournaments` → `/privacy#who-we-are` · 1440, 390 | Footer "Not endorsed by Riot Games." | Click the link | Focus moves to the "Who we are" heading or the main content (UX judgement) | Page scrolls correctly, but focus stays on the footer link (shared footer), so a keyboard or screen-reader user starts at the bottom | home-privacy-1440-anchor.jpg |
| 7 | P3 | a11y | all · 390 | "Skip to content" link | Tab once | Target at least 44 px on phone (checks.md) | 131x40 when shown | home-home-390-default.jpg |
| 8 | P3 | layout | `/changelog` · 390 | Rule under the lede | Load at 390 | Same thin rule between header and first entry as at 1440 (LOG-072) | No rule at 390 (shared `header.page-header` has a 1 px bottom border at 1440 and none at 390, so it may be a deliberate phone rule app-wide; check before fixing); the lede runs straight into the first entry title | home-changelog-390-default.jpg |

## Copy
Space at 390: hero lede 81 px (3 lines), "Free account" 21 px on its own row, How it works band 451 px (three tiles with subtitles), each band text 72 px (3 lines), Tournaments lede + example line about 70 px before the panel, Home footer 191 px (legal, keep).

| # | Where (route, element, viewport) | Current text (exact) | Proposed (shorter wording or Remove) | Audit ref |
|---|---|---|---|---|
| H1 | `/` hero note, all sizes, signed in and out (confirmed; at 390 it takes its own row) | "Free account" | Remove (HOME-003/013 name it, so spec change) | H1 |
| H2 | `/` hero lede, 3 lines at 390 and 2 at 1440 (confirmed) | "Add the cards you own. Add the decks you want. See which ones you can build and what's missing." | "See which decks you can build and what's missing." | H2 |
| H3 | `/` How it works subtitles (confirmed; also part of each tile's link name) | "Paste a list, CSV or Excel" / "Paste any deck list" / "Card by card, for every deck" | Remove all three | H3 |
| H4 | `/` band 3 text (confirmed) | "Add cards from the whole catalog, with your own copies shown in full color. Energy and domain stats update as you build." | "Your own copies show in full color." | H4 |
| H5 | `/` band 4 text (confirmed) | "Sort your cards into folders, see which ones your decks hold, and keep a Card Inbox for what's new." | "Sort your cards into folders." | H5 |
| H6 | `/` band 5 text (confirmed) | "Add what a deck is missing to your wishlist in one step. It shows which decks need each card and shrinks as you add cards to your collection." | "Add a deck's missing cards in one step." | H6 |
| H7 | `/` band 6 text (confirmed) | "A locked deck keeps its cards and the copies it holds. Every save keeps a version: restore an older one or start a new deck from it." | "Lock a deck's copies. Restore any saved version." | H7 |
| H8 | `/` band 7 text (confirmed; second sentence is also spec drift, finding 1) | "The Top 8 decks of recent events, with their placings as published. Add one to your decks and see what you still need to build it." | "Top 8 decks from recent events." (Home has no "add one" path, so the audit's proposal would keep the drift) | H8 |
| H9 | `/` panel hidden alt texts (not visible) | "Example: a deck tile showing 55 of 66 copies available, …" etc. | Keep (screen-reader only, no space cost) | H9 |
| HOME-C1 | `/` band 3 example deck tile, 1440 and 390 | "Storm Control (example)" + "Example deck" + caption chip "Example" | Remove the "Example deck" line (three "example" labels in one panel) | new |
| HOME-C2 | `/` band 3 example deck tile, 3 lines at 1440 | "Legal in Standard as of Dec 1, 2026" + "Updated Nov 30, 2026" | Remove both on the tile (same provenance pattern as the Decks list) | D9 (pattern 2) |
| HOME-C3 | `/` band 3 example deck tile | "Partly available" + "55 of 66 copies available" + "83%" | Keep "55 of 66 copies available" and "83%"; drop the "Partly available" chip (three signals for one fact; follows the Decks tile) | new |
| HOME-C4 | `/` and `/tournaments` Top 8 panel, every row | "Example Regional Championship" / "Example Regional Qualifier" / "Example Store Championship", each with chip "Top 8" | Drop the "Example " prefix (the caption chip says Example) and the "Top 8" chip on each row | new |
| H10 | `/tournaments` lede, 1440 and 390 (confirmed) | "Recent events and their Top 8 decks." | Remove | H10 |
| H11 | `/tournaments` example line, always (confirmed; larger than the lede, finding 3) | "Winning decks will appear here." | Remove (the panel is already labelled Example) | H11 |
| H12 | `/changelog` lede (confirmed) | "What's changed in Rift Builder, newest first." | Remove | H12 |
| H13 | `/changelog` meta line, every entry | "Version 0.0.5" + "December 13, 2026" | "0.0.5 · December 13, 2026" without the word "Version", or date only | H13 |
| H14 | `/changelog` empty state | "Nothing to show yet." | Not reachable in the running app (5 entries); keep | H14 |
| HOME-C5 | `/changelog` bullets about the privacy notice (3 of 5 entries) | "Pictures are read on your device and never sent or stored. The privacy notice now covers the camera." / "The privacy notice now covers friends and trades and names the server that sends the card pictures." / "The privacy notice and the Delete account box now say that folders and your wishlist are deleted with your account." | "Pictures stay on your device." / "Privacy notice updated." / "Privacy notice updated." | new |
| HOME-C6 | `/changelog` entries 0.0.3 and 0.0.4, long bullets (2 lines at 1440, 3 at 390) | e.g. "Build decks with New deck and the editor, see deck stats, and open any saved version or start a New deck from this version." | "Build and edit decks, see deck stats, and restore any saved version." (same trim for the other two-clause bullets) | new |
| S21 | Browser tab on `/` and on unknown routes (confirmed) | "Rift Builder: import your Riftbound cards and see what you can build" | "Rift Builder" | S21 |
| S4 | Gate reached from Home links signed out (`/collection?add=1`, `/wishlist`, `/decks/new`), 390 | "Sign in or create an account to start keeping track of your collections and decks" (no full stop) | "Sign in to track your collection and decks." | S4 |
| S1/S2 | Footer legal, Home (191 px at 390) and other pages | Riot paragraphs / "Not endorsed by Riot Games." | Keep (legal) | S1, S2 |
| — | `/privacy` | Notice text and date lines | Keep (legal); only the date format, finding 5 | — |

## Inventory additions
- `/` · example deck tile lines "Example deck", "Partly available" chip, "Legal in Standard as of Dec 1, 2026", "Updated Nov 30, 2026" · default, 390, copy
- `/` and `/tournaments` · Top 8 row horizontal overflow inside `inert` at 390 (only 3 of 8 visible) · phone, swipe
- `/` · step tile link names include the subtitle ("Add your cards Paste a list, CSV or Excel") · screen reader name
- Sidebar theme toggle is one button "Dark theme" with `aria-pressed` (no "Light theme" button) · keyboard, both themes (App shell area)
- `/decks/new` signed out shows "← Decks", "New deck", the sign-in panel and "Load test data" · signed out (gate not named in SYNC-009, Open question 1)
- Focus after footer link to `/privacy#who-we-are` · keyboard

## Could not test
- Offline rendering (AC 6, LOG-001, SYNC-104 a): the dev server build has no service worker, so a cold offline load can't be judged here; left out.
- Real touch swipe on the Top 8 row (tested with a horizontal wheel only).
- Layout shift on art load (HOME-072) measured by eye only; no visible jump.
- Hero entrance timing (under 1 s) by eye only; class `hero--enter` on first load, absent on in-app return.

## Good
- Inert example panels: no tab stops, tab order follows the DOM exactly through 21 stops, focus ring on every stop.
- Hero is compact: band 3 heading at 822 px on 1440x900, both hero buttons above the fold at 390, no orphan in the `h1`.
- Footer short line lands "Who we are" at 64 px, clear of the header, at both sizes.
- Unknown routes go to `/`; Back on `/changelog` restores the scroll position; new routes start at the top.
- Dark theme holds up on all four pages; no console errors or warnings anywhere in the area.
