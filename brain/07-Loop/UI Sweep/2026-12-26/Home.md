---
tags: [loop, ui-sweep]
area: Home and public pages
date: 2026-12-26
commit: cfc87d33 (build under test a2915d2c)
---
# UI Sweep 2026-12-26: Home and public pages

## Covered
Quick sweep of `/`, `/tournaments`, `/changelog`, `/privacy`, three unknown addresses and the footer, at 390 x 844 (touch) first, then 1440 x 900; Home and What's new also at 390 and 320 with 200 % text. Both themes. Mostly signed out, then as R. About 45 elements, about 110 scenarios. Probe on the four pages, both sizes, both themes: no sideways scroll, no unnamed control, one h1, no skipped heading, no double ids, no console errors or warnings online. Its contrast hits were false (count badges it reads as white on white, names hidden behind pictures, the see-through tab bar). Nothing was changed in R's data.

## Must-checks
- **H1, Home top to bottom: passed.** 390, 1440, light and dark, 390 and 320 at 200 % text: every band whole, nothing clipped or overlapping, no sideways scroll, all pictures appear. At 390 the footer starts at 6,063 px (limit 6,200). At 1440 the first example band's heading starts at 840 px (limit 900).
- **H2, pictures: passed.** Without scrolling 3 pictures are asked for at 390 and 1440; 6 in all after scrolling, each once. 4 seconds late, blocked, data saver (0 asked) and reduced motion: named placeholders, blank boxes in the friend tiles, no message, same heights before and after, layout shift 0. Not watched: whether the fan's fill plays again when pictures arrive late.
- **H3, Top 8: passed.** 390: two rows of four, all visible; 1440: eight across. Legend names are readable, also at 320 with 200 % text. Source line: "Source: Riot Games, Best Ofs for the European Championship, Nov 11, 2026. Played before the Nov 23, 2026 bans."
- **H4, feature rows: passed; the column is left-aligned (finding 3).** Nine rows, 44 or 59 px high, open and close by touch at 390, by mouse at 1440, by Enter and Space at both; focus ring visible; several stay open together.

| 1440, page area 240 to 1430 | Column | Width | Gap left | Gap right |
|---|---|---|---|---|
| `/changelog` | 272 to 976 | 704 px (44rem) | 32 px | 454 px |
| `/privacy` | 272 to 976 | 704 px (44rem) | 32 px | 454 px |
| `/tournaments`, panel | 272 to 1008 | 736 px (46rem) | 32 px | 422 px |

  Left-aligned looks right: the column starts under the breadcrumb and at the same line as the other two pages. Pictures: home-changelog-1440-light.jpg, home-privacy-1440.jpg, home-tournaments-1440.jpg.
- **H5, signed out: passed.** All 11 links on Home land at their page's gate with the address kept (`/collection?add=1`, `/decks?import=1`, `/decks/new`, `/friends`, `/wishlist`, `/decks`, `/collection`). Signing in as R at `/collection?add=1` opens the Add menu, and at `/decks/new` the guide's first step. `/decks?import=1` was not taken through sign-in.
- **H6, footer: passed.** Three links, 44 px high (63 px at 200 %), whole, not overlapping, clear of the tab bar. TCGplayer notice on Home signed out and in, gone when prices are switched off. "Not endorsed by Riot Games.": from another page, from `/privacy` itself, a second time, and as a direct address, at both sizes, the heading lands 7 px below the top bar and has the focus.
- **H7, panels inert: passed.** Tab reaches only the shell, the 11 links and the footer, in reading order. **Offline: failed (finding 2).** Home stays; What's new and Privacy open only if they were opened before.
- **H8, phone Back with a menu open: failed (finding 1).**
  - Account menu, on Home, What's new and Privacy: leaves the page, **and the menu stays open over the page before**. Same at 1440.
  - Decks, Sort: leaves the page.
  - Deck page, More actions: leaves the page.
  - Collection, Sort: leaves the page.
  - Friends, More actions: leaves the page.
  - Friends, a friend's ⋮: leaves the page.
  - Wishlist, Sort: leaves the page (known, H-2155).
  - Closes and stays, as it should: Add deck, Filters, Location, Tags, Collection's Add menu, Add friend, Add cards on the Wishlist, the sign-in dialog.
  - Not tried: friend's space and deck, deck editor, guide rows, missing-list copy menu, import format, camera menu.
