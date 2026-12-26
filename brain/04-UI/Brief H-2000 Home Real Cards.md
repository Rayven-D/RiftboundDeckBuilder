---
title: Brief H-2000 - Home with real cards and today's features
status: ready to build (2026-12-25). RJ's words are in §0 only; everything else is "default, proposed".
board: H-2000
source: "[[Home Page]] SPEC-017 0.2.5; [[Design Direction]] (Home page); [[Brief H-786 Home and Redesign]]; [[Tournament Results]]; [[Ban List]]; the code in web/src/app on 2026-12-25 (read, not run)"
date: 2026-12-25
tags: [ui, brief, rj-requested, home]
---

# Brief H-2000: Home with real cards and today's features

> **Summary.**
> - **Same page, real content.** Layout, tone, tokens, hero words and How it works stay. The invented cards become real ones (§3).
> - **Two new bands:** Add cards (camera) and Friends. Nine bands in all, Winning decks still last.
> - **Six pictures, 6.3 MB if you scroll to the end, 2.5 MB (three pictures) before you scroll.** The other three load near the Friends band (§2).
> - **Winning decks are real:** the Top 8 of Riot's Regional Championship: Europe, Legends and placings only, no player names, source and date shown. The same panel on Tournaments.
> - **Extracted so the look can't drift:** guide step chain, scan strip, friend tile face (§4). No new token, icon, route or dependency.
> - Spec lines to change: §7. Open questions: §8.

## 0. What RJ decided
**RJ** (2026-12-25, to the orchestrator, verbatim): "with the new card image data, we can finally replace and clean up the home page with actual card information. we should also update it with our big features that our app offers. i'll let you decide on what to showcase. after planning, let's start building it with the ui agents. use defaults and your best judgement for the direction, but it should be pretty much what's already there"

**Everything below this line is *default, proposed*.** The band list, "no player names" and the three-picture limit are the orchestrator's. "Phone" is `max-width: 40rem`. Sizes in px are worked out from the CSS, not measured.

## 1. Bands
Unchanged for every band: copy column, then the panel; two columns from 40rem, one on phones (eyebrow, h2, text, action, panel). Panel right: bands 3, 5, 7, 9. Panel left (`feature--flip`): 4, 6, 8. Each panel is a `figure` with `inert` body, caption "Rift Builder / ..." and chip **Example** (band 9: **Real results**), then the hidden text. `{x}` is a number from the unit test (§3).

| # | Eyebrow (icon) | h2 | Text | Action, route |
|---|---|---|---|---|
| 1 | none | h1: Know what you own. Own what you need. | See which decks you can build and what's missing. | as built |
| 2 | How it works | none | none | as built |
| 3 | Deck building (`playing_cards`) | Build a deck and see how it plays out. | Go step by step from Legend to finished deck, then test your opening hand. | Build a deck (filled), `/decks/new` |
| 4 | Add cards (`photo_camera`) | Scan your cards with your camera. | Or add them by deck or by set. | Add cards, `/collection?add=1` |
| 5 | Collection (`stacks`) | Keep your cards where they belong. | Sort them into folders, see prices, and mark foils and promos. | Open Collection, `/collection` |
| 6 | Missing cards and wishlist (`bookmark`) | Keep track of the cards you still need. | Add a deck's missing cards in one step. | Open Wishlist, `/wishlist` |
| 7 | Friends (`group`) | See what your friends own. | Browse their cards and decks, then offer a trade. | Open Friends, `/friends` |
| 8 | Locks and history (`lock`) | Lock a deck. Go back any time. | Lock a deck's copies. Restore any saved version. | Open Decks, `/decks` |
| 9 | Winning decks (`trophy`) | Pick a winning deck to work towards. | The Top 8 of a Regional Championship. | none, no link |

Actions 4 to 8 are outlined. Texts 3, 5 and 9 replace RJ-approved lines of 2026-12-13 (§8 Q1).

### Band 1: hero
- `app-ownership-fan`, same size, tilt, entrance and hidden text. Back to front: **Falling Star** missing, **Thousand-Tailed Watcher** 1 of 3, **Hextech Ray** 3 of 3 in front. Chips from `tileOwnership`, as today.
- Hextech Ray instead of the suggested Kai'Sa, Survivor: 640 KB lighter, and the page then needs no seventh picture.
- **The fill must not replay.** `app-card-art` makes new elements when a picture arrives, which restarts `animateFill`. Turn `animateFill` off when the entrance ends (780 ms); a later picture shows at rest.