- **H9, double press (390, 130 ms): nothing new.** Tried: 6 of Home's links, What's new and Privacy in the footer, a feature row (opens, then closes). Each link opens its page once and nothing on it is pressed.

## Findings
| # | Sev | Kind | Route · viewport | Element | Steps | Expected (source) | Actual | Shot |
|---|---|---|---|---|---|---|---|---|
| 1 | P2 | ux | all pages · 390, 1440 | Account menu; also the Sort and ⋮ menus listed under H8 | Home, footer What's new, open the account menu, press Back | Back closes the menu and stays, as dialogs, Filters and Collection's Add menu do (UX judgement, consistency) | Back goes to Home, and the account menu is still open on top of it (3 of 3 at 390, on different pages; 1 of 1 at 1440). The other menus close, but the page is left too. Default: give all menus the Back handling the dialogs have; at the least close the account menu when the page changes | home-back-390-accountmenu-left-open.jpg, home-back-1440-accountmenu.jpg |
| 2 | P2 | spec-drift | `/` · 390 | Footer links What's new and Privacy notice, offline | Open Home, wait 12 seconds, go offline, tap What's new | The page opens: "works offline once the app has loaded" (LOG-001, same in SYNC-104 a) | Nothing happens and nothing is said; the console has "Failed to fetch dynamically imported module". Same for the Decks tab. 2 of 2 fresh loads. Works after going online, and offline if the page was opened before. Default: load these two small pages in the background after start, and show a short "You're offline." when a page can't be loaded | home-offline-390-whatsnew.jpg |
| 3 | P3 | spec-drift | `/changelog` · 1440 | Text column | Open the page | LOG-071: 65ch column, centred, like `/privacy` | Left-aligned, 44rem, the same as `/privacy` (numbers under H4). It fits the other pages. Default: keep the build, correct LOG-071 | home-changelog-1440-light.jpg |
| 4 | P3 | strings | `/privacy` · all | "your tags: labels, colours and settings;" | Read What we store | American spelling, as in the rest of the app ("colored tags" on What's new) | "colours". The spec's draft text has it too. Default: "colors" in both, together with the release date | home-privacy-1440.jpg |

## Checked and fine
- `/nope`, `/import` and `/changelog/x` go to Home.
- Home signed in: same bands, links and footer as signed out.
- What's new: newest first, dates only, older entries as bullets, rule under the title at 390. Reduced motion: rows open at once.
- `/tournaments`: title and panel only, three pictures asked for, no link in it.

## Inventory additions
- Account menu · Back while it is open, on any page.
- Footer links and tab bar · offline, page not opened before.
- Sort and ⋮ menus on Decks, deck page, Collection, Friends · Back while open.

## Could not test
- A real phone's Back button and swipe: Back was sent through the browser's history in Chromium.
- Opening the app itself offline: the emulator build has no offline start; not checked against the live one.
- Safari, Firefox, tablet widths, a screen reader.

## Good
- Home holds together down to 320 px with doubled text.
- Pictures never move the page, whatever happens to them.
- What's new rows are quick, large enough and work the same by touch and keyboard.
- The legal link always lands on the right heading, with focus.
- Signing in from any Home button carries on where it was heading.

## IDs
What was sent to the orchestrator. Which ones are fixed before 0.0.10 and which become board rows is in the sweep report.

| ID | Report | Finding above |
|---|---|---|
| H-2159 | O1 | 1, Back with a menu open: account menu, Sort and ⋮ menus (goes with H-2155) |
| H-2160 | O2 | 2, offline: What is new, Privacy and a tab not opened yet do nothing (goes with H-2147) |
| H-2157 | O3 | 3, LOG-071, part of the spec text row in the Wishlist note |
| H-2161 | O4 | 4, privacy notice: colours |