### Band 3: Deck building
Caption: Rift Builder / New deck
- **Step chain** (`app-guide-chain`, §4): Legend, Champion, Main Deck, Battlefields, Sideboard ticked; Main Deck open; Review next.
- **Three `app-guide-card`** in a row: Hextech Ray, Falling Star, Thousand-Tailed Watcher, `mode: 'count'`, 3 copies each. Facts exactly as `guide-view.ts` builds them. No Legend picture: this panel can be near the screen at load, so it reuses the fan's three.
- **`app-deck-stats-compact`** (`[expandable]="false"`) for the finished deck.
- Hidden text: ". Example: the steps of a new deck with Main Deck open, three cards with 3 copies each, and the deck's stats: {counted} cards, average might {averageMight}."
- 1440: chain full width; under it the cards left, stats right (15rem). 390: chain (the container query shows only the open step's name), cards 3 across (about 106 px), then stats.
- The deck tile leaves Home.

### Band 4: Add cards (new)
Caption: Rift Builder / Scan cards
- **`app-scan-strip-card`** (§4) on a dark box (`--radius-md`, the scan stage's black): Hextech Ray, code OGN-009, count tag at 2. No price, no "Not right?", no draining bar, no Foil tab. No drawn camera picture.
- Under it, two spans in the global `.button button--outlined` look: "I own this deck" (`OWN_DECK_TITLE`) and `checklist` "Set checklist".
- Hidden text: ". Example: Hextech Ray scanned twice, and two other ways to add cards: I own this deck and Set checklist."
- 1440: strip centered, 420 px at most, buttons centered under it. 390: strip full width, buttons side by side, wrapping with large text. Panel about 220 px tall.

### Band 5: Collection
Caption: Rift Builder / Collection
- **`app-place-rail`** as today, `total` left out (no amounts), counts from the test.
- **Two `app-collection-tile`**, `ribbon` on, `price` null, no deck band (Collection no longer shows one): Hextech Ray ×3 with `mark: 'f'` (**FOIL**), and Thousand-Tailed Watcher (1 copy, no badge).
- Promo is in the text only: no picture claims a promo that may not exist.
- Hidden text: ". Example: Master collection, Card Inbox, In decks and two folders, and two cards: 3 foil copies of Hextech Ray and 1 Thousand-Tailed Watcher."
- 1440: rail 16rem, tiles 8rem each beside it, centered as one group. 390: rail left, the two tiles stacked in the 6rem column, about as tall as the rail.

### Band 6: Missing cards and wishlist
Caption: Rift Builder / Wishlist
- One line: "Missing" with `app-meta-chip` "{missing} copies", then an "Add to wishlist" span with `bookmark_add` (Deck detail's button; changed after the review of the built page, was "I own this deck").
- **Two `app-wishlist-tile`:** Falling Star ×{all the deck needs}, Thousand-Tailed Watcher ×{what the deck needs, minus the 1 owned}. `chipText` null (one deck).
- Hidden text: ". Example: a deck's {missing} missing copies on the wishlist: Falling Star and Thousand-Tailed Watcher."
- 1440 and 390: the line on top, the pair centered (11rem at most each), as today.

### Band 7: Friends (new)
Caption: Rift Builder / Friends
- **Two friend tiles** (`app-friend-tile-face`, §4) in the shared frame (`_tile.scss`):
  - **PoroPal**, pictures Riven, Kai'Sa; "2 decks" plus copies and wanted; chip "Trade waiting for you".
  - **RuneRider**, picture Kennen; "1 deck" plus copies and wanted.
- Pictures are the Legends of their decks, so the deck count is never lower than the pictures. Copies and wanted are invented constants in `home-examples.ts`. Nothing shows or mentions chosen pictures.
- Each has a "Trade" span (`swap_horiz`); no ⋮.
- Hidden text: ". Example: two friends with the Legends of their decks and what they share. One sent a trade."
- 1440: two across when the panel has 36rem, else stacked. 390: stacked, about 124 px each.

### Band 8: Locks and version history
Caption: Rift Builder / Deck history
- As built. The deck is named "Kai'Sa Spells"; version lines use real cards from the example list. No pictures. Hidden text unchanged.

### Band 9: Winning decks
Caption: Rift Builder / Tournaments, chip **Real results**. Same `figure[app-top-eight-example]` on `/tournaments`; rename it `app-top-eight-figure`.
- One event, always open: a plain heading line, no `details`, no arrow.
  - Name: "Riftbound Regional Championship: Europe". Muted: "Nov 6 to 8, 2026".
  - Eight placings: 1st Kennen; 2nd, 3rd, 4th Riven; 5th Kai'Sa; 6th Riven; 7th, 8th Kennen. Picture, placing tag, Legend's short name in `.player`'s style. No players, no counts, no rates.
  - Muted last line, plain text: "Source: Riot Games, Best Ofs for the European Championship, Nov 11, 2026. Played before the Nov 23 bans."
- Hidden text: ". Results of the Riftbound Regional Championship: Europe, Nov 6 to 8, 2026, as published by Riot Games: 1st Kennen; 2nd, 3rd and 4th Riven; 5th Kai'Sa; 6th Riven; 7th and 8th Kennen."
- The bans line matters: all eight published lists hold cards banned since Nov 23, 2026 (as of [[Tournament Results]]). Say nowhere that they are legal. The Legends themselves aren't banned.
- 1440: 8 across. 390: two rows of 4, all visible, no sideways scroll.

**Page length at 390:** about 5,800 px before the footer, of which bands 4 and 7 are about 1,250. Accept up to 6,200.

## 2. Pictures
All are the default printing, not banned (`data/banlist.json`, as of 2026-11-24), base variant, no chip of their own. Link to Riot's address only.

| Picture | Bytes | Used in | Loads |
|---|---|---|---|
| Hextech Ray OGN-009 | 800,989 | 1, 3, 4, 5 | at once, first (`eager`) |
| Falling Star OGN-029 | 839,655 | 1, 3, 6 | at once |
| Thousand-Tailed Watcher OGN-116 | 888,205 | 1, 3, 5, 6 | at once |
| Riven, The Exile RAD-149 | 1,202,880 | 7, 9 | near |
| Kennen, Heart of the Tempest VEN-155 | 1,214,642 | 7, 9 | near |
| Kai'Sa, Daughter of the Void OGN-247 | 1,350,881 | 7, 9 | near |

Hero 2,528,849 bytes; near 3,768,403; all six 6,297,252. On `/tournaments`: the last three only.

**The gate** (`pages/home/home-pictures.ts`, small, used by Home and the Top 8 figure):
1. Every panel gets `imageUrl` null until its picture is ready, so `app-card-art` shows its **named placeholder** at the exact size.
2. The hero's three start after the first render. The rest start when their `figure` comes within 200 px of the screen: one `IntersectionObserver` (`rootMargin: '200px 0px'`), stopped after its first hit. No scroll listener, nothing moves (HOME-071).
3. Start = load once with `new Image()`, wait for `decode()`, then hand the address to every panel that uses it. The placeholder stays until the whole picture is there, with no blank box and no picture drawn in strips. Keep the `Image` object so the panels reuse it (one download; check it).
4. `app-card-thumb` shows a blank box instead of a name; that is right for the small friend pictures. The Top 8 uses `app-card-art` in place of its bare `img`.

| Case | What shows |
|---|---|
| Loading, failed, offline | the named placeholder; no message, no retry |
| Data saver on (`navigator.connection.saveData`, or `prefers-reduced-data: reduce`) | placeholders everywhere, hero too; no picture is requested |
| No `IntersectionObserver` | the hero loads; the rest stay placeholders |

Text, layout and buttons never wait. "Near" is per figure, not per picture, so band 7 loads all three Legends and band 9 loads nothing new.

## 3. Example data
- One constant list in `home-examples.ts`: a **legal** Kai'Sa deck based on the published 5th place list, with the banned Brynhir Thundersong replaced. The builder picks the replacement.
- Example collection: that deck, minus 3 Falling Star and 2 Thousand-Tailed Watcher, plus the folder copies.
- Home ships static results. A **unit test** reads `data/cards.json` and `data/banlist.json`, runs the real engine and fails if they differ. It checks: legal in Standard; `counted`, `averageMight`, energy bars and domain split; `{missing}`; both wishlist counts; the fan's three counts; the rail adding up to Master collection; each name, code and picture address; no banned card; foil allowed for Hextech Ray (`hasNonFoilVersion`).
- Home still reads no store, no Firestore and no card data at run time.

## 4. Components
| Panel | Use as is | Extract |
|---|---|---|
| 3 | `app-guide-card`, `app-deck-stats-compact` | **`app-guide-chain`**: the `nav.chain` markup and its tag styles from `guide-view`. Input: the steps; output: open. `guide-view` uses it, sticky part stays there |
| 4 | `app-count-badge`, `app-card-art` | **`app-scan-strip-card`**: art, name, code, count tag and the strip's frame from `scan-screen.html`. Slots for price, "Not right?" and the bar, filled only by the scan screen |
| 5, 6 | `app-place-rail`, `app-collection-tile`, `app-wishlist-tile`, `app-meta-chip` | none |
| 7 | `_tile.scss` | **`app-friend-tile-face`**: pictures or initial, name slot (link in the app, text here), counts, slot for chip and buttons. `app-friend-tile` keeps the services and the menu |
| 8, 9 | as built | none |

- Extracted parts inject nothing and take plain data. Types only from `core/`; never import `scan-screen`, `guide-view`, `friend-tile`, card data or Firebase from Home.
- The scan screen, New deck and Friends must look the same before and after.
- Compare the Home chunk before and after. Expect about the same size; more than 15 KB (gzip) extra needs a reason.

## 5. Clean-up
- `ownership-fan.ts`: `sampleCardArt`, colors, "Missing card" names, the "swap in real art" comment.
- `home-examples.ts`: all invented cards, "Storm Control", the deck tile, the deck band; the `DeckTile` import in `home-page.ts`.
- `top-eight-panel.ts`: `exampleTop8`, `LEGEND_COLORS`, the players, two invented events; the `details` and arrow styles.
- `.panel-body--deck`'s old grid, once unused. `sampleCardArt` itself **stays** (`/styleguide` uses it).
- Tests that name the old content: `home-page.spec.ts`, `tournaments-page.spec.ts`, `e2e/shell-home-h1420.e2e.ts`.

## 6. Check after the build
1. 1440, 1024, 768, 390, both themes: order, sides, no empty half panel, no sideways scroll; also 390 and 320 with text at 200 %.
2. Hero at 1440 x 900 at most 540 px, band 3's h2 above the fold; both hero buttons visible at 375 x 812.
3. Network, fresh load, no scroll, 1440 and 390: exactly three card pictures. After scrolling to the end: six, each once.
4. Data saver, blocked pictures, offline: named placeholders, no jump, no error in the console. Slow connection: panel sizes never change and the fan's fill plays once at most.
5. Tab visits only the header, hero buttons, steps, six band actions and footer. Hidden texts match what the panels show.
6. No Firestore or card data request from Home, signed in or out.
7. Page text has no "meta", "popular", "trending", "coming soon", middle dot, price or player name.
8. Reduced motion: final state at once. Contrast of the placing tag and FOIL chip on real art at least 4.5:1.
9. Screenshots before and after of the scan strip, New deck chain, friend tile and `/tournaments`.

## 7. Spec lines to change (for `spec-writer`)
- [[Home Page]]: HOME-001 (nine blocks), HOME-020 to 025 (texts, panels, sides), new lines for bands 4 and 7, HOME-040 and 042 (real cards and art; band 9's chip), HOME-072 and a new line for §2, AC 1, 3, 5, 7, 10, 12, 14, "Out of scope" (real art).
- [[Tournament Deck Catalog]]: CAT-080 (real event, no players, chip, source line).

## 8. Open questions for RJ
1. **Answered by RJ, 2026-12-25: "Answer: use new ones for all".** **Three of your approved lines change** (bands 3, 5, 9). "Your own copies show in full color." no longer fits the guided steps; the other two are too narrow or say "events". Default: the new lines.
2. **Winning decks that are no longer legal.** The heading says "work towards", but every list needs changes since the Nov 23 bans. Default: keep the heading and say "Played before the Nov 23 bans."
3. **Chip "Real results".** Default: yes. Other choice: no chip.
4. **Hextech Ray in front instead of Kai'Sa.** A champion looks stronger, but costs 640 KB more before the first scroll and a seventh picture. Default: Hextech Ray.
5. **Names PoroPal and RuneRider.** Someone could have them. Default: keep; the Example chip says it.
