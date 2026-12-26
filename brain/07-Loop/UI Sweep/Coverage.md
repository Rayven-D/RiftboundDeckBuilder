---
tags: [loop, ui-sweep, testing]
updated: 2026-12-26
---
# UI Sweep Coverage

The inventory the `/ui-sweep` skill tests against: every page, every user-facing element and
the scenarios each needs, with the requirement IDs and strings that fix how it should behave.
It is the **floor** of a sweep: `ui-tester` also tests what it finds that isn't listed yet, and
`/ui-sweep` adds those to the section after each run. Built and kept by the skill
(`.claude/skills/ui-sweep/`); method in `.claude/skills/ui-sweep/checks.md`.

Each section's status lines say when it was inventoried and last swept, and at which commit.
A section marked `inventory: not built` is built by the next sweep that covers it.

Reports: one `Sweep <date>.md` per run in this folder, area notes in `<date>/`.

## Home and public pages
key: home
status: inventory: built 2026-12-13 @ 97fa560; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Routes: `/`, `/tournaments`, `/changelog`, `/privacy`, unknown route → `/`
Specs: [[Home Page]] (SPEC-017), [[Tournament Deck Catalog]] (SPEC-004), [[Changelog]] (SPEC-012), [[Privacy Notice Draft]], [[Accounts and Sync]] (signed-out rules)
Briefs: [[Brief H-786 Home and Redesign]], [[Critique H-202 Changelog]], [[Design Direction]]
Files: `web/src/app/pages/home/`, `pages/tournaments/`, `pages/changelog/`, `pages/privacy/`, `shared/changelog/`, `shared/privacy/`

Inventory notes: read from code and specs only (SPEC-017 Home Page 0.1.8, SPEC-004 CAT-080, SPEC-012 Changelog, SPEC-010 SYNC-104/009/159). Also read: `core/changelog/changelog-data`, `core/privacy/privacy-notice.md`, the footer in `app.html`, `app.routes.ts`. Pages are public and never gated (SYNC-009). Tab titles "<name> | Rift Builder": `Tournaments`, `What's new`, `Privacy notice`; Home's title is not set in the routes file (open).

### `/` Home (same page signed in or out, HOME-003; offline renders, no user data read, HOME-040)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Page order and headings | default, 1440 and 390, both themes, keyboard (tab order = DOM order), long text | HOME-001 order: hero, How it works, bands 3-7, footer. HOME-002: one `h1` "Know what you own." / "Own what you need." (second line accent); each band `h2`, `aria-labelledby`. AC 1 |
| h1 wrap | 375 px | HOME-012: no orphan word ("Know what you / own." not allowed) |
| Hero lede | default | HOME-010: "Add the cards you own. Add the decks you want. See which ones you can build and what's missing." |
| Button "Add to your collection" (filled, add icon) | hover, focus, keyboard Enter, pressed, signed out, signed in, deep link | HOME-010: to `/collection?add=1`. HOME-004: plain router link; signed out lands on the gated page's own sign-in panel; one-shot param kept through sign-in (SYNC-159 d). 44 px target (HOME-063) |
| Button "Import deck" (outlined) | same as above | HOME-010: to `/decks?import=1` |
| Hero note "Free account" | default, 390 vs 1440, signed in | HOME-003 same text for everyone, no signed-in variant. HOME-013: below 40rem on its own row, left edge on the buttons' edge (x 16 at 375) |
| Ownership fan (`role=img`) | first signed-out visit (entrance), return visit, signed in, reduced motion, both themes | HOME-010 decorative. aria-label "Three cards showing ownership: one missing, one with 1 of 3 copies available, one fully available". HOME-070: entrance plays once per page load, signed-out first visit only, under 1 s, not replayed on return. Signed in = no entrance. Open question 3 (open) |
| Hero size | 1440x900, 375x812 | HOME-061: hero at most 540 px tall; band 3 `h2` above the fold; phone actions above fold. HOME-060: no 100vh or 100svh sections |
| Eyebrow "How it works" + step tile 1 "Add your cards" / "Paste a list, CSV or Excel" | hover (lift), focus, keyboard, signed out | HOME-011: to `/collection?add=1`; whole tile is one link |
| Step tile 2 "Add a deck" / "Paste any deck list" | same | HOME-011: to `/decks?import=1` |
| Step tile 3 "See what's missing" / "Card by card, for every deck" | same | HOME-011: to `/decks`; gated, signed out shows sign-in panel |
| Band 3 Deck building (eyebrow, h2 "Build a deck and see how it plays out.", text) | default, 390 and 1440 | HOME-020. Panel right of copy at 40rem and up. Text: "Add cards from the whole catalog, with your own copies shown in full color. Energy and domain stats update as you build." (spec says "colour", code "color") |
| Link-button "Build a deck" (filled) | hover, focus, keyboard, signed out | HOME-020: to `/decks/new`. Gate on `/decks/new` not named in SYNC-009 (Open question 1); check what a signed-out visitor sees |
| Panel 3 "Rift Builder / Decks" + chip "Example" (deck tile, compact stats) | inert (Tab skips it, no pointer), many items, light and dark, 390 (tile at least 280 px wide) | HOME-040, 041, 042, 043. Hidden sentence: "Example: a deck tile showing 55 of 66 copies available, and its stats: 31 cards, average might 2.4." AC 5: "Storm Control (example)", "55 of 66 copies available", "83%" as its own element, "31 cards", chip "Average might 2.4". HOME-044: no meta stats |
| Band 4 Collection folders (h2 "Keep your cards where they belong.") + "Open Collection" (outlined) | default, hover, focus, keyboard, signed out | HOME-021: to `/collection`. Panel left (flip) at 40rem and up. Text: "Sort your cards into folders, see which ones your decks hold, and keep a Card Inbox for what's new." |
| Panel 4 "Rift Builder / Collection" + chip (place rail, collection tile) | inert, phone (card tile at least 96 px) | HOME-040/041. Hidden text: "Master collection, Card Inbox, In decks and two folders, and a card with 3 copies, 2 of them in a deck." |
| Band 5 Wishlist (h2 "Keep track of the cards you still need.") + "Open Wishlist" | click signed out | HOME-022; AC 4: URL `/wishlist` with its header and sign-in panel line. Panel right at 40rem and up |
| Panel 5 "Rift Builder / Wishlist" + chip (2 wishlist tiles) | inert, narrow tiles | HOME-022: chip "2 decks" (under 12rem), tooltip "Needed for 2 decks". Hidden text: "two wishlist cards, one wanted twice and needed for 2 decks." |
| Band 6 Locks and history (h2 "Lock a deck. Go back any time.") + "Open Decks" | default, signed out | HOME-023: to `/decks`. Panel left at 40rem and up |
| Panel 6 "Rift Builder / Deck history" + chip (Storm Control, "Locked" badge, version rows) | inert | HOME-023: last two versions. Hidden text: "a locked deck with its last two saved versions." |
| Band 7 Winning decks (h2 "Pick a winning deck to work towards.") | default, links check | HOME-024 (v0.1.7): no button or link; text only "The Top 8 decks of recent events, with their placings as published." (code still has a second sentence "Add one to your decks and see what you still need to build it." Likely mismatch to check). Nothing on Home links to `/tournaments` (AC 4) |
| Panel 7 "Rift Builder / Tournaments" + chip "Example" (Top 8 panel) | inert (no tab stops; `<details>` not reachable), phone vs desktop, light and dark, no layout shift | HOME-024, 040, 041, 044, CAT-080. Hidden text: "Example: an event's Top 8 with placings, players and Legends." No statistics |
| Layout and motion | 1440, 390, scroll, reduced motion | HOME-060 to 063 (content at most 80rem, copy at most 36rem, no horizontal scroll at 375). HOME-071: nothing animates on scroll. HOME-072: no layout shift when art loads. HOME-025 alternation. HOME-050: no "coming soon" text. HOME-051: sentence-case copy |
| Footer on Home | 1440, 390, signed in and out | HOME-005 / AC 13: both full Riot paragraphs ("Legal Jibber Jabber" line, General Policies line), no "Not endorsed by Riot Games." line |
| Home network | offline, signed in with data | AC 6: no Firestore read or write, no store read; still renders offline |

### Site footer (all four routes)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Short legal line "Not endorsed by Riot Games." (off Home) | click, keyboard, phone | SYNC-104 e / AC 118: links to `/privacy#who-we-are`, which scrolls to the "Who we are" heading (id `who-we-are`) |
| Footer nav (aria-label "Footer"): "Privacy notice", "What's new", "Assets" | hover, focus, keyboard, current page (`aria-current=page` + active style), 390 vs 1440, signed in and out | SYNC-104 e, LOG-010, LOG-012: order Privacy notice, What's new, Assets (to `/styleguide`). From 40rem links are right of the legal text; below that they sit above it, centred; DOM order legal then links |

### `/tournaments` (public, signed in or out; no deck controls, CAT-078/080)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| h1 "Tournaments" + lede "Recent events and their Top 8 decks." | default, 390, deep link, signed out, signed in | SYNC-009 (public). Not in the main nav since v0.33 (reachable by URL only). Lede wording is the builder's (open) |
| Example line "Winning decks will appear here." | default | CAT-080 (*default, proposed*). Replaced together with the panel when real events exist (CAT-030, not built, so it always shows today) |
| Example panel caption "Rift Builder / Tournaments" + chip "Example" + hidden alt | default, screen-reader text, light and dark | CAT-080; no middle dot (Brief No Middle Dot); inert, no "Add to your decks", no link, no tab stop |
| Event rows (`details`/`summary`: Example Regional Championship Nov 2026 open, Qualifier Oct 2026, Store Championship Oct 2026) | inert so not toggleable (verify; first event open shows 8 entries), many items, long text, phone swipe row vs desktop 8-wide | Placings 1st to 8th, "Player N", "Legend X", chip "Top 8", legend art `alt` = legend name. CAT-011 placings only; no stats (CAT-060 to 064, ADR-0003) |
| Panel width | desktop | max-width 46rem as built (open, not specified) |

### `/changelog` What's new (LOG-001; loads no Firebase, no requests, no storage; works offline)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| h1 "What's new" + lede "What's changed in Rift Builder, newest first." | default, 390, signed in and out, deep link | LOG-002 (one `<h1>`, tab title "What's new \| Rift Builder"), LOG-023 |
| Entry list (ordered, newest first) | many items, scroll, 390 vs 1440, both themes | LOG-020, LOG-070, LOG-071 (one column; reading width 44rem as built, spec text says 65ch centred, code is left-aligned: open). LOG-072 space and thin rule between entries, title larger than meta line |
| Entry title (`h2`) | long text (1 to 60 chars, wraps) | LOG-022, LOG-070 |
| Meta line "Version 0.0.X" + date | dated, undated, 390 wrap | LOG-021: American long date, e.g. "December 13, 2026", in `<time datetime>`, no timezone shift; `null` date shows "Coming soon" (LOG-052). Items separated by a gap, no glyph (H-1212). Top entry 0.0.5 "Scan your cards", 2026-12-13 (LOG-057) |
| Bullets (`ul`, filled muted dot) | 1 to 5 bullets, 140-char bullet, long unbroken word | LOG-022, LOG-050 to 058. No commit hashes, `appVersion` or stats (LOG-025) |
| Empty state "Nothing to show yet." | only via test data (open: not reachable in the real app; bad entries are skipped, LOG-024) | LOG-023, LOG-024 |
| Entry copy | read for tone | LOG-056/058: no claim about iPhone or phone support, speed or Riot approval; nothing the user cannot see |
| Entry points | footer "What's new", account menu "What's new" | LOG-010 to 012. Menu item after "Privacy notice", before "Sign out" (Account area; check as a link only) |

### `/privacy` Privacy notice (SYNC-104 a, b; public, static, no Firebase, no requests)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| h1 "Privacy notice" | default, 390, deep link | SYNC-104 b: heading "Privacy notice"; one `h1` (from the `#` line) |
| Date lines "Effective 2026-11-25" and "Last updated 2026-12-13" | default, stacked, small, muted | SYNC-104 b / SYNC-103 item 2; H-1215 stacked |
| Section headings (`h2`) and paragraphs | scroll long page, 390, both themes, long text | Sections include "Who we are", "What we store", "Your camera", "Who receives it", "Your choices", "Your rights (people in the EU and UK)", "Children", "Contact". Plain text and headings only, no embeds |
| Heading anchor `#who-we-are` | deep link `/privacy#who-we-are`, via footer short line | SYNC-104 e, AC 118. Check scroll lands on the heading and the sticky header does not cover it (open) |
| Bullet lists | many items, 390 | notice-markdown parse (ul) |
| Inline links (internal `/` links via router, same tab; external `href`; `mailto:` Contact riftbuilder.support@gmail.com) | hover, focus, click | `NoticeInlines` |
| Reading width | desktop | max-width 44rem, left-aligned (H-788 R-01) |
| Entry points | sign-in dialog link opens a new tab (`target=_blank`, `rel=noopener`); account menu item same tab | SYNC-104 c, d (Accounts area; check only that the page works from each) |

### Unknown route and shared behaviour
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Unknown paths `/nope`, `/import`, `/changelog/x` | deep link, signed in and out | SYNC-159 (a), LOG-001: `**` redirects to `/` (Home); no not-found page; URL becomes `/` |
| Route change between public pages | keyboard, back and forward, scroll reset, focus on route change | App shell. Heading order h1 then h2 on every page (LOG-070) |
| Theme and viewport | light and dark, 1440 and 390, reduced motion (hero entrance only) | HOME-043; all four pages |
| Signed-in vs signed-out parity | signed in with data and signed out | HOME-003, AC 2: same bands, buttons and "Free account" note; no "Your decks" strip |
| Offline | after first load | LOG-001, SYNC-104 a, AC 6: all four pages render with no network |
| Open items for RJ (Home Page Open questions) | n/a | 1: `/decks/new` not in SYNC-009 gate list. 3: entrance for signed-out first visits only. 4: alternating panel sides. 5: band order |

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| `/` · example deck tile lines "Example deck", "Partly available" chip, "Legal in Standard as of Dec 1, 2026", "Updated Nov 30, 2026" | default, 390, copy | sweep 2026-12-13 |
| `/` and `/tournaments` · Top 8 row horizontal overflow inside `inert` at 390 (only 3 of 8 visible) | phone, swipe | sweep 2026-12-13 |
| `/` · step tile link names include the subtitle ("Add your cards Paste a list, CSV or Excel") | screen reader name | sweep 2026-12-13 |
| Sidebar theme toggle is one button "Dark theme" with `aria-pressed` (no "Light theme" button) | keyboard, both themes (App shell area) | sweep 2026-12-13 |
| `/decks/new` signed out shows "← Decks", "New deck", the sign-in panel and "Load test data" | signed out (gate not named in SYNC-009, Open question 1) | sweep 2026-12-13 |
| Focus after footer link to `/privacy#who-we-are` | keyboard | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: new `pages/home/` (home-cards, home-pictures, top-eight-figure, _panel.scss; top-eight-example removed), `shared/changelog/` (changelog-entries, whats-new), `core/changelog/changelog.json` (0.0.10 undated); changed pages/changelog, privacy, tournaments, `app.html` footer
Specs: SPEC-017 0.3.0, SPEC-004 0.9.3 (CAT-080), SPEC-012 0.4.0, Privacy Notice Draft 0.14, SPEC-010 0.50.1 (SYNC-104), SPEC-021 0.4.3 (PRICE-090)

| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| `/` | Real card pictures: hero fan (Falling Star 0/3, Thousand-Tailed Watcher 1/3, Hextech Ray 3/3) | 390 first; loading placeholder (never half drawn), picture blocked/offline (stays, no message, no retry), data saver (none asked), entrance then pictures appear without replaying the fill, reduced motion (at once), no layout shift | HOME-010, 070, 080, 081 | 0.0.10 |
| `/` | Picture loading for the other panels | no scroll: only 3 pictures asked at 390x844 and 1440x900; scroll near Friends / Winning decks: Riven, Kennen, Kai'Sa once | HOME-080 | 0.0.10 |
| `/` | Band order: hero, How it works, Deck building, Add cards, Collection, Missing cards and wishlist, Friends, Locks and history, Winning decks | 390 one column (copy, action, panel); from 40rem sides alternate; tab order = DOM; no horizontal scroll at 390 and 320; 200 % text | HOME-001, 002, 025 | 0.0.10 |
| `/` Deck building | h2 "Build a deck and see how it plays out."; "Go step by step from Legend to finished deck, then test your opening hand."; "Build a deck" (filled, `/decks/new`) | panel "Rift Builder / New deck" + "Example": step chain (Main Deck current, Review next), 3 guide cards "3 missing" etc., compact stats (40 cards, might 1.8); inert, 390 fit, both themes | HOME-020, 040, 041 | 0.0.10 |
| `/` Add cards (new) | eyebrow "Add cards", h2 "Scan your cards with your camera.", "Or add them by deck or by set.", "Add cards" (outlined, `/collection?add=1`) | signed out (lands on gate, param kept), signed in (Add opens); panel "Rift Builder / Scan cards": strip card with count 2, look-alikes "I own this deck", "Set checklist" not focusable | HOME-026 | 0.0.10 |
| `/` Collection | "Sort them into folders, see prices, and mark foils and promos."; "Open Collection" | place rail + 2 tiles (Hextech Ray x3 FOIL, Watcher); at 390/200 % tiles go under the rail, no name cut | HOME-021 | 0.0.10 |
| `/` Missing cards and wishlist | eyebrow "Missing cards and wishlist"; "Open Wishlist" | "Missing 5 copies" chip, "Add to wishlist" look-alike, tiles x3 and x2; inert | HOME-022 | 0.0.10 |
| `/` Friends (new) | h2 "See what your friends own.", "Browse their cards and decks, then offer a trade.", "Open Friends" (`/friends`) | signed out (gate), panel PoroPal (2 decks, "Trade waiting for you") and RuneRider; "Trade" look-alike; long names at 320/200 % | HOME-027 | 0.0.10 |
| `/` Locks and history | "Open Decks"; panel "Kai'Sa Spells", "Locked", Version 3 "Current" and 2 | inert, change lines wrap at 390 | HOME-023 | 0.0.10 |
| `/` Winning decks, `/tournaments` | Real Top 8 panel, chip "Real results", "Riftbound Regional Championship: Europe", "Nov 6, 2026 to Nov 8, 2026", source line | 390 two rows of 4, all 8 visible (no swipe); wide 8 across; always open, not a details list; no player names; inert; hidden sentence matches; 200 % text | HOME-024, 043, CAT-080 | 0.0.10 |
| `/` Winning decks | text "The Top 8 of a Regional Championship." | no button or link in the band; nothing on Home links to `/tournaments` | HOME-024 | 0.0.10 |
| `/` panels | Hidden text alternatives (one per panel) | screen reader: each starts ". Example:" (Top 8 ". Results of...") and matches what is drawn; no tab stops inside any panel | HOME-040, 041 | 0.0.10 |
| `/changelog` | Feature rows (details/summary) in the 0.0.10 entry "Guided decks, a smarter scanner and more": 7 rows + "Other small things" last | 390; closed = headline + short line, open = headline + up to 3 lines; 44 px row; keyboard Enter/Space, focus ring, hover colour, chevron turns, reduced motion (no motion), several open at once, long text; row with no short ("Test your opening hand") | LOG-026 to 029 | 0.0.10 |
| `/changelog` | 0.0.10 meta line "Coming soon" (date null) | expected until release prep | LOG-021, 052, 063 | 0.0.10 |
| `/changelog` | Older entries 0.0.6 to 0.0.9 (password, scan, What's new popup, prices) as plain bullets; meta = date only, no "Version" | order, long scroll; rule between entries, rule under h1 on phones; no lede | LOG-021, 072, H-1420 | 0.0.9 |
| `/privacy` | New lines: displayed cards (What we store, Who can read it, delete list), unsaved new deck in session storage | read through at 390, wraps | Privacy Notice Draft 0.13, 0.14 | 0.0.10 |
| `/privacy` | "Last updated [set on release: date dev → main ships the next release]" | visible placeholder on dev; expected, must be dated by release prep | privacy-notice.md | 0.0.10 |
| `/privacy` | Password, price, What's new lines; dates shown long ("Effective November 25, 2026"); `#who-we-are` moves focus to the heading | footer short link from any page, also from `/privacy` itself; heading clear of the sticky header | SYNC-104, H-1420 | 0.0.9 |
| Footer (Home only) | TCGplayer notice "This product uses TCGplayer data but is not endorsed or certified by TCGplayer." under the 2 Riot paragraphs | shown signed out and by default; hidden when the user's price switch is off or the last read price document is off or malformed; wraps at 390; absent off Home | HOME-005, PRICE-090 | 0.0.9 |
| Footer | Links Privacy notice, What's new, Assets; large text | 390 and 320 at 200 %: each link whole, 44 px targets don't overlap each other or the legal line, clear of the tab bar | SYNC-104 (e), H-1943 | 0.0.10 |
| `/` hero | Lede "See which decks you can build and what's missing."; no note under the two buttons; tab title "Rift Builder" | 390: buttons only; signed in and out | HOME-006, 010 | 0.0.9 |
| `/` How it works | Step tiles are titles only ("Add your cards", "Add a deck", "See what's missing") | 390: icon left of title, no arrow, whole tile is the link; link name = title; 200 % text puts title under icon | HOME-011 | 0.0.9 |
| `/tournaments` | h1 then the panel only (no lede, no line above) | 390, deep link, signed in/out, offline | CAT-080, H-1420 | 0.0.9 |

#### No longer true in the old inventory
- Hero lede "Add the cards you own. Add the decks..." and note "Free account" -> new lede, no note (HOME-013 withdrawn).
- Step tiles with subtitles, and sweep row "step tile link names include the subtitle" -> titles only.
- "Ownership fan" of stand-in art -> real cards with pictures.
- Deck building panel "Rift Builder / Decks" deck tile (55 of 66, 83%, "Storm Control") and its text about color -> New deck guide panel, new text. Sweep row "example deck tile lines" is obsolete.
- Band 4 "Collection folders" with "Sort your cards..." -> eyebrow "Collection", new text, FOIL tiles.
- Winning decks text, chip "Example", invented events in details rows, "Player N"/"Legend X", sweep row "only 3 of 8 visible" -> one real Top 8, chip "Real results", all 8 visible.
- `/tournaments` lede and "Winning decks will appear here." -> both removed.
- `/changelog` lede "What's changed in Rift Builder, newest first." and "Version 0.0.X" in the meta line -> removed; top entry is 0.0.10, not 0.0.5.
- `/privacy` "Last updated 2026-12-13" -> placeholder (see above).
- "Nothing on Home loads data": still true for user and card data; card pictures are now requested from Riot's picture server.
- HOME-024 "Likely mismatch" note about a second sentence -> resolved, one sentence.

#### How to reach it with test data
- Home, Tournaments, Changelog, Privacy need no account or data: open signed out. Real pictures need network to Riot's picture server; `web/e2e/card-pictures.ts` answers them locally (`home-real-cards-h2000.e2e.ts` shows loading, blocked, data saver, reduced motion).
- Replay the hero entrance: full reload while signed out.
- Data saver: before load, define `navigator.connection.saveData = true`.
- Hide the TCGplayer notice: localStorage `riftPrices.tcgplayer` = `{"readAt":<now>,"doc":{"enabled":false}}`, or signed in turn off Account Information > "Show TCGplayer prices".
- 200 % text: add style `html { font-size: 200% !important; }` (`phone-text-h1943.e2e.ts`).
- Feature rows are visible on `/changelog` as built. For them in the dialog see the shell area.

#### Riskiest first (max 8)
1. Home at 390 top to bottom: nine blocks of real shared components scaled into panels; overflow or clipping is most likely here.
2. Home at 390 and 320 with 200 % text: many special cases in the SCSS (rail/tiles stacking, count badges, friend names, Top 8 legends).
3. Picture states (slow, blocked, data saver): placeholders, no layout shift, fan fill plays once.
4. `/changelog` feature rows by touch and keyboard at 390.
5. Both themes on real art: chips, FOIL mark, placing tags (HOME-043 contrast).
6. Panels inert: tab through the whole page; only page actions, steps and footer get focus.
7. Footer on Home at 390 with three paragraphs, and links at 200 %.
8. Signed-out Open Friends / Add cards / Build a deck from Home: gate and kept parameter.

Open: LOG-071 asks for a centred ~65ch column; code is left-aligned 44rem (code: left / spec: centred). LOG-027 still cites Home's Top 8 as a details example; it no longer is (spec text stale).

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| Account menu | Back while it is open, on any page. | sweep 2026-12-26 |
| Footer links and tab bar | offline, page not opened before. | sweep 2026-12-26 |
| Sort and ⋮ menus on Decks, deck page, Collection, Friends | Back while open. | sweep 2026-12-26 |

## Collection
key: collection
status: inventory: built 2026-12-13 @ 97fa560; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Routes: `/collection` (tiles, search and filters, folders, tags, card dialog and sheet, Add to your collection, Load test data, export, Card Inbox)
Specs: [[My Collection]] (SPEC-007), [[Collection Import]] (SPEC-003), [[Card Search and Filters]] (SPEC-014), [[Physical Copies and Folders]] (SPEC-015), [[Test Data]] (SPEC-013), [[Keyword Explanations]] (SPEC-011)
Briefs: [[Collection]], [[Collection Components]], [[Brief H-707 Collection Folders]], [[Critique H-723 Collection Places]], [[Brief H-698 Card Dialog Mobile]], [[Dialog Conventions]]
Files: `web/src/app/pages/collection/` (collection-page.html/.ts, collection-gate, collection-select, guest-banner, guest-load, test-data-dialogs), `shared/collection/` (collection-tile, count-badge, lock-band, place-rail, places-view, card-dialog, card-tags, tags-dialog, bulk-tags-dialog, tag-edit, move-dialog, delete-copies-dialog, folder-dialog, export-csv, test-data, keyword-list, card-data-as-of), `shared/card-sheet/` (card-sheet), `shared/search/` (card-search-bar, card-filters-sheet), `shared/import/` (add-menu, add-list, collection-add-dialog, import-dialog, fill-step, removal-step, collection-commit, file-drop). Shared: page-fab, empty-state, meta-chip, snackbar notices, app-card-facts, hidden-badge.
Note: the Add menu also holds "Scan cards" (SPEC-020, camera browsers only, last pill). Whether the Scan screen belongs to this area is not stated. IDs below come from code comments; exact strings from code constants. Check them against the specs.

### /collection: page header and phases
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| h1 "Collection" (visually hidden on phones) | default, focus after route, phone-only (hidden) | COLL-121 (a) |
| Lede "Every card you own." | empty phase | COLL-010 |
| Count line (live region, `role=status`) | default, loading skeleton, one card vs many, filtered, long, undo (count changes) | COLL-010, COLL-112 |
| Phone place switcher button (aria-label "Location: <name>", opens a sheet) | phone-only, focus, keyboard, long folder name | COLL-121 |
| Tablet place button (aria-label "Place: <name>", menu: rows, "Folders" eyebrow, "New folder") | tablet width only (40rem to desktop), keyboard, disabled "New folder" at 100 folders | Brief H-707 §2.2; "You can have up to 100 folders." |
| Tags button (sell icon; icon-only on phones, aria-label "Tags") | default, hover, focus, phone, empty collection (still shows), signed out (open) | COLL-126 (c), COLL-127; "Tags" |
| Export CSV button (title "Exports your whole collection."; icon-only on phones, aria-label "Export CSV") | default, hover/title, phone, empty (hidden), many items, long names, download file | IMP-055, COLL-094 (j) |
| Select / Done toggle (aria-pressed; phone icon only, aria-label "Select cards") | default, pressed, phone, from 40rem sits under Sort by, Master and folders | COLL-118 (a),(k); "Select", "Done" |
| Folder menu (aria-label "Folder actions for <name>"): Rename, Change icon, Use for decks (menuitemcheckbox), Hide from friends / Show to friends, Delete folder | folder place only, keyboard, Escape, absent on Card Inbox | COLL-113, COPY-010..016, FRND-042 |
| Place status chips: "Used for decks", "Not used for decks", "Hidden from friends" | folder place, live-region text "2 copies of 1 card, Used for decks" | COLL-112 v0.40 |
| Place heading h2 with icon (desktop and tablet; phones use the switcher) | focus on place change, long name | COLL-113 |
| Tag line with "Show" button | excluded-tag cards hidden, press Show | COLL-082 (open: exact copy) |
| Floating Add button (label "Add to your collection", plus icon, popup=menu) | default, hover, focus, pressed (becomes x), hidden while loading/empty/selecting/guest/banner, phone above tab bar | COLL-094 (a),(b),(f),(g), COLL-131 |
| Loading skeleton ("Loading your collection…" hidden text, shows after 200 ms) | loading, slow network, reduced motion | R-06 (H-788, H-798) |
| Empty state: "Your collection is empty" / "Add the cards you own and they'll show up here." | empty, signed in vs guest | COLL-090 (e), COLL-094 (g) |
| Empty-state button "Add to your collection" (inline Add menu) | default, focus, keyboard, menu open, guest (absent) | COLL-132 (b) |
| "Load test data" button under it (flag on only) | flag on/off, focus, opens dialog | TEST-002 |
| Unreadable banner "Your collection couldn't be read. It may have been saved by a newer version of Rift Builder. Nothing was changed or deleted." + Reload | error | COLL-090 |
| Catalog-error banner "Card data couldn't load. Your cards are safe. Names and images will show once it loads." + Try again | error, offline, retry | COLL-090 (a),(b) |
| Folders-unreadable banner "Your folders couldn't be read. Copies are shown in Master collection only." | error | COLL-119, COPY-104 |
| Test-data banner "You're looking at test data: invented cards, not yours." + Change set (flag on) + Remove test data | with results, no results, flag off, not dismissible | TEST-010, TEST-041 |
| Guest banner "You're trying Rift Builder with test data. Nothing is saved: it's gone when you reload." + Change set + Remove test data | signed out | TEST-063, TEST-064 |
| Dismissible notices (Dismiss icon button): URL ignored-params notice; "Locked decks couldn't be read, so locked copies aren't shown."; "Your decks couldn't be read, so Decks that need this card isn't shown."; "The ban list couldn't load, so ban status is unknown." | each, dismiss, deep link with bad params, keyboard | SEARCH-070, COLL-117 |
| Unresolved cards section (h2 "Unresolved cards", "These cards aren't in the current card data. Import them again to match them.", rows "<cardKey> ×3") | Master only, many rows, long key | (open: ID) |
| Data-as-of line (muted, end of page) | list shown, empty, hidden on test catalog or failed load | COLL-124 |
| Whole-page file drop ("Drop to add to your collection") | drag file over, list or empty phase, guest (disabled), wrong file type | COLL-094 (i), IMP-062 |
| Deep link `/collection?q=…&sort=…` plus filter keys | deep link, back/forward, defaults left out | SEARCH-070 |
| Gate (collection-gate) | signed out (guest view), signed in | (open) |

### Places: rail (desktop), sheet (phone)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Rail nav "Collection places": Master collection, Card Inbox, "Folders" list, "New folder" | desktop only, selected (aria-current), hover, keyboard, loading ("Loading your places…"), 100-folder limit, many folders, long names, "not for decks" block icon | COLL-113, COPY-009, Brief H-707 |
| Phone place sheet (Close, same rows) | phone, open from switcher, Escape/Back, focus return | COLL-121 |
| New / Edit folder dialog: name field, icon radiogroup, "Use cards in this folder for decks" switch with help ("Decks can take free copies from this folder." / "Decks won't use copies in this folder. Copies already in decks stay there."), Create folder / Save, Cancel | empty name "Give the folder a name.", 40+ chars "Names can be up to 40 characters.", duplicate "You already have a folder called <name>." (also "Card Inbox"), 100 limit, keyboard, Escape | COPY-010, COPY-011, COPY-016 |
| Delete folder confirm "Delete <name>? Its 84 copies move to Card Inbox." / "Delete <name>?" | cancel, confirm, singular "Its 1 copy moves", snackbar "Folder deleted." | COPY-015 |
| Empty-place states: "Nothing in <folder> yet" + "Move copies here from a card's details."; Card Inbox "No copies here." | folder, Card Inbox | COPY-017 |
| No match in place: "No cards in <place> match these filters." + Clear all + "Search Master collection" | filters in folder | COPY-017 |

### Tiles and grid
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Card tile (button, listitem; aria-label has name, printing, count) | default, hover lift, focus ring, keyboard Enter/Space, stand-in art, long name, landscape cards, variant ribbon, hidden-from-friends dot, lock band | COLL-125, FRND-043 |
| Count badge (bottom right, x2 and up) | 1 vs 2+ vs 99+, with lock band | COLL-125 |
| Virtual grid (`role=list`, "Your cards", arrow-key roving focus) | many items (5,000 test set), scroll, resize columns 390/768/1440, keyboard arrows/Home/End, deep scroll then filter | R-06 |
| Select-mode tile (checkbox role, check circle) | selecting, selected, Space toggle, phone | COLL-118 (b) |
| Selection bar (sticky): "3 cards selected" + chip "6 copies"; Cancel; Hide from friends / Show to friends; Tags…; Move to…; Remove from collection (icon-only on phones, above tab bar) | none selected (disabled with reason "Select at least one card."), all locked ("These cards are in locked decks. Unlock a deck to move or remove its cards."), busy, hover tooltip of the reason, keyboard on disabled-interactive | COLL-118 (e), COLL-027, FRND-042 |
| Move confirm "Some decks contain these cards you are about to move. Proceed?" (Move) | decks affected | COLL-118 |
| Remove confirm "Are you sure you want to delete these cards?" / "N copies will be deleted from your collection. This can't be undone." / "Delete N copies"; notes "Some decks contain some cards you are about to delete." / "Some cards are in locked decks and will be ignored."; snackbar "N copies removed." | cancel, confirm, undo, singular | COLL-118 |
| Bulk Tags dialog: "What to do" Add / Remove, Tag combobox, Clear tag, Add tag / Remove tag, Cancel | errors "Pick a tag.", "All selected cards already have this tag.", "None of the selected cards has a tag.", "Every selected card already has 20 tags.", "Every selected card already has this tag or has 20 tags.", "That tag no longer exists."; create by typing; undo | COLL-027 |

### Search and filters (app-card-search)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Name search field (label "Search") and "Clear search" button | typing and debounce, clear, long text, paste, no match, disabled while loading, Escape | SEARCH-010, COLL-040 |
| Sort by (desktop select, phone menu): "Set & number", "Name", "Copies" | each option, keyboard, selected check, URL updates | COLL-034 |
| Filter group buttons (Cost, "More", others with data) with count chip "n selected" | open menu, multi-select, keyboard, Escape, "Filter keywords" field, "Include rules text" toggle, domain modes "Any of" / "Fits these domains", keyword modes "Has any" / "Has all", number steppers | SEARCH-056 (open: group list) |
| Filters button (aria-label "Filters" / "Filters, N active") and Filters sheet (phones: title "Filters", Close, sections, "Clear all") | phone-only sheet, desktop menus, many active | SEARCH (open: IDs) |
| Filter chips (aria-label "Remove filter: <x>") and "Clear all" | many chips, remove one, clear keeps typed name | SEARCH-052 |
| "Excluded from decks" chip (aria-label "Remove filter: Excluded from decks") | from the tag-line Show, remove | SEARCH-038 |
| No-match states: "No cards match these filters." + Clear all; "No cards match “<query>”." + Clear search | filter only, query only, both, very long query | SEARCH-052 |

### Card dialog (desktop) / card sheet (phone)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Dialog / sheet (title = card name, Previous card, Next card, Close, drag handle) | open from tile, step with arrows, first/last disabled, Escape, Back on phones, focus return, scroll body, swipe down, long name, landscape art | COLL-103, Brief H-698, Dialog Conventions |
| Art with ban label | banned, restricted, ban list unknown | COLL-103 |
| Printing line with copies chip, details, rarity line | default, stand-in, many copies | COLL-103 (c) |
| "Foil copies" row (group "Foil copies of <printing>", Fewer foil copies / More foil copies, digits-only box, "of <m>"; added H-1641) | 0 / some / all foil, − at 0 and + at <m> disabled but focusable, typed above <m> (becomes <m>), Escape discards, blur commits, FOIL tile switches in place to the unmarked tile at 0 (and back at <m>), announcement "Foil copies: n of m", hidden for a foil-only print, a promo / FOIL PROMO tile, Card Inbox / folder / deck / In decks counts, 390 and 1440, both themes | COLL-139, COLL-140, IMP-083 (m), [[H-1640 Foil Marking Brief]] §3 |
| "Hidden from friends" mark | hidden card | FRND-043 |
| Place block: lead, "Move…", "Remove from folder" + "Remove how many?" stepper (Fewer/More copies) + Remove, delete label button | Master vs folder, 1 vs many copies, locked, unavailable note, read-only | COLL-116, COPY-071 |
| Printings list (current marked "(this one)", others are buttons) | one vs many printings, switch printing | COLL-103 |
| Excluded-from-decks line | tagged excluded | COLL-082 |
| Card facts block | default, long rules text | OWN-014a |
| Tags section (chips with "Remove tag <x>", "Add a tag" combobox, "Create “<x>”", "You already have a tag called “<x>”.", "A printing can have at most 20 tags.", "Copies with no printing chosen can have at most 20 tags.", status "Added tag “<x>”." / "Removed tag “<x>”.") | add, create, remove, duplicate, 20 limit, 40-char limit, undo, keyboard | COLL-128 |
| "Where your copies are" rows (icon, name, printing, count, Locked / Read-only / Move button aria-label "Move copies from <name>", deck links) | many places, locked, deck link navigates | COLL-116 |
| Move dialog (From, Printing, Copies stepper, "Move to" radiogroup, Cancel; multi-item steppers "Copies of <x>") | min/max steppers, disabled destinations, snackbar "Moved 1 copy of X to Y." plus " <Deck> is now 1 copy short." | COPY-023, 072, 073 |
| Delete copies dialog (From select, Copies stepper, Cancel, Delete) | focus on Cancel first | (open: ID) |
| "Decks that need this card" (rows "Needs 2 more", link, empty, unreadable) | none, many, decks unreadable | COLL-117 |
| Friends section ("Hides every printing of <x> from friends." / "Friends don't see any printing of <x>." with Hide / Show to friends) | toggle, undo | FRND-043, 044 |
| Keywords section (keyword list, as-of) | with and without reminders | SPEC-011 KW-030..053 |

### Tags dialog (header Tags)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| "Your tags": New tag form (label "Tag name", Create tag), list "Tags" with Rename / Delete icon buttons (aria-label "Rename tag <x>" / "Delete tag <x>"), "Exclude from decks" switch with help text and marker, Done | empty "You have no tags yet.", "Enter a tag name.", 40 limit, control chars, 200 limit "You can have at most 200 tags.", duplicate, save failed "Your tags couldn't be saved.", delete confirm "Delete tag", undo snackbar | COLL-127..129, COLL-022, COLL-082 |

### Add to your collection (Add menu, Paste, Import, Search, Load test data)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Add menu (scrim, pills top to bottom: Paste, Import, Search for a card, Scan cards when camera) | open by click and by keyboard, Arrow/Home/End/Tab wrap, Escape, scrim press, Back on phone, opener drawn as x (fab) or as itself (inline), page behind inert, no camera (3 pills) | COLL-131..134, SCAN-001/002 |
| Import pill opens file picker (csv/txt) | pick file, cancel picker, wrong type | COLL-134 (b), IMP-062 |
| Add dialog "Add to your collection": lede "Paste the cards you own.", text area, Continue | empty, huge paste, format line "Read as <format>: <reason>." + Change / "Read the text as" menu, drop a file | IMP (open: IDs) |
| Review step: "Ready: N copies of M cards.", "None of these lines match a card. Go back and fix them.", "Not matched, left out of the import:", "Check these:", mode radios "Add to your collection" / "Replace your collection" with hints, Add cards / Replace collection, Back, "Saving…" | each mode, no matches, partial, cancel, Escape, offline | IMP (open: IDs) |
| Pick step: "Pick the card you meant", "Use all best matches", "best match", "Leave it out", "+N more…", "Nothing to add yet. Pick a card for a line below." | ambiguous lines, many options | IMP (open: IDs) |
| Replace confirm "Replace your collection?" (Replace) | cancel, confirm | IMP (open: ID) |
| Fill decks step "Fill your decks?" (Back, Cancel, "Add and fill decks" / "Replace and fill decks", "Add without filling" / "Replace without filling"; "Your decks changed. Check the plan and try again.") | decks short of cards, plan changed | IMP-081 |
| Removal step "Where should the rest come from?" (Use suggested, "(unlocks this deck)", "N more to remove", "These decks will be unlocked: …") | replace shrinking a deck, locked decks | IMP-050b, COPY-062 |
| Commit result snackbar with Undo ("Import undone."), Undo confirm ("Undo the import?", "Your collection changed after this import. Undoing it also loses those changes.") | undo, undo after changes, failures "Couldn't save your collection. It wasn't changed. Try again.", "Couldn't save: this device's storage is full. Your collection wasn't changed.", "Card data couldn't load, so the cards can't be matched yet. Try again in a moment." | IMP-052, IMP-075, COLL-058 |
| Search for a card dialog (title "Search for a card", search, tiles +/-, per-printing "You own N", footer "No cards yet" / "Add 1 copy" / "Add 3 copies", Show list / Hide list, Remove line, Close, "Saving…", at 99 "You can add up to 99 copies of one printing at once.", Discard confirm "Discard your list?" with Keep adding / Discard) | add and remove, 99 max, close with list, test-data block | SEARCH-065, IMP-082 |
| Add blocked with test data "Remove your test data before adding cards, so test and real cards don't mix." | test data present | TEST (open: ID) |
| Load test data dialog (title and text "Fill your account with invented cards…", Small "150 cards, 3 decks", Large "5,000 cards, 3 decks (a long list, to test scrolling)"; "You're offline.", "Loading…", "Test data loaded.", "Couldn't load test data. Check your connection and try again.", "You already have real cards, so test data can't be loaded.", "Replace your test data with the Small set? Your own decks are kept.") | flag on/off, offline, signed out (guest text, memory only), real cards present, replace, large set scroll | TEST-002, TEST-020..022, TEST-060, TEST-063, TEST-064 |
| Remove test data confirm "Remove test data?" (signed in text / guest "This removes the invented cards and decks from this page."), snackbar "Test data removed." | cancel, confirm | TEST-064 |

### Export CSV
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Download of the collection CSV (CRLF lines, quantity then name) | many items, special characters, empty (button absent), test data, notices for unmatched | IMP-055 rules 1-10 |

Open (not found in code or specs read): exact filter group list for Collection, Scan cards screen ownership, wording of the tag-line copy, guest Tags/Export behaviour.

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| `/collection` rail · "In decks" place (`?in=decks`, count, "0" for an account without decks) | default, phone sheet, empty | sweep 2026-12-13 |
| Tiles · "ON" ribbon (Overnumbered, green) | contrast, meaning without the aria label, with the ×N badge | sweep 2026-12-13 |
| Card dialog · "In this folder: N copy" + "Remove from folder" + "Delete from collection" (folder) vs "Delete from collection…" (Master); hidden when every copy is locked | Master vs folder, locked | sweep 2026-12-13 |
| Card dialog · "1 not counted in your decks" line and the Where row note "Not used for decks: tagged <tag>" | exclude tag | sweep 2026-12-13 |
| Card dialog · status "Added tag “x”." | add tag | sweep 2026-12-13 |
| Your tags · row marker "Excluded from decks", "No copies", status "Created tag “x”." | create, exclude | sweep 2026-12-13 |
| Delete tag confirm "Delete the tag “x”?" + "It will be removed from N cards (N copies). Your cards stay in your collection." + "N copies will count in your decks again." | cancel, confirm | sweep 2026-12-13 |
| Add blocked alertdialog (from the FAB menu with test data): Cancel / Remove test data | focus back to the FAB | sweep 2026-12-13 |
| Paste step · "Read as Plain text: no section labels found." + Change; "N cards from N lines, N lines need fixing"; "Add at least one line with a number and a card name first." | no-number lines, all bad, mixed | sweep 2026-12-13 |
| Search for a card · Add 1 / Remove 1 overlay on the tile, status "<name>: 1 on your list.", filters Domain/Type/Set/Variant/More, "Showing 2 of 1,415 cards" | add, remove | sweep 2026-12-13 |
| Snackbars · "Hidden from friends." / "Shown to friends." + Undo; "Added 1 copy of 1 card." + Undo; "Exported N copies of M cards." + OK; "This card is no longer in your collection." + OK; "Your decks now hold their own copies. Cards that didn't fit stay missing." + OK | each | sweep 2026-12-13 |
| Bad deep link notice exact text "N filter values not found and were ignored" (help icon) + Dismiss |  | sweep 2026-12-13 |
| Signed-out gate | "Load test data" under Sign in (guest Small/Large) | sweep 2026-12-13 |
| Filters persist across visits: `/collection` came back as `?cat=legend` after a filter was left on | reload, new visit | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: new `shared/set-checklist/`, `shared/endless-list/`, `shared/card-text/`, `shared/prices/`, `shared/cards/stand-in*`, `shared/add-cards/card-count-tile`, `shared/collection/` (tile-rows, price-filter(-body), price-slider, foil-option), `shared/scan/` (scan-screen, scan-list, scan-picker, scan-strip(-card), scan-extra-dialog), `core/prices/`. `card-data-as-of` line gone.
Specs: SPEC-007 0.60.1, SPEC-003 0.46, SPEC-015 0.15, SPEC-020 0.12.1, SPEC-021 0.4.3, SPEC-014 0.12.0, SPEC-022 0.2.1, SPEC-011 0.6.0
| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| Scan strip | Foil / Promo tab above the strip (checkboxes "Foil", "Promo"; one tab, Foil left) | only Foil, only Promo, both, neither (foil-only print, no promo version), toggle moves the copy to another list row, Tab order before strip, while paused, both themes, reduced motion | SCAN-160..165, 173..175 | 0.0.10 |
| Scan pill | "Card already scanned. Adding an extra copy in 2 seconds." + **Pause** (name "Pause scanning") | same card held, press Pause in time, let it add, focus on Pause when it vanishes (goes to top-bar pause), 320/390 wrap | SCAN-167 | 0.0.10 |
| Scan pause tooltip | "When you're ready, click this" at the pause/play button | after message Pause and after extra dialog answer only; takes no focus or presses | SCAN-169 | 0.0.10 |
| Scan extra dialog | alertdialog "Add <card> x3 to scanned list?": -, "Copies" box, +, **Discard**, **Add** | 3 extra copies with no movement; min 1, row max 99, empty box disables Add, Escape/backdrop do nothing, closing scanner closes it, focus returns to pause button | SCAN-171, 172 | 0.0.10 |
| Scan strip and list | stand-in words "Stand-in picture" (strip, list row, picker option ", stand-in picture") | scan a stand-in card, long name, narrow phone | SCAN-181 | 0.0.10 |
| Scan list | rows per printing AND kind; FOIL/PROMO chip on art, word "Foil"/"Promo"/"Promo foil" after code | same card plain + foil + promo, -/+/bin per row, 99, row price (foil price) | SCAN-161, 175, 176 | 0.0.10 |
| Scan review | Add dialog opened on review: scanned rows with chip, no Add/Replace choice for scan | marked rows keep marks after Add; Back returns to camera with list; Undo | IMP-084 | 0.0.10 (dialog itself 0.0.9) |
| Add menu | pills now Paste, Import, Search for a card, **Set checklist**, Scan cards (4 without camera) | keyboard wrap, End = last pill, short-screen/landscape pill scroll, test data blocks it; guest has no button | COLL-131, 134 (h) | 0.0.10 |
| Set checklist | sheet/dialog "Set checklist": set select (name + count), "No." box (name "Card number. Enter adds 1.") | newest set first, last set remembered per account on device, jump rings tile after 150 ms ("7a", "301*"), Enter adds 1, "No card X in this set.", phone focuses dialog (no keyboard pop), desktop focuses the box | SEARCH-075..077 | 0.0.10 |
| Set checklist | grid of count tiles (picture, number, "Own N", - only from 1, variant chip, "Stand-in picture" note) | tap adds, - removes and focus moves to tile, 99 limit text on picture, long set scroll, 3 columns at 390, landscape Battlefields | SEARCH-076, 079 | 0.0.10 |
| Set checklist footer | "Tap a card to add it." -> "Show list"/"Hide list" + "Add N copies" / "Saving…" | list across sets ("Your list" + totals chip), scroll position and focus kept on Hide, fill step "Fill your decks?" in grid's place (Back/skip/fill), commit error line, close with list -> "Discard your list?" (Keep adding), close while saving | SEARCH-078, 082; IMP-086, 081 | 0.0.10 |
| Card count tile (checklist, I own this deck) | picture button, - button, count tag | hover ring, focus, pressed, aria-disabled, forced colours | SEARCH-076, OWN-175 | 0.0.10 |
| Sort by | "Price: low to high", "Price: high to low" (desktop select, phone sort icon menu) | only with prices shown; no-price cards' position; switch prices off while sorted -> "Set & number" order; URL | COLL-141, PRICE-130 | 0.0.10 |
| Price filter (phone) | "Price" section in Filters sheet, after Keywords | applied only by Show (count updates live), Clear all, drag slider inside sheet must not swipe sheet down, Back | COLL-142 | 0.0.10 |
| Price filter (desktop) | "Price" button (count chip "1", "Price, 1 active") opens panel dialog "Price filter" | open, arrows on slider, Escape, outside press, focus return | COLL-142 | 0.0.10 |
| Price slider | two handles "Lowest price"/"Highest price" (values "No lower limit"/"No upper limit"), range text "Any price"/"Up to $5.00"/"$1.00 or more"; checkbox "Include cards with no price info"; "Cards with no price info show until you set a range." | keyboard, tap on track, both handles at one end, touch targets, large text | COLL-142 (a)-(b) | 0.0.10 |
| Price chip + URL | removable chip "Price: ... (or no price info)"; `priceMin`, `priceMax`, `noPrice=1` | remove, deep link, bad values -> "Some link filters were ignored.", no match with price only, inside a folder | COLL-142, price-filter.ts | 0.0.10 |
| Tiles | price chip bottom left, only during a price sort (link to TCGplayer, sibling of tile button) | press chip vs tile, Tab (only the current tile's chip), Select mode (plain, press selects), "No Price Info", with count badge and stand-in chip, 3 across at 390 | PRICE-131 | 0.0.10 |
| Tiles | "Stand-in" chip top right; name says ", stand-in picture" | with Select check, hidden-from-friends dot, 320-360 wide | CARD-086, COLL-145 | 0.0.10 |
| Tiles | virtual rows now `app-tile-rows` (regression) | fast flick, rotate/resize, arrows/Home/End, focus kept on change, Back restores scroll, open card from deep in list | COLL-066, 093 | 0.0.10 |
| Card dialog | "Promo copies" row under Foil copies (Fewer/More promo copies, box, "of N") | only printing with a promo version or copy, stays at 0, foil+promo copy counts in both, tile switches in place, announcement "Promo copies: n of m" | COLL-143, 144 | 0.0.10 |
| Card dialog | art note "Stand-in picture. This printing may look different." | stand-in; layout on phone | CARD-086 (b) | 0.0.10 |
| Card dialog / facts | keyword tags (slanted, not controls) and cost/domain icons in rules text and Keywords rows | wrap at 390, 200% text, both themes, screen reader words, `[C]` follows card's domains; no "as of" line | SPEC-022, SPEC-011 | 0.0.10 |
| Filter menus / sheet / chips | domain and category icons | alignment at 390 and desktop, both themes, forced colours | SYM-020 | 0.0.10 |
| Search for a card | results auto-load 60 at a time; "Show more cards" hidden until keyboard focus | scroll to end, Tab past list (loading pauses), press by keyboard focuses first new card, new query returns to top; same in scan picker search (no visible paging) | SEARCH-083 | 0.0.10 |
| Search for a card | "Stand-in picture" line, "You own N" | stand-in result and list row | SEARCH-073 | 0.0.10 |
| Export CSV | special-set and stand-in codes (T1A/T1S) | export with stand-ins, re-import round trip | IMP-055, CARD-088 | 0.0.10 |
| Scan screen | top bar: Close, "Scan cards", Torch, Choose camera, Chime, Pause/Resume scanning | 390x844 fit, each toggle pressed state, tooltips, torch only if supported, camera menu only with 2+, focus | SCAN-019, 044, 105, 125 | 0.0.9 |
| Scan screen | states: spinner ("Starting the camera…", "Loading the card reader…", "Loading the card data…", "Waiting for the camera. Allow access."); errors with "Try again" / "Search instead" | denied, no camera, start failed, reader offline, data failed | SCAN-018, 070..074 | 0.0.9 |
| Scan screen | guide box, hint "Hold one card in the box.", "Turn your phone upright to scan.", tap to focus, status pill, "Scan anyway" | landscape, after Skip/Remove, long pill at 320, paused | SCAN-012..014, 097, 132 | 0.0.9 |
| Scan strip | card art, name, code, count, TCGplayer chip, "Not right?" | new card entrance, long name, sheet pauses scanner | SCAN-108, 118, 119 | 0.0.9 |
| Scan picker | sheet "Is this the right card?" / "Change printing": best guess, options, "None of these", "Skip"/"Back", search "Card name or code" | arrows across grid, 99 refusal, no match, Escape = Skip (pick) or no change | SCAN-050..055, 061, 120 | 0.0.9 |
| Scan tray/panel | collapsed tray (totals + show/hide, "Add N copies"), rows, "Search instead", "Earlier list kept (N cards)." + Start over, "Removed X." Undo | phone tray vs desktop panel, reload keeps list, close with list -> discard confirm, many rows | SCAN-060..065 | 0.0.9 |
| Page totals | rail row totals (desktop); "Total: $X" chip by count line (below 64rem); "Prices from TCGplayer, updated <date>" + notice at foot | loading skeleton, prices off (no gap), filters don't change totals, "N copies with no price info", phone wrap in folder header | PRICE-064, 090, COLL-138 | 0.0.9 |
| Card dialog | price link chip under printing line | "No Price Info" (muted, no link), foil tile price, opens new tab | PRICE-060, COLL-138 (a) | 0.0.9 |
| Selection bar / delete | "Delete from collection…"; dialog "Delete N copies?" "Can't be undone." (+ "Locked copies are skipped; some decks lose cards."), snackbar "Deleted N copies." | one vs many, locked, in decks, 390 icon buttons | COLL-118 (e) | 0.0.9 label; dialog copy not checked |
| Add dialog | shorter copy: no lede; hint "e.g. 3x Lightning Rush"; "N cards ready."; "Left out:", "Check:"; radios without hints | format line only when not plain text; Cancel/Escape/backdrop with text -> "Discard your list?" (Keep editing); .xlsx accepted | IMP-060, review-step code | 0.0.9 or earlier |

#### No longer true in the old inventory
- Lede "Every card you own." -> removed. Empty state is heading "Your collection is empty" + button only (no body line).
- Export CSV title "Exports your whole collection." -> no title.
- Count line when filtered -> "Showing N of M cards".
- Unreadable banner -> "Your collection couldn't be read. Nothing was changed." + Reload. Catalog banner -> "Card data couldn't load. Your cards are safe." + Try again.
- Unresolved section text -> "Not in the card data." Data-as-of line -> gone (COLL-124 removed); price attribution is at the foot now.
- Banners -> "Test data." and guest "Test data. Nothing is saved." (code and Test Data spec agree; code: this / spec: My Collection and Accounts and Sync ACs still quote the long guest sentence). Remove text "Your own decks and folders stay."; add blocked "Remove test data first."; load text "Load invented cards to try the app."
- URL notice "N filter values not found and were ignored" -> "Some link filters were ignored."
- Selection "Remove from collection" + "Are you sure you want to delete these cards?" + "N copies removed." -> see Delete row above.
- Move notice "Moved 1 copy of X to Y." -> "Moved 1 X to Y."
- "You have no tags yet." -> "No tags yet."; bulk "All selected cards already have this tag." -> "Already tagged."; delete-tag body starts "Removed from N cards."
- Undo confirm body -> "Undo also reverts later changes." Pick note "Used code X."
- Review step "Ready: N copies of M cards.", "Not matched, left out of the import:", "Check these:", radio hints, lede "Paste the cards you own." -> see Add dialog row.
- Add menu "Paste, Import, Search, Scan (3 without camera)" -> five pills, four without camera.
- "Show more cards" button in Add cards hosts -> automatic loading (SEARCH-083).
- "Scan screen ownership not stated" -> covered above; it opens from this page's Add menu.

#### How to reach it with test data
- Sample cards: empty Collection -> "Load test data" -> Small (150) or Large (5,000); needs the flag (off in production). Test data BLOCKS Add, Scan and Set checklist: for those use an account or e2e seed with non-test cards (`web/e2e/fixtures.ts` `buildSeed`, `seedStorage`, `blockFirebase` write `rift.*` localStorage, no sign-in).
- Set checklist: FAB "Add to your collection" -> Set checklist (`web/e2e/set-checklist-h1101.e2e.ts`). Signed in only, not guest.
- Prices: seed localStorage `riftPrices.tcgplayer` = {readAt, doc} with invented prices, or a `prices/tcgplayer` doc on the emulator (`web/e2e/prices-h1513.e2e.ts`, `collection-price-h1733.e2e.ts`). Prices off: doc `enabled: false` or the account's price switch.
- Stand-ins and promo versions: seed `riftPrices.standins` (`web/e2e/scan-stand-ins.ts`, `stand-ins-h1764.e2e.ts`, `stand-in-label.ts`).
- Foil/promo tiles: import a CSV with mark columns or set them in the card dialog (`collection-foil-h1641.e2e.ts`, `collection-promo-h1765.e2e.ts`, `mark-tiles-h1514.e2e.ts`).
- Scan: needs a camera. `web/e2e/fake-camera.ts`: `installFakeCamera`, `showCard`, `installHeldReader`, `holdExtraCopy`, `tune`, `removeCameraApi` (`window.__cam` drives failures). Real-phone only: torch, focus, lens choice, chime, heat, real reading of foil/signed cards.
- Keyword/icons: open any card with keywords or costs (`card-symbols-h1792.e2e.ts`).

#### Riskiest first (max 8)
1. Scan stage at 390x844: top bar (up to 5 round buttons), pill with extra button, Foil/Promo tab, strip with price and stand-in line, tray all share one screen.
2. Extra-copy flow (hold the same card): 2 s timer, Pause, 3-copy self-pause dialog, focus moves; wrong count goes into the list.
3. Set checklist add -> list -> fill decks -> commit and Undo: writes the collection; scroll restore uses estimated tile heights.
4. Price slider inside the phone Filters sheet: drag vs sheet swipe; apply-on-Show; URL and chip.
5. Price sort tiles at 3 across: link chip over the art next to count badge, stand-in chip and select check; mis-taps open TCGplayer.
6. New virtual tile list (`tile-rows`): scroll jumps, lost focus, Back restore with 5,000 cards.
7. Foil/Promo steppers in the card sheet: tile switches in place, typed values, last copy, inside a folder.
8. Endless add lists: reaching the sheet footer and keyboard behaviour with "Show more cards" invisible until focused.

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| Set checklist, Search for a card, Add dialog, scanner · final button pressed twice quickly (with and without a short deck), and X right after Add | 390 and 1440 | sweep 2026-12-26 |
| Search for a card | at 390 a first press on a card only shows "Add 1", the second adds; in Set checklist the first press adds (SEARCH-076 (d)) | sweep 2026-12-26 |
| Card dialog · Delete from collection… | window heights 650 to 768, with and without the Promo row, in a folder | sweep 2026-12-26 |
| Your tags · Delete | 4 or more tags, pressed twice | sweep 2026-12-26 |
| Card dialog | reload while open, then open a card and press Back | sweep 2026-12-26 |
| Folder, In decks, Card Inbox | no match by search text only | sweep 2026-12-26 |
| Long list | turn the phone, change the number of columns | sweep 2026-12-26 |

## Decks
key: decks
status: inventory: built 2026-12-13 @ 97fa560; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Routes: `/decks`, `/decks/:id`, `/decks/:id/history`
Specs: [[Your Decks Ownership View]] (SPEC-005), [[Deck Legality]] (SPEC-002), [[Physical Copies and Folders]] (SPEC-015), [[Deck Import]] (SPEC-006, history)
Briefs: [[Decks]], [[Decks Components]], [[Deck Detail Build H-254]], [[Decks List Build H-463 H-465]], [[Brief H-731 Deck Stats Chart]], [[Critique H-730 Deck Stats]], [[Brief H-733 Motion Fluidity]], [[Scrolling Guidance H-173]]
Files: web/src/app/pages/decks/ (decks-page, deck-filters-dialog, add-deck-sheet), pages/deck-detail/, pages/deck-history/, shared/deck/ (deck-tile, lock-actions, lock-badge, status chips), shared/deck-detail/ (card tile/row/content, deck-missing, deck-dialogs), shared/deck-stats/, shared/deck-history/. Shared: app-page-fab, app-empty-state, app-sign-in-panel, app-guest-banner, app-back-link, app-meta-chip, app-file-drop, DialogShell. Specs: SPEC-005 v0.42 (OWN), SPEC-015 (COPY), SPEC-016 (WISH), SPEC-006 (DECK). Deck editor and Import dialog belong to the "editor" area. "(open)" = not fixed by the spec.

### Signed-out gate (/decks, /decks/:id)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Sign-in panel replaces page content (app-guest-load) | signed out, deep link /decks/:id, phone, desktop, both themes, keyboard, focus after sign-in | OWN-066, SYNC-009 |
| Guest banner (signed-out test data) | guest, phone, desktop; no Import deck for a guest | H-679, OWN-066 |

### /decks list: header and entry points
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| H1 "Decks" and lede "Decks you want to build. Cards you own are shown in full color." | default, phone, long text | OWN-105 (g) |
| Count line (polite status): "<n> decks" / "1 deck"; filtered "Showing <x> of <y> decks" | default, 1 deck, filtered, loading placeholder | OWN-105 (b) |
| Add deck button (filled, menu) above 40rem; items "New deck" (/decks/new), "Import deck" (hidden for guest) | hover, focus, keyboard (Enter, arrows, Escape), signed out, desktop-only | OWN-157, OWN-094, OWN-123 |
| Floating "Add deck" button at 40rem and below, opens Add deck sheet (New deck "Build it card by card", Import deck "Paste or upload a deck list") | phone-only, ready only (none in empty state), close, Escape/Back, bottom sheet | OWN-157, OWN-153, OWN-163; sheet strings brief defaults (open) |
| File drop overlay "Drop to import a deck" | drag file over page, signed in only, not guest | OWN-094 (i) |
| Locked hint "Locked decks are under Locked." + "Show locked decks" | own=Ready to build hides a locked complete deck; click sets lock=locked, clears own | OWN-105 (d) |

### /decks toolbar and filters
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Sticky toolbar | scroll (stuck style), many items, phone, desktop | OWN-105 (a), OWN-084 |
| Search "Search decks" + Clear search | type, accent/case-insensitive, clear, disabled while loading, long text | OWN-006, OWN-105 |
| Ownership radiogroup chips: All, Ready to build, Partly available, None available, with deck counts | desktop-only; one Tab stop, arrows select; bold with no layout shift; counts 0/1/many; disabled + hint "Not available while ownership is unavailable" | OWN-102, OWN-105 (a), (f), H-733 S5 |
| Lock select: All decks / Locked / Not locked | desktop-only, keyboard, disabled while loading/locks unreadable | OWN-105 (a) |
| Filters menu (badge count, "Filters, <n> on"): Legality (Any, legal, not legal, "Not fully checked"), Source (Any, Imported, From Tournaments) | desktop-only, keyboard, select/deselect, badge, Escape | OWN-006, OWN-105, OWN-091; legal/illegal labels per OWN-004 (open) |
| Sort select: Last updated (default), Name A-Z, Date added | keyboard, order, ties | OWN-005, OWN-006 |
| Phone: Filters icon button (tall sheet: Ownership, Lock, Legality, Source, "Clear filters", "Show <n> decks") and Sort icon menu | phone-only, Escape/Back/Close no change, live count, shared sheet height, focus return | OWN-105 (a), OWN-163, OWN-153 |
| Active filter chips ("Remove filter: <label>") + "Clear filters" | add/remove, row grows/shrinks (inert while closed), focus after removal | OWN-105 (c), H-733 S5 |
| Unknown URL value notice "1 filter value not found and was ignored" (dismiss) | deep link /decks?own=zzz | OWN-105 (e) |
| Ban-list notice "The ban list couldn't load, so ban status is unknown." (dismiss) | ban data missing | OWN-015 |

### /decks list states and tiles
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Loading skeleton grid (after 200 ms, "Loading your decks…") | loading, slow, reduced motion, no shimmer | OWN-084, R-06 |
| Empty state "No decks yet" / "Import a deck list to see which of its cards you own." with Import deck and New deck; no Tournaments link | empty, guest (no Import), no FAB | OWN-008 (v0.41.2), OWN-123 |
| No-match state "No decks match these filters" + "Clear filters" (+ "Show locked decks") | filter to zero, hidden locked decks | OWN-008, OWN-105 (d) |
| Banners (role=alert): ownership unavailable, "Card data not loaded" + Try again, locks unreadable | offline, collection unreadable, retry | OWN-062, 063, 065 |
| Deck tile (one link to /decks/:id): Legend art with deck fill, "51%", name, "Read-only" tag, source line (tournament: title + muted dates, no "·"), player, Edited chip, copies line ("34 of 66 copies available" / "54 of 54 copies locked in" / "No cards to count" / "Ownership unavailable"), legality label, ban flag ("1 banned card" / "n banned cards"), "Updated <date>", free-copies hint, Hidden badge | hover/lift, focus, Enter, long names, tournament vs imported vs New deck, no Legend (deck mark), 0/partial/100% fill, ownership unavailable (no fill, no %), reduced motion, forced-colors | OWN-002, 003, 004, 100-104, 124, 145, 170, OWN-091 |
| Ownership chip (Ready to build / Partly available / None available; none for locked deck) and "Locked" badge (no date) | each state, never colour alone | OWN-102 |
| Tile grid (list "Your decks") | 200 decks, smooth scroll, no pagination, lazy images without layout shift, phone vs desktop columns | OWN-084, 081, 080 |

### /decks/:id header and states
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Back link "Decks" | default, focus, deep link, phone | OWN-119 (b), H-467 |
| Loading skeleton (title bar + two sections) | loading, 200 ms delay | OWN-119 (a) |
| Not-found: H1 "This deck isn't in your decks", "It may have been deleted on another device.", link "Back to Decks"; status "This deck is no longer in your decks." | bad id, deleted in other tab, one H1 | OWN-119 (b) |
| Deck name H1 (2-line clamp, expand on tap/Enter) | long/short name, keyboard, blur collapses | OWN-010 (b), OWN-156 (a) |
| Format label; no 2v2 chips or status | Standard, 2v2 deck | OWN-149, OWN-155 |
| Lock toggle (icon, aria-pressed) | locked, unlocked, incomplete ("Can't lock. Missing <x> cards." / "Missing 1 card."), read-only/unreadable/no cards (aria-disabled, notice "Can't lock. This deck is read-only."), press during save ignored | OWN-116, OWN-144, SHARE-096/097 |
| More menu "More actions": Copy deck list, Download .txt, Duplicate, Rename, Hide/Show deck, Version history, Delete | keyboard, read-only (Duplicate/Rename/Delete disabled), locked, focus return | OWN-010 (h), OWN-127, FRND-041 |
| Rename dialog (Name 1-80 required, Description up to 4,000) | validation, Escape, cancel, long text, phone sheet | OWN-118, OWN-153, 154 |
| Delete confirmation (adds "Its <n> copies go back to Card Inbox.") then "Deck deleted." + Undo 10 s | confirm, cancel, undo, locked | OWN-146, DECK-082/083 |
| Snackbars: "Missing list copied", "Deck list copied", "Couldn't copy. Select the list and copy it yourself.", "Deck duplicated." + Open, "Deck renamed.", "Changes saved." | each, offline, undo | OWN-119 (e), OWN-052 |
| Meta line: source, player, "Source" link (new tab), Edited chip, legality label, "Rule check" | tournament, imported, edited, long text, wrap, 2v2 none | OWN-003, 004, 124, 156 (b) |
| Rule check dialog: failed rules, banned/upcoming cards with zone and date, "Not checked" count lines ("Missing champion data for 31 cards") + "Show cards" / "Hide cards" | legal, illegal, incomplete, Escape, Back, phone sheet, many cards | OWN-117, LEGAL-R08/R09, DECK-107 |
| Description + "Show more" / "Show less" | short, long, expanded | OWN-010 (c) |
| Ownership row: meter, copies line with % chip, cards line ("14 of 31 cards fully available"), "1 of 1 copy available" | 0%, partial, 100%, locked, ownership unavailable (no meter), R=0 | OWN-050, 101, 156 (d), 170 |
| Edit cards button (outlined; full width on phone) | unlocked (-> /decks/:id/edit), locked (notice "Can't edit cards. This deck is locked."), read-only (aria-disabled + reason) | OWN-122, DECK-123 |
| Compact Deck stats card + "Expand" (full stats dialog) | desktop (right) vs phone (under info), empty deck, no energy data | OWN-129, OWN-156, H-731 |
| Banners/notices: read-only info "This deck was saved by a newer version of Rift Builder. You can view it, but not change it."; ownership unavailable; "Card data not loaded" + Try again; locks unreadable; ban notice | each, offline, dismiss | OWN-119 (c), (f), OWN-062-065 |

### /decks/:id cards, panel and stats
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Section bar (Legend, Chosen Champion, Main Deck, Battlefields, Runes, Sideboard; empty styled; aria-current) | click jumps (focus heading), scroll spy, sticky, phone scroll, keyboard, #zone-main | OWN-110, OWN-011 |
| Card view / List view toggle (aria-pressed, remembered on device) | switch, reload, switch mid-scroll keeps place, click during fade, reduced motion | OWN-114, 160, 162 |
| Section headings with count chips; "No cards in this zone" | each zone, empty, many items | OWN-011, 040 |
| Card tile (one button): art with fill (full / dark / partial left split), xN badge (2+), name, type, facts, "<allocated> of <qty> available" / "locked in", ban label, Preview label, "AA" ribbon, unknown card ("Card no longer in the card data"), placeholder | hover, focus, selected outline + aria-current (desktop), forced-colors dashed border, contrast 4.5:1, long names, null domain "Domain: Unknown", SAMPLE absent, Runes counted, phone 3-across, arrow-key roving focus | OWN-014-016, 030-038, 040, 061, 115, 120, 158, 164 |
| List row (thumb with fill, "2× Name", count label, ban label; 44 px) | default, selected, "1×", keyboard, phone one column | OWN-114 |
| Desktop panel at 64rem+: tabs "Card" / "Missing" (arrows/Home/End), first card selected, "Showing <name>", "That card is no longer in this deck.", "This deck has no cards." | desktop-only; resize across 64rem keeps selection; sticky + own scroll | OWN-111, 112 |
| Card tab: art, ban label, "In this deck: <held> of <need>" per printing, "You don't own this card", other decks ("No other deck uses this card."), Fill with free copies, Move here, printing links to Collection | owned, partial, none, locked, read-only, folders unreadable, Fill Undo | OWN-041-044, 112, 142, 143, COPY-079 |
| Card dialog below 64rem (title = card name, prev/next, close; focus returns to tile; "This card is no longer in this deck.") | phone, tablet, bottom sheet, Escape/Back | OWN-113, 153, 163 |
| Missing disclosure below 64rem: "Missing" + "<n> copies" chip, Show/Hide ("Show missing cards, <n> copies" / "Hide missing cards", aria-expanded, 44 px) | below 64rem only; collapsed by default; kept across resize; reset on other deck; "All cards available"; ownership unavailable | OWN-161, 050, 051, 111 (c) |
| Missing list by zone; "Copy missing list" split + "Copy as one list"; "Fill with free copies" (+ Undo notice) | both copy modes, clipboard fail, complete/locked (hidden), read-only | OWN-051-053, 143, 116 |
| Add to wishlist (bookmark_add, "Add missing cards to wishlist", 44 px): "Added <n> copies of <m> cards to your wishlist." + Undo / "Your wishlist already has every missing card from <deck name>." | click twice, undo, read-only deck, aria-disabled with notice when unreadable/no card data, hidden when nothing missing/locked/guest, wrap on narrow row | OWN-152, WISH-051/052/054/055 |
| Full Deck stats dialog: Average might, Energy distribution (1-8+), legend, Domain distribution | Expand, Escape, "No Main Deck cards yet.", "Stats need the card data, which isn't loaded.", "<n> cards aren't in the card data and aren't counted.", "<n> cards have no energy value and aren't in the bars.", "Energy isn't in the card data yet.", "Unknown domain" + "Domains aren't in the card data yet." | OWN-129-139, 137 |
| Energy bars (each a control, one tab stop; tooltip "Energy <n>: <t> cards" + ratios) | hover, tap, Left/Right/Home/End, Escape, tap-outside, viewport flip, "Energy 5: 0 cards", forced-colors patterns | OWN-131-133, 136, WCAG 1.4.13 |

### /decks/:id/history
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Back link (deck name), H1 "Version history", lede = deck name | default, deep link, long name | OWN-127, H-788 R-05 |
| Loading skeleton; not-found H1 + "Back to Decks" | loading, bad id | OWN-119 pattern |
| Versions list ("Versions, newest first"): number, "Current" chip, "oldest kept", date, label, change lines + "+n more" / "Show less" | many versions, long labels, expanded | DECK-131, HOME-023, H-786 |
| "View" (aria "View version <N>") and "New deck from this version" (call_split, 44 px) on every version incl. Current, locked, read-only; no confirmation; snack "New deck created from version <N>." + Open | click, busy disabled, offline | OWN-128, DECK-140-144 |
| Desktop side panel: "Version <N>" + Current chip, cards, "Restore this version" (not on Current; disabled + reason on read-only; refused when locked), fork | desktop-only; phone opens a dialog; Escape; restore confirm/undo (open) | OWN-127, DECK-132-135, 139 |
| Guest banner, polite status | guest | H-679 |

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| /decks/:id · lock toggle hidden description (`aria-describedby` "Lock in needs every card available: n cards short") | incomplete deck, screen reader | sweep 2026-12-13 |
| /decks/:id · Card panel / card sheet blocks "This deck" ("In this deck: x of y", "n more are in <deck>"), "Your printings" ("Counts toward this deck", printing links), "<n> owned but not available" (locked-deck links "Holds n"), "Card" (Card Type, Domain) | owned, locked elsewhere | sweep 2026-12-13 |
| /decks/:id · Rename dialog also edits Source (placeholder "Where the list is from") and Source link ("https://") | validation, long text | sweep 2026-12-13 |
| /decks/:id · Deck stats dialog "Show as table" toggle | with and without energy data | sweep 2026-12-13 |
| /decks/:id | More menu item is "Hide from friends" / "Show to friends" (FRND-041), not "Hide/Show deck" | sweep 2026-12-13 |
| /decks/:id/history · version sheet (390) meta row date · label · Current chip | alignment | sweep 2026-12-13 |
| /decks | Delete confirm is `alertdialog` (initial focus Cancel, focus back to More actions) | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: shared/deck (deck-toolbar, deck-filters-dialog, variant-chip), shared/deck-detail/own-deck-dialog + own-deck-view, shared/import/own-deck, shared/test-draw, shared/prices/price-chip, shared/card-text (card-text, keyword-tag)
Specs: OWN SPEC-005 0.55.1; DRAW SPEC-023 0.1.1 (draft); PRICE SPEC-021 0.4.3; COPY SPEC-015 0.15; IMP SPEC-003 0.46 (IMP-085); keywords SPEC-011 0.6.0
| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| Deck detail Missing | **I own this deck** button (filled, check_circle, full width <=40rem); first thing in Missing: under the disclosure below 64rem, Missing tab heading from 64rem | default, hover, focus, keyboard, phone-only; ABSENT (not disabled) for guest, locked, read-only, test deck, nothing to add, collection/folders unreadable | OWN-174 | 0.0.10 |
| I own this deck | Dialog (large; sheet on phones): "These go into your collection and this deck." + "N free copy goes / copies go in too." | default, many items (no "show more"), long names wrap, cancel/escape/Back/backdrop/swipe | OWN-175 | 0.0.10 |
| I own this deck | Left-out lines "Not in the card data, so not added: ..." / "Excluded from decks, so not added: ..." | long text, both at once | OWN-175 (f) | 0.0.10 |
| I own this deck | Card tiles (3 across, 5 from 40rem), count, +/- ("Add 1 <name>", "Remove 1 <name>"), note "N in other decks" / "N excluded from decks" | pressed (card adds back), disabled at 0 and at max, dimmed at 0, keyboard order card, -, next; lazy pictures, status "<name>: N." | OWN-175, OWN-177 | 0.0.10 |
| I own this deck | Cancel; primary "Add n copies" ("Add 1 copy"; "Saving…") | focus starts on primary, disabled at "Add 0 copies", loading; close during a save (save goes on); focus returns to button else Missing heading; notice and Undo | OWN-176, OWN-177, IMP-085 | 0.0.10 |
| I own this deck | Test-data confirm before adding over a test collection; "Couldn't remove test data. Reload the page and try again."; changed-data warning; error (role=alert) | cancel, error, data changed in another tab | own-deck.ts | 0.0.10 |
| Deck detail header | **Test draw** text button on the meta line after Rule check (every format, locked, read-only) | default, focus, keyboard (order Rule check then Test draw), double press opens one, first press loads code, focus returns on close | DRAW-010, DRAW-016 | 0.0.10 |
| Test draw | Dialog "Test draw": 4 cards, 2x2 at <=40rem, "Energy N" / "Energy unknown" under each | phone-only all four energies visible at 390x844; desktop 4 in a row; no catalog = names only; long names; escape/Back/backdrop | DRAW-012, DRAW-015 | 0.0.10 |
| Test draw | Card toggle ("<name>, Energy N"; accent ring + check) | pressed, max 2 (others aria-disabled with hint), 5-card pile allows 1, 4-card pile 0, keyboard | DRAW-006, DRAW-014 | 0.0.10 |
| Test draw | Hint line (Choose up to 2 / Choose 1 / "2 chosen. Unselect one to choose another." / "No cards left in the deck to mulligan." / "Mulligan used. One per hand.") | each state | DRAW-013 | 0.0.10 |
| Test draw | Close, New draw, Mulligan (off until a card is chosen) | disabled, after mulligan, New draw resets; sr "New hand: ..." / "Drew ..."; actions wrap at 320 | DRAW-003, DRAW-004 | 0.0.10 |
| Test draw | Small deck: "Add at least 4 Main Deck cards to test a draw. The Chosen Champion doesn't count." + Close only | empty | DRAW-006 | 0.0.10 |
| Card details, deck tiles | Card text shows keyword tags and cost icons (rules and gear effect text) | long text, light/dark, copy text, screen reader | SPEC-022; card-facts-section | 0.0.10 |
| Deck tiles / card art | Variant chips on art (SGN, T1A, T1S, KDA, PROMO, FOIL); seen on decks only if the shown printing has one (not confirmed on decks) | default, light/dark | shared/deck/variant-chip | 0.0.10 |
| Deck tile | Narrow container (<=13rem, e.g. large text): art stacks above text | 390 with large text | deck-tile.ts @container | 0.0.10 (not confirmed) |
| Deck detail ownership row | Deck price chip cycling "Deck total: $X" -> "Collected total" -> "Missing total" | pressed (announced), tooltip and label say "1 copy with no price info", resets on another deck, width stays, 44px touch, loading skeleton, hidden without prices, plain non-button when ownership unavailable, signed out | PRICE-062, PRICE-063; deck-detail.ts deckChip | 0.0.9 |
| Deck detail foot | Attribution "Prices from TCGplayer, updated <date>" + TCGplayer notice | shown only when prices shown; long text | SPEC-021 | 0.0.9 |
| Card details (panel and dialog) | Price link chip (opens TCGplayer in new tab); muted "No Price Info" | default, focus, offline, prices off | SPEC-021; app-card-price | 0.0.9 |
| Card details | "Keywords" section after Card facts; art always full colour (tile keeps fill) | many keywords, none (no section), lazy load | OWN-112 (h), OWN-171 | 0.0.9 |
| Card details | "Other decks using this card" omitted when none; no "Counts toward this deck" heading | empty | OWN-112 | 0.0.9 |
| Decks page | No lede under h1; no locked hint row; "Show locked decks" only in the no-match card (sets Locked, clears Ownership, focus to search) | empty, keyboard | OWN-105 (d), OWN-105 (g) | 0.0.9 |
| Decks toolbar | Shared toolbar; Filters dialog; no "unavailable while ownership is unavailable" hint | phone-only sheet, disabled chips, chips removal | OWN-105, H-1422 | 0.0.9 |
| Decks empty | Heading "No decks yet", no sentence; Import deck (not guest) and New deck | empty, guest | OWN-008 | 0.0.9 |
| Decks banners/loading | "Collection couldn't be read.", "Card data not loaded" + Try again, "Ban list unavailable.", sr "Loading your decks…" | error, offline, loading | decks-page | 0.0.9 |
| Deck detail / history | Not found: heading "Deck not found" only; back link "Decks" | deep link to a bad id | DETAIL_TEXT | 0.0.9 |
| Deck details dialog | Title "Deck details"; description counter only from 3,600 of 4,000 or on error | long text | deck-dialogs.ts | 0.0.9 |
| History | "Restore", "New deck from this", "Oldest"; confirm "Restore version N?" (no body); notices "Restored." / "Deck created." + Open; locked "Can't restore. This deck is locked." | cancel/escape, locked, read-only, deep link | deck-history | 0.0.9 |
| Deck stats | "Stats need card data that isn't loaded yet.", "Off-domain", "Over 13 cards.", table "By domain"; compact card hidden when nothing to show | empty, error | deck stats | 0.0.9 |
#### No longer true in the old inventory
- H1 lede "Decks you want to build. Cards you own are shown in full color." -> removed.
- Hint row "Locked decks are under Locked." -> gone; Show locked decks only on the no-match card.
- Ownership-unavailable hint text on the toolbar -> gone.
- Add deck sheet hint lines ("Build it card by card", "Paste or upload a deck list") -> removed.
- Empty state with a message -> heading and buttons only.
- Not-found message and "Back to Decks" link -> heading only.
- "Rename deck" dialog title -> "Deck details"; tournament Source read-only has no hint.
- History lede and "Before version history" label -> gone; restore confirm has no body.
- Percentage chip on detail -> none; meta line now ends with Test draw.
- Tile source line "Imported" on editor-built decks -> omitted when there is no source title.
- "No other deck uses this card." -> section omitted.
- Free-copies wording "free copies can fill this" -> "<f> free copies".
- Rule check "Not checked" sub-heading when the verdict is incomplete -> none.
#### How to reach it with test data
- Faked signed-in user and seed: web/e2e/fixtures.ts (buildSeed, seedStorage, blockFirebase; SEEN_RELEASE skips What's new). Its generated set carries the test-data marker.
- Real card data without the marker (energies, keywords, adding allowed): web/e2e/real-cards.ts buildRealSeed; pictures card-pictures.ts standInPictures.
- I own this deck: a deck needing 3 of a card with 1 free and 2 unowned (own-deck-h1104.e2e.ts). Over a generated test collection the test-data confirm appears. Locked and read-only decks for the absent cases.
- Test draw: test-draw-h1800.e2e.ts; decks with 3, 4, 5 and 12 Main Deck copies for the limits.
- Prices: inject localStorage 'riftPrices.tcgplayer' = {readAt: 1 h ago, doc} with an invented doc (prices-h1513.e2e.ts); leave one printing unpriced. Real prices need the prices document.
- Guest: signed-out "Load test data" (guest-test-data.e2e.ts); I own this deck is absent. Test draw as guest not verified.
- No camera or second account needed for this area.
#### Riskiest first (max 8)
- I own this deck at 390: button hidden behind the Missing disclosure; sheet with many tiles, pinned actions, small +/- targets.
- Closing the sheet while saving (swipe, Back), then Undo and focus landing on the Missing heading.
- Test draw at 390x844: all four energies without scrolling; Close/New draw/Mulligan wrapping at 320 and large text.
- Test draw selection limit on 4 and 5 card piles (aria-disabled cards must not toggle).
- Price chip: cycling text width, 44px hit area next to meter and Edit cards; unpriced copies.
- Over test data: confirm, removal of test data, then the add (data-destroying path).
- Back while the own-deck or test draw sheet is open must close only the sheet.
- Card details with long keyword and icon text in the phone sheet, both themes.

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| I own this deck | scrolling past the end, and a swipe on the button bar, with 15 cards or more. | sweep 2026-12-26 |
| I own this deck | wishlist entries that belong to another deck; Undo brings them back. | sweep 2026-12-26 |
| I own this deck and Fill with free copies | where the focus goes after Undo. | sweep 2026-12-26 |
| History | New deck from this pressed twice. | sweep 2026-12-26 |
| Test draw | 390 x 664; 1-card limit text "1 chosen. Unselect it to choose another." | sweep 2026-12-26 |
| Decks | unlocked complete deck beside a locked one under Ready to build. | sweep 2026-12-26 |

## Deck editor and import
key: editor
status: inventory: built 2026-12-13 @ 97fa560; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Routes: `/decks/new`, `/decks/:id/edit`, Import deck (from the Add deck entry)
Briefs: [[Brief H-706 Search and Deck Editor]], [[Direction H-706 Search and Deck Editor]], [[Critique H-341 Deck Import Review]]
Files: `web/src/app/pages/deck-editor/` (deck-editor.html/.ts, page shell), `shared/deck-editor/` (editor-row, editor-result, editor-search, editor-sheets, editor-dialogs, editor-draft EDITOR_TEXT), `shared/search/` (card-search-bar, card-filters-sheet), `shared/import/` (import-dialog, deck-review, deck-import, fill-step), `core/import/deck-import.ts` (DECK_SAVE_TEXT), `pages/decks/add-deck-sheet.ts`; shared: app-back-link, app-empty-state, app-meta-chip, app-deck-stats, app-guest-banner, skeleton.
Specs: SPEC-006 DECK-001..006, 030..038, 050..056, 070..072, 080, 097..107, 110..128, 145..147; SPEC-014 SEARCH-052/060/072; SPEC-002 LEGAL-R04/R09; SPEC-005 OWN-119/123/155. Sizes: desktop 1440 (two columns), tablet 768 (tabs), phone 390 (<= 40rem, deck page + Add cards sheet).

### /decks/new and /decks/:id/edit (page shell)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Loading skeleton (title bar, 8 tiles, 6 rows) | loading (visible after 200 ms), offline, phone | R-06; sr text "Loading the deck editor…"; aria-busy |
| Not-found page (heading, message, "Back to Decks" button) | deep link to bad id, signed out | DECK-110, OWN-119 (b); h1 from DETAIL_TEXT.notFound |
| Gate panel (signed out / first sync) | signed out, deep link `/decks/new`, `/decks/:id/edit` | DECK-110, DECK-097, SYNC-009 |
| Read-only deck `/edit` | deep link (newer-schema deck) -> goes to Deck detail | DECK-110, DECK-091 |
| Locked deck `/edit` | deep link -> Deck detail + notice "Can't edit cards. This deck is locked." | DECK-123 |
| Guest banner (app-guest-banner) | guest test data, phone | H-679 (guest shows New deck only) |
| Back link (destination name) | hover, focus, keyboard, pressed, with and without changes (opens leave dialog), long deck name | H-788 R-05, DECK-120; focus order: back, Discard, Save, name |
| Title h1 (deck name; "New deck" when empty, else follows Legend name) | default, long text (80 chars), many chars, phone ellipsis | DECK-124 (name follows Legend until typed), DECK-070 |
| Rename button (pencil, aria-label "Rename deck"), new decks only | hover, focus, keyboard Enter/Escape in field, blur commits, empty name, 80-char cap, edit of stored deck (no button, open) | DECK-124, DECK-081; input label "Deck name", maxlength 80 |
| "Unsaved changes" muted text ("Unsaved" on phone) | appears after first change, disappears after save/undo to stored, phone | DECK-120, DECK-121 (order alone is not a change) |
| Discard button (outlined; desktop and tablet in header, phone in bottom bar) | default, hover, focus, disabled while saving, with and without changes, cancel/escape in dialog | DECK-120; navigates to back link and passes the guard |
| Save button (aria-disabled when no card or saving) | default, hover, focus, empty draft (disabled, aria-describedby save-help), press while empty (desktop focuses search, tablet switches to Find cards, phone opens Add cards sheet), saving (aria-busy), no changes (leaves, no write, no notice), keyboard, offline, signed out mid-edit | DECK-119, B8; DECK_SAVE_TEXT |
| Save-help text "Add at least one card to save." | new deck empty, after adding first card, after removing last | EDITOR_TEXT.needOneCard |
| Save outcomes: success -> Deck detail with "Deck saved." snackbar; errors as snackbars | success, DECK_LIMIT (200 decks), DECK_TOO_LARGE (150 entries / 300 copies), STORAGE_FULL, failed, "Sign in again to save this deck. Nothing was saved." | DECK-092, DECK-093, DECK-119; strings in core/import/deck-import.ts |
| Conflict dialog "This deck changed in another tab. Overwrite or reload?" (Reload / Overwrite) | two tabs, overwrite, reload (draft discarded), escape | DECK-094, DECK-119 |
| Locked on another device while open: "Can't save card changes. This deck is locked." | save refused, draft stays | DECK-123 |
| Deleted-elsewhere notice on Save | deck deleted in other tab | DETAIL_TEXT.deletedElsewhere (open: no spec wording) |
| Layout switch desktop / tablet / phone | resize while editing (draft and search text survive) | SEARCH-072, Brief H-706 B2 |
| Live region status ("<name> is now the Legend.") | adding a second Legend, screen reader | DECK-113, DECK-115 |
| Browser tab close / reload prompt | with and without changes, after save | DECK-120 (browser's own prompt) |

### Unsaved-changes guard (leave dialog)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Dialog title "Discard your changes to <deck name>?" | long name, new deck ("New deck"), focus lands on Keep editing | DECK-120 |
| "Keep editing" (default focus) / "Discard changes" (danger) | keyboard Tab/Enter, Escape = keep editing, backdrop click, hover, focus trap | DECK-120 |
| Triggers: Back link, Discard, nav tab / app link, browser Back, sign-out | each with changes (asks) and without (no question); after Save no question | DECK-120, DECK-121 |
| Format-only change | counts as a change (asks) but is not a card change | DECK-121 |

### Editor search column / Find cards tab / phone Add cards sheet
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Search input, sort select (Name, Set & number), filter chips/sheet | default, focus, keyboard, typing, clear, long text, filters sheet open/apply/cancel, phone filter sheet | DECK-112, SEARCH-060, EDITOR_SORTS |
| Result count line (`editor-search-count`) | default, filtered, zero | SEARCH-060; countText (open: exact wording is SPEC-014's) |
| "Skip to deck" button (desktop, visible on focus only) | keyboard Tab, Enter moves focus to deck zones | Brief H-706 B11 |
| Result tile (art full colour, name, `x n` copies badge, "In deck" ribbon) | owned / not owned both full colour, n=0 (no badge), in deck (badge + ribbon stacked), image error fallback, hover, focus, phone 3-across | DECK-125, DECK-146, DECK-147 |
| Tile body (opens Card details, aria-haspopup=dialog) | click, keyboard, escape closes, card details sheet "In this deck" +/- per zone, "Not in this deck yet." | DECK-125, editor-sheets |
| Add button (icon + "Add"; >= 44 px on phone, icon only) | click adds 1 to default zone, repeat (qty up, no cap), banned card, Legend replaces Legend, token not listed, keyboard, rapid taps | DECK-112, DECK-113, DECK-147 |
| "Show more cards" button (after 60 results) | many items (about 1,200), click, new query resets to first page | RESULT_PAGE 60 |
| Empty state no filters match + "Clear all" | filters with zero results | SEARCH-052 (c) |
| Empty state `No cards match "<text>".` + "Clear search" | long text, special chars | SEARCH-052 |
| Card data missing banner "Card search needs the card data, which isn't loaded." + "Try again" | offline, catalog error, retry | Brief H-706 B10, EDITOR_TEXT.noCatalog |
| Phone "Add cards" bar button + sheet (title "Add cards", Close, Done) | open, close, Escape, Done, reopen keeps query, scroll lock, sticky search bar | DECK-147, SEARCH-072, Brief H-706 B2 |
| Tablet tabs "Find cards" / "Deck (n)" (role tablist) | click, arrow keys, Home/End, tabindex roving, count updates, Save-while-empty switches to Find | Brief H-706 B2; onTabKey |

### Deck panel (legality, stats, zones)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Format select ("Deck format"; Standard / 2v2) | open, keyboard, switch (marks Unsaved), 2v2 hides verdict, Problems and ban chips | DECK-118, OWN-155 (e) |
| Verdict line (icon + label, polite live region) | legal "Legal in Standard as of <date>", illegal "Not legal in Standard today", incomplete "Not fully checked"; updates within ~150 ms; empty draft | DECK-117, DECK-051, DECK-052, CAT-045 |
| Problem count chip ("n problem(s)", aria-hidden) | 1 vs many, 0 (absent) | DECK-117 v0.36 |
| "Problems" / "What was not checked" toggle (aria-expanded, aria-controls) | collapsed default, open, many problems, long text, keyboard, count reasons ("... n cards") with names behind disclosure | DECK-117, DECK-107, LEGAL-R09 |
| Problem link (button naming a card) | click scrolls/focuses the row (goToProblem), card in another zone | DECK-117 |
| Deck stats disclosure (closed by default) | expand/collapse, live update, empty deck, long names | DECK-145, OWN-129..138 |
| Zone sections (Legend, Chosen Champion, Main Deck, Battlefields, Runes, Sideboard) with heading + chip ("37 / 40", "37" no target) | Riot order, empty zone "No cards yet", many items (150 entries), heading focus target (tabindex -1) | DECK-126, DECK-117 v0.36 |
| Phone empty-deck state "Start with a Legend or any card." | new deck on phone | EDITOR_TEXT.startEmpty |
| Editor row: thumbnail+name button (aria-label "Card details: <name>") | hover, focus, long name (title tooltip, ellipsis), image error (text fallback), just-added highlight (reduced motion off) | DECK-126, DECK-116 |
| Row stepper: minus ("Remove one <name>"; trash "Remove <name>" at 1), qty, plus ("Add one <name>") | qty 1 -> delete, 2, 998 -> 999 (plus disabled), keyboard, held press, no stepper in Legend / Chosen Champion slots | DECK-116, DECK-115 |
| Row menu ("More actions for <name>"): "Move to <zone>", "Move 1 to <zone>" (qty > 1), "Card details", "Remove from deck" (danger) | allowed zones per category (legend only Legend, etc.), Chosen Champion rules, move merges into existing entry, move into slot occupied, keyboard, Escape | DECK-114, DECK-115, DECK-116 |
| Undo after remove | open: no undo specified for editor removals (open) | DECK-116 (open) |

### Import deck dialog (opened from Add deck > Import deck on /decks, or the empty-state Import deck button, or `?import=1`)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Add deck entry (menu: New deck, Import deck; phone: Add deck sheet) | default, focus, keyboard, menu closes, phone sheet, signed out (absent), guest (New deck only) | OWN-123, DECK-097, H-679 |
| Dialog frame (title "Import deck", lede) | desktop floating dialog, phone tall sheet at <= 40rem with Back/Cancel/Save pinned, focus trap, restore focus on close, both themes | DECK-001, DECK-103 |
| "Card list" textarea (12 rows, placeholder, hint) | empty, paste, typing, very long list (hundreds of lines), drop file onto box/page, spellcheck off | DECK-001, DECK-010, IMP-002 |
| Format line "Read as <format>: <reason>." + "Change" menu ("Read the text as") | each format, keyboard, menu escape | IMP-012/013, FORMAT_LINE_TEXT |
| "Upload file" button + hint ("CSV, Excel (.xlsx) or text. Rows use the same rule."; "Loaded <file>") | .txt, .csv, .xlsx, wrong type, empty file, big file, error text | DECK-001, IMP file rules |
| Live summary ("n cards from n lines", "n lines need fixing", section counts, issue list, "+n more", note "Lines with problems are left out of the import.") | empty (hidden), warnings, errors, over 50 issues, polite live region | DECK-099, MAX_ISSUES_SHOWN 50 |
| Continue (primary), Cancel, Escape | stays enabled; empty text shows "Add at least one line with a number and a card name first." (corrected 2026-12-13), enabled, Cancel/Escape close at once with no confirm, backdrop | DECK-102, DECK-003 |
| Review step: heading "Check the deck" (focus target), status "Ready to save." / "n question(s) to answer" / "n cards need attention" | default, focus after Continue, polite status | DECK-038, DECK-050..052, DECK_REVIEW_TEXT |
| Deck name field ("Deck name"; default = Legend canonical name, trimmed 80; fallback "Imported deck <date>") | empty -> "Give the deck a name.", 80 cap, long text | DECK-070, DECK-099 |
| Source (optional) text + Link (optional) with hints | link not http(s) -> kept as text notice, source over 200 chars, link never fetched/previewed | DECK-071, DECK-072 |
| Legality block (verdict, Rule check, Not checked counts, "n unresolved cards not checked") | legal / illegal / incomplete, banned cards with ban wave and since-date, upcoming ban info, never blocks Save | DECK-050..056, DECK-107 |
| Questions: PICK_LEGEND ("This list has no Legend. Pick one, or leave it empty."; Leave empty), many Legends ("Pick the deck's Legend..."), Chosen Champion pick, PICK_ZONE "Section for <name>", "Put all in Main Deck" | each question, answer then Save enabled, quantity > 1 picks keep one copy, line-number labels | DECK-033..038, DECK-104, DECK-105 |
| "Lines to fix" list ("Remove line n") + note | unresolved line, remove, removed notice, Legend line unresolved holds PICK_LEGEND | DECK-041, DECK-104 |
| Zone lists (From this list, Other cards, Lines without a section, "Move to <zone>") | many items, long names, moved-by-you label | DECK-030, DECK-099 |
| Back button | keeps answers for unchanged lines, edited lines reset | DECK-100, DECK-101 |
| Save deck button (disabledInteractive until all answered; "Saving…") | disabled with questions, focusable, hover, saving, double click | DECK-038, DECK-098, aria-describedby status |
| After Save: dialog closes, stays on Decks, snackbar "Deck saved." + "View deck" | success, view action, snackbar clears itself, new deck first in list | DECK-098 |
| Save errors inline (role=alert; dialog stays open) | limit "You already have 200 decks...", too large, storage full, failed, "Card data couldn't load..." | DECK-092, DECK-093, DECK_SAVE_TEXT |
| Fill step "Fill your decks?" (IMP-081) after a save, if shown for decks | open: not clear it applies to deck import (open) | IMP-081 (open) |
| Signed out: `?import=1` | no dialog until gate opens | DECK-097, SYNC-159 |

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Editor · Problems list · also lists "not checked" reasons in muted text after the rules; is a nested scroll box (~192 px) | long list, keyboard scroll, phone. | sweep 2026-12-13 |
| Import dialog · Continue with empty text | stays enabled and shows "Add at least one line with a number and a card name first." (Coverage says "disabled with empty text": correct it). | sweep 2026-12-13 |
| Import review · answering the Legend question can raise a new "Pick the deck's Chosen Champion." question (select with "Leave empty") | status count stays "1 question to answer". | sweep 2026-12-13 |
| Import review | Legend / Chosen Champion select options end with "Leave empty". | sweep 2026-12-13 |
| Save notices · "Deck saved. <n> copies moved in from Card Inbox." with Undo (editor) and with View deck + Undo (import) | COPY-035. | sweep 2026-12-13 |
| Signed-out gate | `/decks/:id/edit` h1 "Edit cards"; not-found page title "Edit cards \| Rift Builder". | sweep 2026-12-13 |
| Phone Add cards sheet | Filters and Sort as icon buttons beside the search. | sweep 2026-12-13 |
| Deck tile | source line "Imported" also on decks built in the editor. | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: shared/deck-editor (guided-deck, guide-view, guide-chain, guide card/panel, app-guide-deck-list, kept-draft), shared/endless-list, shared/page-fab (reused as Next)
Specs: DECK SPEC-006 0.45 (guide DECK-151..173); SEARCH SPEC-014 0.12.0 (SEARCH-074, SEARCH-083); LEGAL SPEC-002 0.8.12
| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| Guide | Floating **Next: <step>** (bottom right, above tab bar, stops above footer) | outlined until step complete then filled; hidden with no Legend, on Review, data not loaded; collapses to icon on scroll down and while search focused (phone-only); long label; reduced motion | DECK-155, DECK-173 | 0.0.10 |
| Guide | Step chain "Steps": Legend, Champion, Main Deck, Battlefields, Sideboard, Review | current, complete, optional, off (aria-disabled "Choose a Legend first."); narrow shows only current name, narrower shows marks only; sticky; keyboard | DECK-154 | 0.0.10 |
| Guide | ?step= address; browser Back/Forward walks steps | deep link, bad value, after Save/leave no return into steps | DECK-153, DECK-165 | 0.0.10 |
| Guide name line | h1 name (Legend name or "New deck"), "Unsaved"; **Deck N** button (below 64rem, from first Legend) | long name ellipsis, phone-only | DECK-171 | 0.0.10 |
| Guide | ⋮ **Deck options**: Rename deck (new only; "Deck name" max 80, Enter/blur commit, Escape cancel), Full editor, Save (not on Review), Start over (new, with Legend), Discard | keyboard, cancel/escape, focus back to ⋮ | DECK-171 | 0.0.10 |
| Guide tools row | Heading, counts "24 of 40" + "Full"/"Optional", search (icon button on phones), Filter and sort | per step filter sets; champion step has no search; active-filter badge; sheet | SEARCH-074 | 0.0.10 |
| Guide tools row | **My cards** switch (default on) | pressed, aria-disabled when nothing owned, choice carries across steps, absent when collection unreadable | DECK-160 | 0.0.10 |
| Guide status line | "Earlier deck kept." + Start over; "You don't own any legends yet. Showing all."; "Runes added: 6 Calm, 6 Mind"; "1 spot is kept for your Chosen Champion." | long text, priority (first applies) | DECK-158, DECK-160 | 0.0.10 |
| Guide grid | Card main press: Legend/champion choose ("Chosen"); battlefield toggle ("In deck"); Main/Sideboard adds 1 | pressed, at Max/Full aria-disabled + notice on press, "Ban soon", two columns, wide battlefields, large text | DECK-158, DECK-159, DECK-170 | 0.0.10 |
| Guide grid | Corner button: (i) "Card details: <name>" or count "×n" (opens panel) | 44px target beside card press, aria-expanded, "Max" | DECK-170 | 0.0.10 |
| Guide panel | Name, "Own 3, 1 free, 1 missing", − n +, Card details | opens by itself on the first add of a visit, Escape, outside press, card leaving the list, Max/Full | DECK-169 | 0.0.10 |
| Guide grid | "Skip to Next", "Show all cards", endless list + "Show more cards" | keyboard focus only, many items, focus to My cards switch | DECK-160, SEARCH-083 | 0.0.10 |
| Guide empty | Filter/text no-match + Clear all / Clear search (+ Show all cards); "No cards for this step." | empty | DECK-167 | 0.0.10 |
| Guide | Change Legend confirm "Change Legend to <name>?" "n cards don't fit and will be removed." / "Change Legend" | cancel/escape; notice "Choose a new Chosen Champion."; runes re-added | guided-deck.ts | 0.0.10 |
| Guide Review | Verdict, problem and missing-copy chips, problem list, Save | loading (aria-busy), error, unfinished deck saves without question | DECK-165, SPEC-002 | 0.0.10 |
| Guide Review | "Deck name" (new), Legend/Champion pictures, Runes "12 of 12" with + (swaps one), zone picture lists, "Optional" | disabled "Full", emptied name falls back, long list | DECK-164 | 0.0.10 |
| Deck list | Desktop column "Deck" from 64rem, else sheet/dialog with Close: six zones with counts, rows, per-row panel (−/+, Card details, ⋮ move/remove), Deck stats closed | many items, Escape closes panel first, focus to zone heading when row goes, long names | DECK-172 | 0.0.10 |
| Guide states | Skeleton (sr "Loading the deck editor…"); "Card data not loaded." + Try again; "Rules couldn't be checked." + Try again + Full editor | loading, error, offline | DECK-167 | 0.0.10 |
| New deck / Edit cards | /decks/new opens the guide; Edit cards opens it only for manual, Standard, unfinished, within limits; else full editor | deep link, 2v2, imported, finished | DECK-152 | 0.0.10 |
| Full editor | **Back to steps** beside name; ?editor=full | only when the guide can take the draft | DECK-153 | 0.0.10 |
| New deck draft | Kept in the tab per user: reload/return restores with "Earlier deck kept. Start over" | cleared by Save, Discard, Start over (asks), sign-out/account switch; not for guest or saved decks | DECK-166 | 0.0.10 |
| Full editor search | 60 at a time, loads by itself near the end; "Show more cards" when keyboard is in the list (focus to first new card); new query back to top | many items, keyboard, offline | SEARCH-083 | 0.0.10 |
| Full editor | "Test draw" under Deck stats, from the unsaved draft (not in the guide) | see Decks area | DRAW-011 | 0.0.10 |
| Leave guard | "Discard changes?" Keep editing / Discard changes (alertdialog); Back after step changes | Keep editing keeps history; Back/Forward after leaving | DECK-120, DECK-165 | 0.0.9 (history handling 0.0.10) |
| Full editor | "Unsaved" at all widths; no verdict for an empty deck; verdict hidden in 2v2; problem-count chip | empty | DECK-120 | 0.0.9 |
| Full editor | Card details price link chip; price attribution at foot | prices on/off | DECK-150, SPEC-021 | 0.0.9 |
| Full editor | Save notice "Deck saved."; locked "Deck is locked." / "Can't save card changes. This deck is locked."; conflict "Deck changed in another tab. Overwrite or reload?" | error, two tabs | DECK-119 | 0.0.9 |
| Import deck | Lede "Paste a deck list or upload a file.", "CSV, .xlsx or text.", placeholder shows the format (no hint under it); "Add a card line first."; ".xls" -> "Use .xlsx or .csv." | empty, error | deck-import-text.ts | 0.0.9 |
| Import deck | Cancel, Escape, Back and backdrop close at once, also with text (RJ's decision; only Collection's Paste dialog asks "Discard your list?") | with text, empty | DECK-102 | 0.0.9 |
| Import deck review | "Problems" / "What was not checked" closed toggle; "No Legend. Pick one.", "Pick the Chosen Champion.", "n lines left out: ..." | expanded, long text | deck-review | 0.0.9 |
| Import deck save | "Deck saved." with no View deck action; "Card data didn't load. Try again.", "200-deck limit reached. Delete one to save.", "Storage full. Nothing saved.", "Sign in again. Nothing saved." | error | DECK-098 | 0.0.9 |
#### No longer true in the old inventory
- New deck opens the full editor -> opens the guided builder.
- "Unsaved changes" -> "Unsaved"; "Discard your changes to <name>?" -> "Discard changes?".
- "Add at least one card to save." header line -> gone.
- Zone "No cards yet" -> heading and "0" only. Phone "Start with a Legend or any card." -> not found in the template.
- "Not in this deck yet." in Card details -> gone.
- Show more cards as button-only -> loads by itself.
- "View deck" on the import save notice -> removed.
- Import Cancel/Escape closes with no confirm -> asks when text is typed.
- Format hint under the deck list and source/link hints in review -> removed.
#### How to reach it with test data
- Guide needs real card data (generated cards have no domain): web/e2e/real-cards.ts buildRealSeed; guided-deck-h1829.e2e.ts uses the 'ninetailed fox' Legend and selectors button[data-step], #guide-heading, button.page-fab, button.mine.
- Next button: guide-next-h2060.e2e.ts. Endless list: endless-lists-h2060.e2e.ts (large generated set from fixtures.ts, full editor).
- Back after Save: guide-back-after-save-h1834.e2e.ts. Kept draft needs a faked signed-in user, not guest; sign-out case new-deck-draft-h1829.emu.ts (emulator).
- Conflict: two tabs. Rules/card-data errors: block the data requests. Prices: injected price cache (see Decks area).
- No camera or real second account needed.
#### Riskiest first (max 8)
- Floating Next over the last card row, the corner buttons and the guide panel; footer docking.
- Corner versus card press on small tiles (accidental add instead of details), also at large text.
- Panel auto-open on first add: rows shift under the thumb; outside press closes it.
- Browser Back through steps, Keep editing, Save, then Back again (history has changed twice: H-1834, H-1970).
- Kept draft: reload mid-build, Start over, account switch; nothing from another user.
- Legend change with cards that no longer fit, then Chosen Champion cleared.
- Deck sheet with 40+ cards: panel, ⋮ move, focus after remove, Card details on top of the sheet.
- Endless list with keyboard and on a new search (scroll jump, focus, Next still reachable).

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| Import deck, review · "Pick the Chosen Champion." | a list with the champion already in the Main Deck; the champion is not in the list; Leave empty. | sweep 2026-12-26 |
| Guide · info notices | after a step change; after the reason is gone; into the full editor. | sweep 2026-12-26 |
| Guide · Deck options, Start over and Discard | where the focus goes after Escape, Keep editing and Back. | sweep 2026-12-26 |
| Guide · card panel | My cards or a filter pressed while it is open. | sweep 2026-12-26 |
| Full editor, phone · Add cards sheet | foot with "Main Deck 39 / 40", "59 cards" and Done. | sweep 2026-12-26 |

## Wishlist
key: wishlist
status: inventory: built 2026-12-09 @ 758debd; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Routes: `/wishlist`, Add to wishlist (from Decks and the card dialog)
Specs: [[Wishlist]] (SPEC-016), [[Card Search and Filters]] (SPEC-014)
Briefs: [[Brief H-708 Wishlist]], [[Direction H-708 Wishlist]], [[Review H-728 Wishlist]]
Files: `web/src/app/pages/wishlist/`, `shared/wishlist/`, `shared/deck-detail/deck-missing.ts`, `pages/deck-detail/`, `shared/search/`, `shared/collection/count-badge`

Inventory files: `web/src/app/pages/wishlist/` (wishlist-gate, wishlist-page), `shared/wishlist/` (wishlist-add-dialog, wishlist-dialog, wishlist-details incl. stepper, wishlist-tile incl. needed-for chip, tap-reveal, wishlist-page-view), `shared/deck-detail/deck-missing.ts` + `pages/deck-detail/deck-detail.ts` (Add to wishlist), `pages/friend/friend-wishlist.ts` (read-only friend view); shared `card-search-bar`, `empty-state`, `card-sheet`, `collection/count-badge`, `core/sync/sign-in-panel`, snackbar notices. Specs: SPEC-016 Wishlist 0.2.4, SPEC-014 (SEARCH-062/065).

Note: the Collection Add menu "Search for a card" (SEARCH-065) is a Collection dialog; the Wishlist Add cards dialog opens only from `/wishlist`.

### How to fill the wishlist (entry points)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Page "Add cards" button, title row (outlined, `add` icon; icon-only on phones, aria-label "Add cards") | default, hover, focus, keyboard, phone icon-only, escape, offline | WISH-004 (a), WISH-021; hidden in empty and loading states |
| Empty-state filled "Add cards" | default, focus, keyboard | WISH-080: "Your wishlist is empty" / "Add cards you're looking for, or add a deck's missing cards from the deck page." |
| Deck detail Missing "Add to wishlist" (`bookmark_add`, aria-label "Add missing cards to wishlist"): one click, adds each card's shortfall; sums across decks, never twice for one deck | default, hover, focus, keyboard, disabled (aria-disabled, focusable, press shows reason), undo, signed out, long text, friend's deck, desktop and phone | OWN-152, WISH-050..056. "Added <n> copies of <m> cards to your wishlist." + Undo 10 s; info notice when nothing to add; blocked: "Your wishlist couldn't be read." / "Card data couldn't load, so cards can't be added right now."; partial Undo "Undid part of it: some cards had changed since." |
| Collection import commit (count-down) | default, undo | WISH-070..076: "3 cards removed from your wishlist: you have them now." (singular "1 card removed from your wishlist: you have it now.") |

### Signed-out gate `/wishlist`
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Heading "Wishlist" + shared sign-in panel (page not created, nothing read) | signed out, deep link `/wishlist?q=…`, phone, desktop, keyboard, focus after sign-in, both themes | WISH-003, SYNC-009 |
| Nav: sidebar "Wishlist" (bookmark, outlined); phone bar tab 3 of 5 (Decks, Collection, Wishlist, Events, Account) | default, selected, rail below 1280 px | WISH-001, WISH-002 |

### `/wishlist` page
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| h1 "Wishlist" (tabindex -1) | default, phone, desktop | WISH-004 (a) |
| Skeleton (after 200 ms; "Loading your wishlist…") | loading, offline | WISH-084 / R-06 |
| Count line "<c> cards · <n> copies wanted" ("1 card · 1 copy wanted", "0 cards · 0 copies wanted"); polite; hidden when empty | default, filtered, no match, thousands separators, undo | WISH-004 (b), SEARCH-051/055 |
| Search bar (Wishlist host): text, filter groups (Domain, Type, Rarity, Cost, Might, Set, Keywords; More: Champion Unit, Signature, Preview, Variant, Artist, Ban status; Owned), chips, phone filter sheet | focus, typing, filters, clear, phone sheet, desktop panel, deep link `?q=` and filter keys | WISH-020, SEARCH-062, SEARCH-070; searches only the user's entries; hidden when empty |
| Sort: "Recently added" (default), "Name", "Set & number", "Deck"; unknown `?sort=` falls back | each option, keyboard, deep link | WISH-006 |
| Grid `ul` "Wishlist cards" | many items (2,000 max), scroll kept on live update, reduced motion | WISH-005, WISH-077 |
| Tile (full-colour art, name, "Want n", "Want 2 · OGN-012a Showcase" for a specific printing; name "<card>, <printing or any printing>, want n, needed for …, banned") | hover, focus ring, Enter/Space, selected (2 px accent ring, aria-current), long name, banned, leave fade (instant under reduced motion) | WISH-005, WISH-032 (c) |
| "Needed for" chip ("Needed for <deck>" / "Needed for 2 decks"; not interactive, tooltip, ellipsis) | long deck name, none, live update | WISH-060..062 |
| Gone-card placeholder "Card no longer in the card data" + key | error | WISH-082 (b) |
| No-match "No wishlist cards match these filters." + "Clear all" (keeps typed text) | text-only search, filters, focus | WISH-081, SEARCH-050 |
| Empty state (no count line, search bar or sidebar) | empty | WISH-080 |
| Unreadable banner "Your wishlist couldn't be read." + "Reload" | error | WISH-083, WISH-055 |
| Card-data banner "Card data couldn't load. Your wishlist is safe. Names and images will show once it loads." + "Try again"; Add cards aria-disabled with "Card data couldn't load, so cards can't be added right now." | error, offline, retry | WISH-082 (a), COLL-090, WISH-022 |
| Desktop sidebar "Card details" (sticky, no trap); first entry selected; h2 name; "Clear selection" ✕; hint "Select a card to see its details." | `[` `]` stepping (not while typing), scroll-to-top on select, selected entry removed or merged, long text, focus after Remove / Undo / Clear | WISH-030, WISH-032 (a)-(g) |
| "Skip to card details" (desktop, while selected) | keyboard | WISH-032 (f) |
| Phone sheet / tablet dialog 40rem: handle, title, Previous card / Next card (phone step bar "Previous" / "Next"; disabled at ends), Close; Esc, backdrop; focus returns to the tile | swipe, Back, focus return, long name | WISH-030, WISH-031, WISH-034, Brief H-698 |
| Details: art + ban label; Want, Printing, Needed for, You own, Card facts, Keywords, "Remove from wishlist" | gone card (Remove only), landscape, banned | WISH-031, WISH-033 |
| Want stepper (− / "Want n" / +, 44 px; at 1 − becomes "Remove <card> from wishlist"; at 99 + aria-disabled "You can want up to 99 copies."; "Want one fewer" / "Want one more") | at 1, at 99, keyboard, offline | WISH-040, WISH-015 |
| Printing select ("Any printing" + printings; "Any printing counts.") | specific, merge notice, long option | WISH-012, WISH-014 |
| Needed for rows ("<deck> · needs n" → `/decks/:id`) or "None of your decks need this card right now." | navigate, many decks, locked deck never listed | WISH-061, WISH-063 |
| You own ("You don't own any yet" or counts, per-place rows) | none, many places | WISH-033, SPEC-015 |
| Remove from wishlist (no confirm): "Removed <card> from your wishlist." + Undo 10 s; partial Undo | undo, focus after | WISH-042 |
| Status "That card left your wishlist." (removed elsewhere) | other tab | WISH-032 (g), WISH-077 |

### Add cards dialog
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Shell (64rem dialog; phone sheet with handle, h2 "Add cards", Close); Esc / backdrop / Close dismiss, no discard prompt; autofocus search (desktop) / dialog (phone); focus returns to the opener | escape, focus return, phone height, no sideways scroll | WISH-021, WISH-028, OWN-163 |
| Search bar (whole catalog incl. tokens, Owned group) + sort ("Name" default, "Set & number") + "Showing x of y cards" | typing, filters, long text, field stays put while results change | WISH-020, SEARCH-062 |
| Result tile (default-printing art, landscape for battlefields, name) | long name, 60 per page, tokens | WISH-021 |
| Overlay "Add 1" (aria-label "Add 1 <name> to wishlist"): saves at once, dialog stays open | desktop hover / focus reveal; touch: first tap reveals, another card moves it, tap outside hides; rapid taps; offline | WISH-023, WISH-025 (a)-(e), WISH-028 |
| Split overlay once on the wishlist: "Add 1" / "Remove 1" (aria-label "Remove 1 <name> from wishlist"); Remove at 1 leaves the card, focus to its Add 1, no Undo | keyboard focus move | WISH-028 |
| ×N count badge, middle right | 1, 99, none | WISH-024 |
| Polite status "<name>: n on your wishlist." / "<name> removed from your wishlist." (300 ms coalesce) | rapid taps | WISH-027 |
| Limits: at 99 Add 1 aria-disabled + "You can want up to 99 copies."; 2,000 entries "Your wishlist is full (2,000 cards)." | disabled looks disabled, reason on press | WISH-015, WISH-026 |
| Unreadable while open: "Your wishlist couldn't be read, so cards can't be added right now." | error | WISH-083 |
| No match: "No cards match “<text>”." + "Clear search"; with filters "No cards match these filters." + "Clear all" | focus after Clear search stays in the dialog | SEARCH-050 |
| "Show more cards" (60 at a time) | keyboard, 44 px on phone | WISH-021 |
| Sheet scroll region (head shadow when scrolled) | scroll, drag to dismiss | Brief H-698 |

### Cross-checks
- Both themes, reduced motion, forced colours, 200 ms skeleton, offline writes, long names, 2,000 cap.
- Open: tablet cutoff for dialog vs sidebar (default, proposed). Phone tab switching should open a page at the top (seen carried over on 2026-12-09, 0a9bd54).
- Friend's wishlist `/friends/:uid/wishlist` is read-only: Friends area.

### Inventory additions (sweep 2026-12-09, 758debd)
- Add cards dialog · count line "1,667 cards" with no search, "Showing 167 of 1,667 cards" while searching · update on type / clear
- Add cards dialog · "Add 1" at the 99 limit: `info` icon in place of `add`, help under the name, status announces the limit · press, keyboard, row height
- Add cards dialog · single "Add 1" target sits in the upper half (same place as the split "Add 1") · n = 0 vs n ≥ 1
- Add cards dialog · split divider line plus white 3 px focus ring on each half · keyboard focus without hover
- Add cards phone sheet · touch reveal: first tap reveals only, second tap adds, tap another card moves it, tap the count line hides it · touch device
- /wishlist More menu · groups Owned, Ban status, Rules text ("Include rules text"), Card type as printed · each option, counts
- Card details · "Card" facts ("Card Type: …", "Domain: …") · long rules text, keywords
- Printing select · options include variant labels such as "GNA-391 Overnumbered" · long labels on phone
- Deck detail (phone) · Missing disclosure "Show" before Add to wishlist; Deck detail Undo of "Added …" · focus after Undo

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| /wishlist tile · "Needed for" chip now shows a deck icon + the deck name (the "Needed for" text is screen-reader only) | long name at 1440, 390 | sweep 2026-12-13 |
| /wishlist · Remove from the phone sheet closes the sheet and focuses the first tile, and the notice sits over the toolbar | notice vs controls | sweep 2026-12-13 |
| Add cards dialog · only `.sheet-body` scrolls at 1440 (the title and Close stay) | scroll, Close reachable | sweep 2026-12-13 |
| Deck detail notice · info notice "Your wishlist already has every missing card from …" no longer survives a tab switch | check against SYNC-087 (stays until OK) | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: `shared/prices/` (price-chip, card-price + attribution), `shared/endless-list/endless-list.ts`, `shared/add-cards/add-cards-body.ts`, `shared/cards/stand-in-chip.ts` + `stand-in-text.ts`, `core/cards/catalog-stand-ins.ts`; changed: `shared/wishlist/` (tile, details, page-view, add dialog), `pages/wishlist/`, `core/wishlist/wishlist.ts`
Specs: SPEC-016 Wishlist 0.3.7, SPEC-014 0.12.0 (SEARCH-083), SPEC-021 TCGplayer Prices 0.4.3 (PRICE-060, 066, 071, 090)
| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| Add cards dialog | Endless list: 60 results, 60 more before the end; no button or spinner for pointer or touch | 390 sheet and 1440 dialog scroll inside; fast throw to the end; new text/filter/sort goes back to 60 at the top; Add 1 keeps count and scroll position | SEARCH-083 | 0.0.10 |
| Add cards dialog | "Show more cards" (quiet until focus lands in the list; keyboard / screen reader) | Tab onto a card pauses auto loading and shows the button; Enter adds 60 and focuses card 61; mouse press keeps focus and resumes; 44 px; gone on the last batch | SEARCH-083 (e), (f) | 0.0.10 |
| Tile | Wanted count as the `×N` tag on the art (from 2 copies); the "Want n" line is gone | want 1 (no tag), 2, 99; with variant ribbon and stand-in chip; accessible name still ", want n" | WISH-005 (H-1843) | 0.0.10 |
| Tile | Second line only for a specific printing ("OGN-012a Showcase"; "Alt art"/"Overnumbered" words dropped when a ribbon shows) | any vs specific, long label at 390 | WISH-005 | 0.0.10 |
| Tile | "Stand-in" chip inside the art (top right); name has ", stand-in picture" | hover lift, both themes, 390; follows the Printing select; not on Add cards results | WISH-086 | 0.0.10 |
| Tile | "Needed for" chip: deck name wraps to 2 lines; very narrow (large text) drops the icon | long name at 390/1440, 200% text | WISH-060 (H-1842) | 0.0.10 |
| Card details | Stand-in sentence under the art: "Stand-in picture. This printing may look different." | sidebar, phone sheet, tablet dialog; change printing; Previous / Next | WISH-086 | 0.0.10 |
| Card details | Printing select keeps an entry's own printing that is no longer offered (listed last, never reads "Any printing") | gone stand-in, renamed id, stand-in list off | WISH-012 (H-1774) | 0.0.10 |
| Card details | Keyword tags and card symbols in rules text, reminders and the Keywords section; symbols in Domain / Type filter options and chips | long text at 390, both themes, screen-reader text | Card Symbols and Keyword Tags spec (not read; open) | 0.0.10 |
| Filters sheet (page and dialog, phone) | Back closes the sheet; sheet buttons wrap at large text | system Back with the sheet open over Add cards | H-1825, H-1842 | 0.0.10 |
| Title row | Price chip "Wishlist total: $23.08" (plain, not a link); 390: own line under the title, 1440: beside it | every entry regardless of filters; live on step/remove/Undo; some copies with no price (tooltip "n copies with no price info"); skeleton while first read; prices switched off / no document = nothing; large total | PRICE-066, WISH-004 (a) | 0.0.9 |
| Page foot | "Prices from TCGplayer, updated <date>" + not-endorsed notice | only with prices shown; not on empty state; 390 above tab bar | PRICE-090 | 0.0.9 |
| Card details | Price link chip under the printing label (new tab) or muted "No Price Info" | follows Printing select and Previous / Next; 44 px touch; offline | PRICE-060, WISH-033 (i) | 0.0.9 |
| Add cards results | "Add 1", split into "Add 1" / "Remove 1" from 1 on | re-test with endless list: touch first tap reveals, second adds; Remove at 1 moves focus to Add 1; rapid taps | WISH-023, 025, 028 (unchanged rows) | 0.0.9 |
| Add cards status | Spoken "<name>: n." / "<name> removed from your wishlist." / "No matches." | (code: "<name>: n." / spec WISH-027: "<name>: n on your wishlist.") | WISH-027 | 0.0.9 |
| Add cards no match | Count line hidden at 0; "No cards match “x”." + Clear search, or filters message + Clear all | text only, filters, focus after Clear search goes to the box | SEARCH-052, WISH-C2 | 0.0.9 |
| Count line (page) | Hidden at 0 results, "No matches." spoken only | filtered to nothing | WISH-C1 | 0.0.9 |
| Page no match | Heading "No matches." with "Clear search" (text only) or "Clear all" (filters) | 390, focus | WISH-081 | 0.0.9 |
| Sidebar, nothing selected | Blank panel, hidden from screen readers (no hint text) | after ✕; no layout jump | W2 | 0.0.9 |
| Card details | "Needed for" section absent when no deck needs the card; no "Any printing counts." hint; stepper shows the number only (spoken "Want n") | 1 and 99; merge | WISH-033, WISH-040 | 0.0.9 |
| Card details | Ban label "Banned" / "Banned from <month day>" | (code: no date on banned, no year on upcoming / spec WISH-033 (a): "Banned since <date>", "Banned from <date>") | C33 | 0.0.9 |
| Phone sheet Remove | Focus goes to the next tile in shown order (not the first), page does not jump | remove middle and last entry | H-1050 (a), H-1423 | 0.0.9 |
| Card-data banner | "Card data couldn't load. Your wishlist is safe."; Add cards reason "Card data didn't load." | offline, Try again | WISH-022, 082 | 0.0.9 |
| Names | Legends show "<champion>, <title>"; Name sort and Add results follow it | long names at 390 | H-1412 | 0.0.9 |
#### No longer true in the old inventory
- "Show more cards (60 at a time)" -> loads by itself; the button is the keyboard path.
- Tile "Want n" / "Want 2 · OGN-012a Showcase" line -> `×N` tag on the art; printing alone on its line.
- "Removed <card> from your wishlist." -> "Removed <card>."
- "Added <n> copies of <m> cards to your wishlist." (deck page) -> "Added <m> cards."; nothing to add -> "Already on your wishlist."
- Blocked reasons "Your wishlist couldn't be read, so cards can't be added right now." -> "Wishlist unreadable."; "Card data couldn't load, so cards can't be added right now." -> "Card data didn't load."
- "Undid part of it: some cards had changed since." -> "Partly undone."
- "You can want up to 99 copies." -> "Max 99."; "Your wishlist is full (2,000 cards)." -> "Wishlist full (2,000)."
- Empty text "Add cards you're looking for, ..." -> "Add cards or a deck's missing cards."
- "No wishlist cards match these filters." / "No wishlist cards match “x”." -> "No matches."
- "Select a card to see its details." hint -> blank panel. "Any printing counts." and "None of your decks need this card right now." -> gone.
- Card-data banner's "Names and images will show once it loads." -> gone.
- Count-down notice on import: unchanged.
#### How to reach it with test data
- `/wishlist` needs a signed-in state. e2e fakes it with `seedStorage` of a sync log plus `blockFirebase` (`web/e2e/fixtures.ts`; `buildSeed({ wishlist: n })` adds entries). No second account needed.
- Endless list: load the Large test set (about 1,700 cards), Add cards: `web/e2e/endless-lists-h2060.e2e.ts`.
- Prices: need a `prices/tcgplayer` document. e2e injects invented data as the browser's cached read (`localStorage` key `riftPrices.tcgplayer`) in `web/e2e/prices-h1513.e2e.ts`. On emulators, write the document as admin.
- Stand-ins: invented list held as the cached read, real card snapshot: `web/e2e/stand-in-label-h1810.e2e.ts` (helpers `stand-in-label.ts`), `stand-ins-h1764.e2e.ts`. The generated test cards have no stand-ins.
- Overlay, no match, gap: `wishlist-overlay.e2e.ts`, `wishlist-add-dialog-h1049.e2e.ts`, `wishlist-no-match-h1080.e2e.ts`, `wishlist.e2e.ts`.
- Card pictures are remote; `web/e2e/card-pictures.ts` answers them with stand-in art. No camera needed.
#### Riskiest first (max 8)
1. Add cards sheet at 390: endless loading inside the scrolling sheet while tapping Add 1 (scroll position kept, no runaway loading to all 1,700).
2. Same sheet with keyboard or screen reader: pause, "Show more cards", focus on card 61, new query back to top.
3. Title row at 390 with the total chip on its own line, the Add cards icon button, long totals and large text.
4. Tile art stacking at 390 (3 columns, about 112 px): `×N` tag, ribbon, stand-in chip and ban state on one picture.
5. Phone sheet: price chip and stand-in sentence with Previous / Next and Printing changes.
6. Remove from the sheet: focus and scroll, notice with Undo over the toolbar.
7. Gone or renamed printing in the Printing select (code path new, needs a crafted entry).
8. Filters sheet Back behaviour on top of the Add cards sheet.

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| Card details · all printings of a card with stand-ins, one after another | price, picture, sentence, total | sweep 2026-12-26 |
| Card details | Printing changed to one the list already has: entries are combined, "Combined with your other OGN-007b/298 Promo entry." with OK | sweep 2026-12-26 |
| Add cards · at 99 | overlay shown and hidden, "Max 99." visible or not | sweep 2026-12-26 |
| Add cards | names at 150 % and 200 % text | sweep 2026-12-26 |
| Page and Add cards | Sort menu open, phone Back | sweep 2026-12-26 |
| Tile | "PROMO" and "SGN" ribbons with "Stand-in" and `×N` | sweep 2026-12-26 |

## Friends and trades
key: friends
status: inventory: built 2026-12-13 @ 97fa560; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Routes: `/friends`, `/friends/trades`, `/friends/trades/new`, `/friends/trades/:tradeId`, `/friends/trades/:tradeId/counter`, `/friends/:uid/collection`, `/friends/:uid/decks`, `/friends/:uid/decks/:deckId`, `/friends/:uid/wishlist`
Specs: [[Friends and Visibility]] (SPEC-018), [[Trades]] (SPEC-019), [[Accounts and Sync]] (unique usernames, trade notices)
Briefs: [[Brief H-830 Friends and Trades]], [[Critique Friends and Trades 2026-12-06]], [[Friends Page Build H-832]], [[Friend Pages Build H-860]], [[Trade Screens Build H-834]]
Files: `pages/friends/` (friends-page, add-friend-dialog, friends-gate), `pages/friend/` (friend-space shell + friend-collection / -decks / -deck / -wishlist), `pages/trades/` (trades-list, trade-detail, trade-editor, trade-picker, trade-review), `shared/friends/` (FRIENDS_TEXT, FRIEND_TEXT), `shared/trades/` (TRADE_TEXT); shared: empty-state, back-link, meta-chip, sign-in-panel, place-rail, collection-tile, deck-tile, wishlist-tile, dialog-shell, confirm-dialog, card-art.
Strings live in `FRIENDS_TEXT`, `FRIEND_TEXT`, `TRADE_TEXT` (quoted below). Account-wide: every route needs a signed-in account and a username (gate), emulators + two throwaway accounts that are friends; hidden cards/decks need `state/sharing` set on the friend.
### /friends (Friends tab)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Page title "Friends" | default, phone-only, deep link, signed out | FRND-001, FRND-005; sign-in panel when signed out (gate) |
| No-username block: "Choose a username so friends can find you." + Add username | default, keyboard, focus return after dialog, cancel/escape | FRND-004; only this line and the button, no tabs, no badge |
| Add friend button (filled, person_add; icon-only on phones, label is the name) | default, hover, focus, keyboard, phone-only, offline | FRND-005 (a), `aria-haspopup=dialog` |
| "Your username: <name>" + Copy button (aria "Copy your username") | default, long text, keyboard, pressed, error | FRND-005 (b); "Username copied." / "Couldn't copy your username." |
| Tabs nav "Friends sections": Friends / Trades links with count badge (sr text ", n waiting") | default, selected (aria-current), keyboard, many items (99+?) (open), deep link, phone-only | FRND-005 (c) route links, not a tablist; FRND-005 (f) |
| Offline notice (role=status) | offline, online again | FRND-005; Accept/Decline/Cancel/Remove disable while offline |
| Load-failed alert + Try again | error, keyboard, cancel | "Couldn't load your friends. Check your connection and try again." |
| Requests section: incoming row (avatar, name, "wants to be friends") | default, long text, many items | FRND-012, FRND-014 |
| Accept button (aria "Accept <name>'s request") | default, hover, focus, keyboard, disabled (busy/offline), error, loading, phone-only | FRND-013; notice "You're now friends with <name>."; failure "Couldn't accept the request. Check your connection and try again."; gone: "This request is no longer there." |
| Decline button | same as Accept, undo (open) | FRND-013; "Couldn't decline the request. Check your connection and try again." |
| Outgoing row "Waiting for <name>" + Cancel request | default, disabled, error, long text | FRND-012; "Couldn't cancel the request. Check your connection and try again." |
| Row error line (role=alert) | error, per-row only | brief §4.2 (spec gives no text) |
| Friends list: skeleton rows (delayed) | loading, slow network | FRND-005 |
| Empty line "No friends yet. Send a request with their exact username." | empty | FRND-005 (d) |
| Friend row (avatar initial, username) | default, many items, long text, keyboard order | FRND-005 |
| Trade-waiting chip "Trade waiting for you" / "<n> trades waiting for you" (link) | default, n=1, n>1, hover, focus, keyboard, phone-only | FRND-005 (f) (H-1125); links to the trade, or to /friends/trades?with=<uid> |
| View link | default, hover, focus, keyboard, phone-only | FRND-005; goes to /friends/<uid>/collection |
| Trade link (aria "Trade with <name>") | default, hover, focus, keyboard, phone-only | to /friends/trades/new?with=<uid> |
| More menu (aria "More for <name>") -> Remove friend | default, keyboard (arrows, Escape), disabled while busy, offline (item disabled), focus return | FRND-022 |
| Remove friend confirm dialog | default, cancel/escape, error, undo (open), long text | FRND-022: "Remove <name>?", "You won't see each other's collections, decks or wishlists any more.", "Your open trades with <name> will be cancelled.", Remove / Cancel; "<name> was removed from your friends."; "Couldn't remove your friend. Check your connection and try again." |
### Add friend dialog
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Username field + Send request + Cancel | default, focus on open, keyboard (Enter submits), cancel/escape, disabled while sending, long text, offline | FRND-005 (a), FRND-010 |
| Field errors | empty, too-long, not-allowed, error each | FRND-011: "No one has that username. Check the spelling." / "That's your username." / "You're already friends with <name>." / "You already sent <name> a request." / "You can have up to <n> friends." / "<name> can't add more friends." / "You have <n> requests waiting. Cancel one to send another." / "Too many requests. Try again later." / "Couldn't send the request. Check your connection and try again." |
| Success notices | default, crossed request | "Request sent to <name>."; "<name> had already sent you a request. You're now friends." (FRND-011) |
### /friends/trades (Trades tab, list)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Load-failed alert + Try again (trades and history variants) | error, keyboard | "Couldn't load your trades. Check your connection and try again." / "Couldn't load your trade history. ..." (TRADE-111) |
| Filter line "Showing trades with <name>" + Show all trades (`?with=<uid>`) | default, deep link, keyboard, unknown uid (open) | TRADE-111 v0.1.13 |
| Skeleton rows | loading | TRADE-111 |
| Empty: "No trades yet" / "Start one from a friend in your list, or from a card on their wishlist." | empty | TRADE-111; filtered: "No trades with <name>." |
| Group "Waiting for you": row + Review button (aria "Review <name>'s trade") | default, hover, focus, keyboard, many items, long text, phone-only | TRADE-111; bold name, status chip, right-aligned time (v0.1.19) |
| Group "Waiting for friends": View link + Cancel trade button | default, disabled (busy/offline), error row, undo (open), many items | TRADE-111; Cancel confirm "Cancel this trade?" / "<name> won't be able to accept it." / Keep trade; notice "Trade cancelled." |
| Row content: name, status chip, time (title = full date), item summary + "Gift"/"One-sided" chip, One-sided tag | long text, many items, gift trade, deleted account ("Deleted account") | TRADE-014a, TRADE-111, TRADE-114 |
| Group "History": whole-row link, closed status chip | default, many items, keyboard | TRADE-111 |
| Show older trades button | default, loading (aria-busy), disabled at end, error | TRADE-111 (paging) |
| Sign-in notice for finished trades: View trades / Dismiss | default, dismiss, keyboard, many | TRADE-110a, TRADE-113; text per spec |
### /friends/trades/new?with=<uid> and /counter (editor)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Back link "Trades", title "Trade with <f>" / "Counter <f>'s trade", lede | default, deep link, long text | TRADE-010, 018; lede "You hand the cards over in person. Nothing changes until <f> accepts." / "Change what you send or what you get, then send it back to <f>." |
| Guard blocks: no friend ("Pick a friend to trade with"), not friends ("You're no longer friends with <name>."), counter not found / "This trade can't be countered", signed out, no username, loading | each state, deep link, signed out | TRADE-001..005, TRADE-017 |
| Sending / Receiving column headings with count chip ("3 cards") | default, empty, many items | TRADE-010, TRADE-016 (H-1212) |
| "I send nothing" / "<f> sends nothing (a gift)" checkboxes | default, ticked, disabled (other ticked, help "A trade needs cards on at least one side."), keyboard (Space), phone-only | TRADE-014; only one box at a time |
| "You send nothing." / "<f> sends nothing. This is a gift." lines | ticked, un-tick keeps lines | TRADE-014 |
| Add your cards / Add <f>'s cards buttons (dialog) | default, disabled (offline, cards not loaded), focus return, keyboard | TRADE-011, TRADE-012; `aria-haspopup=dialog` |
| Refresh friend's cards icon button | default, loading (aria-busy), offline | TRADE-012 |
| Empty column text "No cards yet. Add the cards you send." / "...<f> sends you." | empty | TRADE-010 |
| Line row: art, name, printing (muted line), count text + chip, note/warning, tag "changed"/"new" | long text, short copies (warning), counter pre-fill, many items (cap) | TRADE-011, TRADE-013, TRADE-016; cap "A trade can have up to <n> different cards on each side." |
| Stepper: Fewer / output / More; max help "That's all you can send." / "That's all <f> can send." | default, disabled at 1 and at max, keyboard, pressed, phone-only | TRADE-013 |
| Remove line (aria "Remove <card>") | default, undo (open), keyboard | TRADE-013 |
| Live alert + Show it | friend's data changed while editing | (open: spec id not found; TRADE-114 notices) |
| Offline line "You're offline." | offline | TRADE-112 |
| Bottom bar: totals, Cancel, Review trade | default, disabled (blocked), error message (role=alert) for empty column, sticky on phone | TRADE-015 |
| Leave warning "Discard this trade?" Discard / Keep editing | cancel, browser Back, escape, nothing to discard (no prompt) | TRADE-017 |
| Card picker (sheet/dialog): search, rows with Add, "On trade: n", "You have n available", locked-deck chip, Close; "<whose> no cards to trade." | default, search no match, empty, many items, keyboard, escape, phone sheet, "Added <card>." / "Removed one <card>." | TRADE-011, TRADE-012, TRADE-080; foil/promo marks TRADE-091 |
| Review dialog: "Send this trade to <f>?" / "Send this counter-offer to <f>?"; You give (n) / You get (n); "You give nothing." / "You get nothing. This is a gift."; deck note; footer; Back / Send trade (Send counter-offer, "Sending...") | default, loading, error ("Couldn't send the trade. Check your connection and try again." + TRADE-150 reasons), cancel/escape, long text, gift | TRADE-015, TRADE-150; notice "Trade sent to <f>." / "Counter-offer sent to <f>." |
### /friends/trades/:tradeId (detail)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Back link, title ("Trade from <f>" / "Trade with <f>" / "Counter-offer" + Round chip), time, status chip, One-sided line | each status (pending, accepted, declined, cancelled), deep link, long text | TRADE-018; tab title "Counter-offer, round 2" |
| Not found: "Trade not found" / "It may have been cancelled." + Back to Trades | deep link bad id, empty | TRADE-018 |
| Loading "Loading the trade..." | loading | TRADE-018 |
| Live alert + Show it; alert (role=alert) with Counter / Decline | counterparty acted mid-view, "<f> cancelled this trade before you accepted." | TRADE-114 (open: exact live-change id) |
| Offline line | offline with pending trade | TRADE-112 |
| Sending / Receiving read-only columns, "Nothing", short-copy warning, "Taken from: <list>", "Added to Card Inbox" link | default, many items, gift, accepted receipt | TRADE-018, TRADE-092, TRADE-103 |
| Bar for awaiting side: Decline, Counter, Accept trade ("Accepting...") | default, hover, focus, keyboard, disabled (blocked/offline), loading, error, phone-only | TRADE-018, TRADE-060..068 |
| Bar for proposer: Cancel trade | default, disabled, keyboard | TRADE-031 |
| Accept / Decline / Cancel confirm dialogs | cancel/escape, loading, error, long text, focus return | "Accept <f>'s trade?", "Decline <f>'s trade?" ("The trade ends. <f> can send a new one, or you can counter instead."), Decline trade, Keep trade; notices "Trade declined." / "Trade cancelled." |
| History section: rounds list, expandable details, "Offer details not kept" | many rounds, expand/collapse (keyboard), one-sided, long text | TRADE-018, TRADE-055 |
### /friends/:uid/* (friend space shell)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Back link "Friends", title (avatar + name), Trade with <name> button (icon-only on phone), More menu: Refresh, Remove friend | default, hover, focus, keyboard, offline (Trade disabled, title "You're offline."), long name, phone-only | FRND-050, FRND-070; `FRIEND_TEXT` |
| Lede: "Friend" + "Read-only" chip, "As of <time>" (+ "You're offline" chip), Refresh icon button (aria-busy) | default, loading, offline, error | FRND-025 v0.2.6, FRND-060..064 |
| Sign-in panel, no-username empty state | signed out, no username, deep link | gate |
| "You're no longer friends with <name>." + Back to Friends | not-friends, deep link to stranger | FRND-060 |
| "<name>'s collection can't be shown right now." + Try again | sharing-unreadable | FRND-064 |
| Offline-nothing "You're offline. <name>'s cards will load when you're back online." | offline first load | FRND-062 |
| Load-failed alert + Try again; partial notice "Some of <name>'s data couldn't be shown." | error, partial | FRND-061 |
| Skeleton tiles + "Loading <name>'s cards..." | loading | FRND-060 |
| Section tabs nav (Collection / Decks / Wishlist; hidden on deck detail) | default, selected, keyboard, deep link, phone-only | FRND-050 |
| "Card data not loaded. Check your connection and reload the page." | error, offline | shared catalog |
### /friends/:uid/collection, /decks, /decks/:deckId, /wishlist
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Collection: place rail (wide) or Place select (phone), search, heading, count line "<name> has N copies of N cards", tile grid | default, empty ("<name> hasn't shared any cards yet."), no match ("No cards match your search."), many items, long text, hidden cards absent, desktop-only rail, phone-only select | FRND-050..052, brief §5.2 |
| Collection tile and card dialog (friend mode): "Where <name>'s copies are", "<name> owns n across all printings", "You own n of this card" / "You don't own this card", locked decks, **Ask <name> for this card** button, "<name>'s copies are all in locked decks." | default, keyboard, escape, disabled/hidden when all locked, focus return, no Move/Remove/Hide | FRND-051, TRADE-004 (Ask for this card) |
| Decks: search "Search decks", count line, deck tiles with "n card(s) hidden", "Legality not shown: n cards hidden" | default, empty ("<name> hasn't shared any decks yet."), no match, many items, hidden cards, long text | FRND-053, FRND-054 |
| Deck detail: back link "<name>'s decks", name, copies line + percent chip, hidden line, zones, More actions menu: Copy deck list, Add to my decks (offline note "You're offline.") | default, deleted/hidden deck ("This deck isn't shared any more" / "<name> may have deleted or hidden it."), keyboard, offline, error | FRND-055, FRND-059, FRND-070; "Deck list copied." (+ hidden-card variants), Add to my decks notice per FRND-070 (e) |
| Wishlist: rows with "<name> wants n", "n Owned by you", Trade link (offer), "All in locked decks", details dialog (read-only; Close, Trade) | default, empty ("<name>'s wishlist is empty."), nothing owned (no Trade), all locked, keyboard, escape, many items, phone-only | FRND-056, FRND-057; Trade link "Trade: offer <card> to <name>" |

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Add friend dialog · client errors "Enter a username." and "Use letters, numbers, spaces and . _ - ' only. No emoji."; counter turns red past 20 (26 / 20) | error, long text | sweep 2026-12-13 |

### Added by sweep 2026-12-25
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Friend row and name (not a button) | tap, click: opens the friend | Brief H-830 §4.1 |
| `/friends` and `/friends/trades` with the server unreachable while online | must not say "No friends yet." / "No trades yet" | Brief H-830 §9 |
| Card pictures in the trade editor and trade page | tap, keyboard (nothing opens today) | (open) |
| Trade cancelled by the friend while open | banner, status chip, disabled buttons | TRADE-115 |
| Card details from a friend's Collection, deck and Wishlist | next, previous, Ask for this card, focus return | FRND-071 |
| Global trade banner "<f> sent you a trade." + View trades + dismiss (all routes) | default, dismiss, phone target, shown on the trade itself | sweep 2026-12-13 |
| Signed-out panel on `/friends/*` ("Sign in or create an account to start keeping track of your collections and decks") | signed out, deep link | sweep 2026-12-13 |
| Trade editor bar · Cancel hidden at 390 by design (back link only) | phone-only | sweep 2026-12-13 |
| Picker · "No cards match “x”." + Clear search; "Showing n of N cards"; hover "Add 1" overlay; "On trade: n" | search no match, add, keyboard | sweep 2026-12-13 |
| Trade detail (accepted) · "Taken from: <place> n" line and "Added to Card Inbox" link | accepted receipt | sweep 2026-12-13 |
| Friend deck detail · Add to my decks notice with Open / Undo; Copy deck list notice "Deck list copied." | undo, keyboard | sweep 2026-12-13 |
| Friend wishlist · rows for cards not in the viewer's card data ("Card no longer in the card data") | unresolved | sweep 2026-12-13 |
| Friend space for a stranger uid · placeholder "this player" in header and breadcrumb | deep link, signed out | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: `pages/friends/displayed-cards-picker.*`, `shared/friends/` (friend-tile, friend-tile-face, friend-tile-view, friend-queries, displayed-cards, friend-wish-details, friend-wish-dialog), `pages/friend/` (friend-header, friend-skeleton), `pages/trades/trade-line-details.ts`, `core/friends/` (friend-tile-loads, listener-state, profile-cards.service)
Specs: SPEC-018 Friends and Visibility 0.6.0, SPEC-019 Trades 0.1.31, SPEC-015 Physical Copies and Folders 0.15, SPEC-014 0.12.0 (SEARCH-083)
| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| /friends | Friend tiles (3 across at 1440, 1 at 390): up to 3 card pictures or initial, name, counts "3 decks / 306 copies / 7 wanted" or "Nothing shared yet." | 20-char name (2 lines), 0 / 1 / 3 pictures, Battlefield turned, loading (height fixed, fade), failed load (initial, no counts), 50+ friends (only near tiles load, 3 at a time), skeleton | FRND-075 to 077 | 0.0.10 |
| /friends tile | Name link stretched over the whole tile ("View <name>"); Trade and ⋮ above it; no View button | tap picture/blank area, keyboard order, focus ring on the tile, hover lift | FRND-075 | 0.0.10 |
| /friends tile | "Trade waiting for you" / "<n> trades waiting for you" chip inside the tile (muted text on phones) | press does not open the friend; 1 vs 2+ targets; long name | FRND-005 (f) | 0.0.10 |
| /friends header | ⋮ "More actions" > "Your Displayed Cards" (both tabs; gone without username or if the server refuses) | 44 px, keyboard, offline still present, focus returns to ⋮ | FRND-078 | 0.0.10 |
| Displayed Cards picker | Dialog / tall sheet: title, Close, three numbered places, hint line, search, filters, sort (default Set & number, Collection sorts), count line, Collection tiles in Select look, Cancel, Save | autofocus (desktop search, phone dialog), Escape / backdrop / Back / swipe discard without asking; arrow keys (one Tab stop); endless list past 60 | FRND-079, 083, SEARCH-083 | 0.0.10 |
| Picker places | Filled place button > Move left / Move right / Remove (off reason shown, `visibility_off` mark) | first/last disabled, focus after move and remove, remove then pick fills the gap, hidden or no longer owned card | FRND-080 | 0.0.10 |
| Picker tiles and hint | pick / unpick; 3 picked disables the rest ("Remove one to add another."); "Hidden from friends"; "No cards picked: friends see your decks." / "...your initial." | two printings of one card, spoken "Added/Removed <card>." | FRND-079, 080 | 0.0.10 |
| Picker states | Save "Saving…" (nothing closes it), "Cards saved." notice, "Couldn't save. Try again.", "Couldn't load your cards." + Try again, "You're offline.", "Your collection is empty" (Close only), "No cards with a printing", "Your collection couldn't be read. Nothing was changed.", card-data banner, skeletons | each; offline with vs without saved cards | FRND-081, 082 | 0.0.10 |
| Friend header | One row: back, name, Refresh (hidden on phones), Trade (icon-only on phones), ⋮ (Refresh, Remove friend); then count line + "Read-only" chip, spinner, section links. No "As of" time | 20-char name at 390, offline (all three disabled, title "You're offline."), loading count placeholder, not-friends | FRND-025, 069 | 0.0.10 |
| Friend Collection | Shared search bar: text, filters, sort (price sorts when prices on), price range, chips, sticky; no tags group | phone filter sheet and Back, address keeps q/filters/sort (reload, Back), own saved search untouched | FRND-058 | 0.0.10 |
| Friend Collection | Place rail (from 64rem) / heading button "Location: <place>" opening the places sheet | `?in=` deep link, unknown folder, focus return, no folder actions | FRND-058 (c) | 0.0.10 |
| Friend Collection | Large collection draws only rows near the view | 1,700 cards: scroll, jump to end, no blank rows, keyboard arrows, Back restores position, per friend | FRND-093 | 0.0.10 |
| Friend Collection | No match block: "No cards match “x”." / filters text + Clear search / Clear all + "Search Master collection"; empty place "No copies here." / "Nothing in <folder> yet"; price chip on tiles under a price sort (your switch) | each | FRND-074, PRICE-131 | 0.0.10 |
| Friend Decks | Your Decks toolbar (search, availability chips, Lock, Filters, Sort without "Date added", no Source); "No decks match these filters" + Clear filters / Show locked decks | decks with hidden cards match no legality filter; skeleton | FRND-058 (d), (f) | 0.0.10 |
| Friend Wishlist | Search bar, filters, sorts (no Deck), no-match "No matches."; tile with `×N` tag, stand-in chip, "n Owned by you", Trade, "All in locked decks" | Owned filter uses the viewer's collection | FRND-055, 058 (e) | 0.0.10 |
| Friend Wishlist | From 64rem side panel (first entry selected, ✕ "Clear selection", `[` `]`, skip link); below: dialog / sheet with Previous / Next | read-only: price chip, owned line, Trade, card facts, keywords; focus return; row gone after Refresh | FRND-071 | 0.0.10 |
| Friend deck | Own Deck detail layout, read-only: deck name h1, "Read-only", lock/legality, meter, copies lines, "n cards hidden", full-width Trade on phones, compact stats, section bar, Card / List, panel Card + Missing (≥64rem), Missing "Show" row below | ⋮: Copy deck list, Add to my decks, Refresh (offline note); gone deck "No longer shared."; card press opens details | FRND-073 | 0.0.10 |
| Friend pages states | Banners "You're offline.", "Couldn't load <name>." + Try again, "Some of <name>'s data couldn't be shown."; framed "Offline.", not-friends, sharing-unreadable; section-shaped skeleton | focus after Try again goes to h1; back online reloads | FRND-067, 074 | 0.0.10 |
| Trades tab | Trade tiles: name, time, round / closed status chip, Gift / One-sided chip, two sides with up to 3 pictures + "+n" or "Nothing"; Review / View + Cancel trade; whole tile opens | long name, 390, keyboard, skeleton, "Show older trades" under grid | TRADE-111, 111a | 0.0.10 |
| Trades tab, /friends | No "none yet" before the server answers; load-failed banner after 10 s; framed "Offline."; "No friends yet." with Add friend button | server unreachable while online | TRADE-111, FRND-021 | 0.0.10 |
| Trade editor and page | Line picture + name is a button opening read-only details (amount "× n", printing, price chip, stand-in sentence); Previous / Next over Sending then Receiving | draft unchanged, focus back to the line (else h1), stepper/Remove stay separate | TRADE-021 | 0.0.10 |
| Trade lines, pickers | "Stand-in picture" after the printing label | both people | TRADE-020 | 0.0.10 |
| Trade pickers | Endless list (60 + auto, "Show more cards" for keyboard) | large collection both sides, Add 1 keeps position | SEARCH-083 | 0.0.10 |
| Trade pickers | "n available" / "Can send n", "n in locked decks" chip, "Locked", ×N badge, Add 1 / Remove 1, Name / Set & number sort, footer Close; empty "You don't have any cards to trade yet." / "<f> has no cards to trade right now." | no "On trade: n" line; no match may also show "Showing 0 of N cards" (code; not run) | TRADE-011, 012 | 0.0.9 |
| Trade detail | Closed by friend while open: banner "... cancelled this trade." + Back to Trades, status chip updates, buttons gone; counter keeps Show it | live, both accounts | TRADE-115 | 0.0.10 |
| Friends and trade screens | Buttons and links at least 44 px on touch (picker, review and confirm too); focus to h1 after Send / Accept, to neighbor after removing a line | touch 390, keyboard | FRND-006, TRADE-013 | 0.0.10 |
| Trade copies | Foil / promo marks travel with traded copies; no trade screen or picker shows or picks them | after accept, check receiver's Collection mark tiles and that nothing is shown in trades | TRADE-091, 092; SPEC-015 COPY-108 | 0.0.9 |
| Card details (friend) | Price link chip and page-foot attribution | prices off / no document | PRICE-060, 090 | 0.0.9 |
#### Recheck from the sweep of 2026-12-25
1. Friend Collection / Decks / Wishlist have your own search, filters, sort.
2. Friend Decks search "zzz": framed no-match with Clear filters.
3. Friend Collection search "zzz": framed block with a button.
4. Friend Collection scrolled 1,400 px: search bar stays at the top.
5. 20-char name at 390: actions on the title row, right.
6. First tile starts about level with your own pages (390 and 1440).
7. Friend deck: deck name is title, section bar, Card / List, panel, one menu.
8. Failed load and failed Refresh: warning banner, not loose grey text.
9. Trade button in friend header 44 px tall on touch.
10. Empty wording kept on purpose ("Nothing shared yet.", "Empty.", "hasn't shared any decks yet."); now in framed blocks.
11. Offline wording: banner "You're offline.", blocks "Offline." (both still exist; judge).
12. Offline: Refresh and Remove friend disabled in header and menus.
13. "n cards hidden" may still be said twice (deck tile, deck header, plus legality line): look.
14. Count line in the header with "Read-only"; Wishlist says "copies wanted".
15. Loading: tabs, search and rail frame there at once; nothing jumps down.
16. Friend Wishlist 1440: side panel like your own.
17. Server unreachable: never "No friends yet." / "No trades yet".
18. Friends and trades are tiles with card pictures.
19. Whole friend tile opens the friend at 390 and 1440.
20. 44 px touch: Add friend, Copy, Accept, Decline, Cancel request, More, Review, Cancel trade, Add cards, Refresh, stepper, Remove, Review trade, bar buttons.
21. Focus not lost to body after Send, Counter-offer, Accept, remove line.
22. No friends / no trades with <name>: framed block (friends has Add friend; filtered trades has no button).
23. Trade not found, pick a friend, not friends, can't be countered: back link + framed block, one h1.
24. Review dialog offline: same warning banner as page, but text "Offline." vs page "You're offline.".
25. Trade card pictures open details.
26. Tile link and tile buttons name the friend.
27. Friend cancels while you look: chip updates, no dead buttons.
#### No longer true in the old inventory
- Friend row (avatar, name), View link, More "beside View/Trade" -> tile; no View button.
- "No friends yet. Send a request with their exact username." -> "No friends yet." + Add friend.
- Add friend errors -> "No one has that username.", "<n> requests waiting. Cancel one first.", "Couldn't send the request. Try again."; crossed -> "<name> already asked: you're friends."; row failures end "Try again."; remove body "You'll stop seeing each other's collections, decks and wishlists."
- "No trades yet" second line -> heading only. Trade rows -> tiles; "Loading the trade..." -> "Loading…"; "It may have been cancelled." not passed by the template (heading only).
- Editor lede, the "A trade needs cards on at least one side." help, the max help line, "On trade: n" -> gone; empty column "No cards yet."
- "Taken from: <list>" -> "From <list>"; review lines "You give nothing." / "You get nothing. This is a gift." -> "Sending nothing back." / "A gift: nothing back."; a one-sided review shows only its non-empty side; decline body "The trade ends."; history "Declined" / "Cancelled".
- Friend lede "As of <time>" and "You're offline" chip -> removed.
- Friend Collection "No cards match your search.", "<name> hasn't shared any cards yet." -> see above / "Nothing shared yet."; wishlist empty -> "Empty."; "This deck isn't shared any more" + line -> "No longer shared."
- "You're no longer friends with <name>." (friend page, editor) -> "You're not friends with <name>."
- Friend Decks "search only" and Wishlist without search -> full bars. Friend Wishlist "<name> wants n" rows -> wishlist tiles; "Wants n" is in the details.
- Trade link name on wishlist -> "Trade: offer <card>".
#### How to reach it with test data
- Emulators (auth, Firestore, functions), two fresh `@example.test` accounts with usernames, Small test set each, then friends: `web/e2e/friends-two-user.emu.ts`, `trades-two-user.emu.ts` (run `npm run e2e:emulators` in web/).
- Displayed cards: `displayed-cards-h1892.emu.ts` (Battlefield, hide, move, keyboard past 60).
- Large friend Collection: `friend-collection-h2060.emu.ts` (B's 1,667-card collection written as admin with B's browser closed).
- Stand-ins: invented list written as admin, `stand-in-label-h1810.emu.ts`. Prices: a `prices/tcgplayer` document or the cached read as in `prices-h1513.e2e.ts`.
- Foil / promo in a trade: mark copies on Collection first, accept, read the receiver's Collection. No camera or real cards needed.
- Server unreachable while online: stop or block the Firestore emulator after sign-in.
#### Riskiest first (max 8)
1. Displayed Cards picker at 390: places + sticky search + tiles + footer in one sheet, then save and check the friend's tile.
2. Friend tiles at 390: stretched link under chip, Trade and ⋮ (wrong target taps), lazy loading with many friends.
3. Friend Collection large at 390: virtual rows under a sticky bar, place sheet, filters sheet then Back, scroll restore.
4. Trade editor at 390: line button beside stepper and Remove, details sheet, focus return, sticky bar.
5. Trade pickers with a large set: endless list with Add 1 / Remove 1.
6. Friend header at 390 with a 20-char name, offline and loading.
7. Friend deck page: new layout, Add to my decks and Copy from the ⋮.
8. Unreachable server and cancel-while-open: states that depend on live listeners.

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| `/friends/trades` | Show older trades, last page: where focus goes; open a trade and Back. | sweep 2026-12-26 |
| Trade banner | after the trade was answered without visiting the Trades list. | sweep 2026-12-26 |
| Remove friend, Cancel trade | double press on a tile in the second column. | sweep 2026-12-26 |
| Your Displayed Cards | opened again while the notice of the last save shows. | sweep 2026-12-26 |
| Trade notice "<name> sent a counter-offer." with View, pressed on another trade's page. |  | sweep 2026-12-26 |
| Counter-offer | nothing changed: "Same as the trade. Accept or change a card." | sweep 2026-12-26 |
| A friend's Wishlist at 1440 | side panel: next with `[` and `]`, Clear selection, a filter that hides the selected card, no match. | sweep 2026-12-26 |
| A friend's locked deck | words in the side panel against the tile. | sweep 2026-12-26 |
| Card details | where focus goes after Hide from friends. | sweep 2026-12-26 |
| ⋮ menu items | double press. | sweep 2026-12-26 |

## App shell and account
key: shell
status: inventory: built 2026-12-13 @ 97fa560; changes added 2026-12-26 @ 6c0b7461 (last block of this section, which wins over older rows)
last swept: 2026-12-26 @ a2915d2c, quick ([[Sweep 2026-12-26]])
Surfaces: sidebar, breadcrumbs, phone bottom tab bar, account menu (Change username, Theme, Sign out, Delete account and data), sign-in dialog and sign-in trades banner, notices (snack bars) over dialogs, footer (Legal Jibber Jabber)
Specs: [[Accounts and Sync]] (SPEC-010), [[Wishlist]] (nav icons), [[ADR-0011 Workspace Redesign]]
Briefs: [[Design Direction]], [[Redesign Option B 2026-12-04]], [[Dialog Conventions]], [[Brief H-733 Motion Fluidity]]
Files: `web/src/app/app.*`, `core/sync/`, `shared/account/`, `shared/notice/`, `shared/dialog/`, `shared/theme/`, `shared/sync/`, `shared/fab-dock.ts`, `shared/page-fab.ts`
Inventory built 2026-12-13 @ 97fa560. Widths: phone <= 40rem (tab bar, header wordmark + theme toggle); 40rem to 64rem sidebar is the icon rail unless the user stored a choice; 64rem+ expanded, collapsible (`localStorage` choice). There is no password, set-password or Google flow: sign-in is email link only (SYNC-006). "Change username" and "Delete account and data" live in the Account Information dialog, not the menu; "Theme" is the toggle button, not a menu group. (open) = not fixed by the spec.
### Sidebar (40rem and wider)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Skip link "Skip to content" | focus (first Tab stop, appears), keyboard Enter moves focus to `#main`, every route, both widths | app.html; a11y briefs |
| Brand link (mark + "Rift Builder") | default, hover, focus, click goes Home, rail tooltip "Rift Builder" (300 ms, rail only), long text n/a | SYNC-164 |
| "Workspace" eyebrow | default; hidden in rail; not announced | SYNC-164 |
| Nav items Decks, Collection, Wishlist, Friends (icons playing_cards, stacks, bookmark, group; order fixed; no Tournaments) | default, hover, focus, keyboard Tab/Enter, active pill (aria-current=page) slides to the new item on route change, active on deep link and on child routes, signed out (all shown), rail tooltip + caption on touch, reduced motion (no slide) | SYNC-164, SYNC-150 (h, i), WISH nav icons, Brief H-733 S10 |
| Friends badge (attention count) | count 0 (none), 1, 9+, many; name reads "Friends, N waiting for you"; badge on icon in rail, after label expanded; signed out (none) | FRND-002 (a), FRND-003, SYNC-164 |
| Collapse / Expand icon button | click toggles rail/expanded, tooltip "Collapse sidebar"/"Expand sidebar", `aria-expanded`/`aria-controls`, keyboard, choice survives reload, 40-64rem default rail, resize across 40rem and 64rem, 44 px target | SYNC-164, SYNC-165 |
| Sidebar foot: account control, then icon row (theme toggle left, Collapse right) | row order, hairline above, rail stacking, both themes, long username truncates, keyboard order | SYNC-165 |
| Sign in button (signed out) | default (outlined, full width, 40 px mouse / 44 px touch), hover, focus, click opens sign-in dialog, offline (still opens; dialog disables sending), rail = person icon named "Sign in" + tooltip, focus returns here on dialog close | SYNC-003, SYNC-150, SYNC-165, H-125 |
| Account trigger (signed in) | avatar initial (first grapheme; emoji legacy stays whole), username, chevron, "Account" + person icon with no username, name "Account: {username}", long name, open state, rail avatar + tooltip, menu opens upward/after, Escape closes, focus returns | SYNC-150 (a-f), SYNC-151, H-189 N3 |
| Theme toggle | click flips light/dark, icon = current theme, name "Dark theme" + `aria-pressed`, tooltip "Switch to light theme"/"Switch to dark theme" (above expanded, right in rail), keyboard Space/Enter, no stored value follows OS, survives sign-out and reload, 44 px, no request | SYNC-157, SYNC-158 |
### Header, breadcrumbs, skeleton (all widths)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Breadcrumbs (`nav` "Breadcrumb": Home > section > page) | each top-level page, deck detail (deck name), friend pages (Home > Friends > {name} > Collection / deck), trades (Home > Friends > Trades > page), long deck name (truncation), crumb links hover/focus/keyboard, current crumb `aria-current=page`, deep link, hidden on phone | SYNC-166, FRND-001 (H-860) |
| Header bar | hairline always, soft shadow after scrolling > 4 px, opaque from 40rem, blur on phone, sticky, nothing else in it above 40rem | SYNC-166 |
| Phone wordmark "Rift Builder" | phone only, link Home, focus, hidden above 40rem | SYNC-150 g, SYNC-166 |
| Phone header theme toggle | phone only, alone top-right on the content gutter, same behaviour as sidebar toggle, no layout shift when account loads | SYNC-158 (a) |
| Main region `#main` | cold-load entry animation once, focus target of skip link, route change scroll/focus, reduced motion | app.html, Brief H-733 |
### Phone bottom tab bar (40rem and below)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Tabs Decks, Collection, Wishlist (+ Friends via account menu; fourth tab is the account) | default, pressed, focus, keyboard, active indicator moves, `aria-current`, label wrap at 320 px, safe-area inset, hidden above 40rem (one "Main" nav exposed), not hidden by keyboard open (open) | SYNC-150 (g, h), WISH-001 |
| Account tab, signed out ("Sign in", person icon) | click opens sign-in dialog, `aria-haspopup=dialog`, open look while dialog open, focus returns on close, empty reserved column until account code loads (not focusable) | SYNC-150 g, H-246 |
| Account tab, signed in (28 px avatar, username label) | no username shows "Account", long name ellipsis, menu opens upward, active look + `aria-current=page` on `/friends/**`, Friends badge on avatar, name "Account: {username}, N waiting" | SYNC-150 v0.25 (R-32), FRND-002 (b), FRND-003 |
### Account menu (signed in)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Menu text block: username, "Signed in as {email}", sync status | no username (line omitted), long name/email wrap, status Synced / Syncing… / Offline / Paused / Error (icon + error colour) with second line and pending chip, polite live region, `aria-describedby` | SYNC-151 (1-3), SYNC-084 (v0.36), H-1212 |
| "You're offline." line | offline only | SYNC-081, SYNC-151 |
| Friends item (+ badge) | phone only, own group (4 dividers), needs gate open, stays enabled offline, name carries count | SYNC-151 v0.27, FRND-002 (b) |
| Sync now | click, offline disabled, hidden during unfinished deletion | SYNC-151 (4), SYNC-081 |
| Try deleting again / Cancel deletion | only after an unfinished deletion, disabled while busy or offline, Cancel only when `canCancel` | SYNC-096 (H-142), SYNC-151 |
| Account Information, Privacy notice (`/privacy`), What's new (`/changelog`) | click, keyboard, offline still enabled, same-tab links, `aria-haspopup=dialog` on Account Information | SYNC-151 (5-7), SYNC-104 d, LOG-011 |
| Sign out | click opens Sign out dialog, offline disabled | SYNC-090, SYNC-081 |
| Menu structure | exactly 3 dividers (4 phone), never first/last, arrow keys/Home/End, Escape returns focus to trigger, edge aligned to trigger (scrollbar gutter), both themes | H-110, H-189 N3 |
### Dialogs (all via DialogShell: title h2, content scrolls, actions at end; phone = full-width bottom sheet)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Sign in dialog "Sign in": intro text | exact text "Sign in to import your cards and decks. They're saved to your account, so you'll see them on any device you sign in on. New here? Signing in with your email creates your account." | SYNC-003, SIGN_IN_INTRO |
| Provider buttons ("Sign in with an email link", "Continue with Google") | only if 2+ providers in `authProviders`; launch config shows none, form straight away; disabled offline; (open) test with a two-provider build | SYNC-006 (a, b) |
| Email address field + Send link (filled) | field focused on open, empty, invalid email (disabledInteractive, no browser bubble), valid enables, Enter submits, sending ("Sending…", width stable), send failure text "Couldn't send the link. Check the address and your connection, then try again." under field (red field, `aria-describedby`), offline note "You're offline.", long email | SYNC-006, SYNC-081, H-105, H-106 |
| Sent state | "We sent a sign-in link to {email}. Open it on this device to finish signing in." takes focus, "Didn't get it? Check your spam folder.", Send again ("Sending…", then "We sent a new sign-in link"), Use a different email returns to the form, Send again failure announced politely, long email wraps | SYNC-006 (H-140) |
| Fine print: "For ages 16 and over." + Privacy notice link | in form and sent states, opens new tab, "Opens in a new tab." for screen readers | SYNC-104 (c, f), H-180 |
| Close button / Escape / backdrop | closes with no message (cancelled sign-in, no notice), focus returns to opener, phone sheet drag/close | SYNC-005, H-125 |
| Email-link return: "Finish signing in" dialog (Email address, Cancel, Finish sign-in) | opened on another device, Finish disabled until valid, Enter, Cancel/Escape = cancelled sign-in no message, wrong email | SYNC-006, H-108 |
| Sign-in result notices | "You're signed in." (success, 6 s), "Sign-in didn't complete. Your data on this device is unchanged." (error), spent/expired link, session lost "You've been signed out. Sign in again to sync." | SYNC-005, SYNC-086, SYNC-087 |
| Sign out dialog "Sign out?" | text "Your collection and decks stay in your account and are removed from this device. Sign in again to get them back.", Cancel + Sign out (filled), unsynced warning variant (Cancel, Sign out anyway, Sync now stacked on phone, "Syncing…"), offline disables all but Cancel, drop/return of connection while open, focus on Cancel | SYNC-090, SYNC-081, H-122 |
| Account Information dialog | title; Username row (name wraps / "No username yet." + Add username; button "Change", name "Change username"); hint "Your friends see this name."; rule; Delete account and data (danger) + "Deletes your account and everything saved in it, on every device. This can't be undone."; Close; offline = aria-disabled + "You're offline."; deletion error line; focus returns to opener | SYNC-152, SYNC-169 (b) |
| Username dialog (Choose a username / Choose a new username / Change username / Add username) | autofocus, Change fills and selects, counter "n / 20" (red + icon over 20), errors "Enter a username." / "Use 20 characters or fewer." / "Use letters, numbers, spaces and . _ - ' only. No emoji." / "That username is taken. Try another." / "Couldn't save your username. Check your connection and try again.", Save stays pressable with invalid value, unchanged value just closes, case-only change saves, offline and "Getting your account ready…" blockers, Not now (prompt) vs Cancel, backdrop does nothing for prompt, "Username saved." (success), emoji/IME/paste, long name | SYNC-153 to 155, SYNC-168, SYNC-170 (g), H-189 N1 |
| Delete account dialog "Delete your Rift Builder account?" | body text, type `delete` (case, spaces) enables Delete account (danger), Cancel, sign-in-first variant (reauth text, Cancel + Sign out closes both dialogs and opens Sign out), offline, failure notices "Some data couldn't be deleted. Try again." + Try again, "Your account and its data were deleted." | SYNC-095, SYNC-096, MESSAGES |
| Dialog shell conventions (all dialogs above) | widths small/medium (28/32rem), way-out text button first, main action last, no stray X, focus trap, Escape, focus return, phone sheet, both themes, notice shows above dialog | Dialog Conventions, dialog-sizes.ts, SYNC-161 (c) |
### Sign-in panel and trades banner
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Gated-page sign-in panel (no heading) | signed out text "Sign in or create an account to start keeping track of your collections and decks" + Sign in button; session lost "You've been signed out. Sign in again to continue."; first sync "Getting your collection and decks from your account…" + bar (static in reduced motion); failed "Couldn't get your collection and decks. Check your connection and try again." + Try again (focus follows); 44 px buttons on phone; deep link signed out | SYNC-009, SYNC-086, H-114, H-115, H-1054 |
| Trade banner (above page, `role=status`) | shown after sign-in when trades wait, text, View trades (opens trades), Dismiss (aria-label) X, wraps on phone, long text, focus-in behaviour, signed out (none), both themes | TRADE-110a (H-932) |
### Notices (snack bars)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Notice position and look | top centre under header at every width, centred on content column beside sidebar, above an open dialog (incl. full-screen card dialog on phone) and readable, does not shift dialog layout, one at a time | SYNC-161 (a, c), H-935, H-971 |
| OK button / action button | no action shows OK; with action only the action (Undo, View deck, Try again); with two actions both; 44 x 44 px; keyboard Tab reach; focus returns to prior element, dialog keeps focus | SYNC-162 (a, b), H-680, H-722 |
| Kinds and lifetimes | success closes after 6 s (polite); info and error stay until OK; error assertive; long message scrolls (max 50vh) | SYNC-087, H-116 |
| Swipe to dismiss | phone only, touch/pen, past 30 % or flick closes (not the action), snap-back below, mouse and above 40rem none, vertical scroll untouched, reduced motion | SYNC-162 (c), Brief H-972 |
| Page-bound info notices | closes on route path change (not query/fragment), no focus move | SYNC-087, AC 114, H-1081 |
### Footer (all pages)
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Legal block | Home: two full Riot paragraphs ("Legal Jibber Jabber" policy text); other routes: one short link "Not endorsed by Riot Games." to `/privacy#who-we-are`; query/fragment ignored for Home; long text wrap | SYNC-104 (e), AC 116/118, H-1187 |
| Footer links Privacy notice, What's new, Assets | order, hover, focus, active + `aria-current`, 40rem and below: links above notice centred (visual order only), footer clear of tab bar on phone | SYNC-104 (e), LOG-010, H-247 F1 |

### Added by sweep 2026-12-13
| Element | Scenarios to test | Requirements / source |
|---|---|---|
| Delete dialog · "Type delete to confirm" field | case (`Delete` rejected, spaces accepted), phone autocapitalize, no hint while disabled | sweep 2026-12-13 |
| Delete dialog · sign-in-first state | reached on A whenever the sign-in is older than 5 minutes (Cancel + Sign out) | sweep 2026-12-13 |
| Sign-in dialog · Send again | polite live region carries "We sent a new sign-in link to {email}…"; "Use a different email" keeps the typed address | sweep 2026-12-13 |
| Deck detail signed out · "← Decks" back link under the breadcrumb | desktop duplicate | sweep 2026-12-13 |
| Account menu offline · status line next to "You're offline." | the two must agree | sweep 2026-12-13 |
| Sign out (plain) · after confirming, no notice; focus lands on `main` | check against SYNC-090 | sweep 2026-12-13 |

### New or changed since 2026-12-13 (inventoried 2026-12-26 @ 6c0b7461)
Files: new `core/changelog/whats-new-dialog.ts`, `core/prices/price-notice.ts`, `shared/banner.ts` (friend/trade pages), `shared/changelog/whats-new.ts`; changed `app.*`, `core/sync/` (account-menu, account-dialogs, sync-dialogs, sync.service), `shared/notice/`, `shared/page-fab.ts`
Specs: SPEC-010 0.50.1, SPEC-012 0.4.0, SPEC-021 0.4.3, SPEC-018 0.6.0

| Surface | Element | Scenarios to test | Requirements / source | Since |
|---|---|---|---|---|
| Phone tab bar | Friends tab: Decks, Collection, Wishlist, Friends, then account in its own part (divider line) | 390: five equal tabs; active/`aria-current` on `/friends/**` sits on Friends, not the account; pill slides; signed out; keyboard | SYNC-191, FRND-002 | 0.0.10 |
| Phone tab bar | Friends badge on the tab icon, name "Friends, N waiting for you" | 0 (none), 1, 9+; second account needed; not clipped by the scrolling list | FRND-003 | 0.0.10 |
| Phone tab bar | Sideways scroll of the four tabs with soft edge fades | 320 and large text: only tabs scroll, account never moves; open page's tab scrolled into view after navigation and resize; keyboard focus scrolls it in; no label cut or wrapped; 44x44; pill slide off while scrolled | SYNC-191 (b)-(f) | 0.0.10 |
| Phone account tab | Long username ellipsized; account part widens only for large text | 20-character name, no username ("Account"), descenders (g) not clipped; open look only while its menu is open | SYNC-191 (d) | 0.0.10 |
| Account menu | No Friends item; 3 dividers at every width | 390 and 1440 | SYNC-151, H-1893 | 0.0.10 |
| Friends page (entry only; picker is Friends area) | ⋮ "More actions" > "Your Displayed Cards" | after Add friend, both tabs, 44 px; no ⋮ without username; focus returns to ⋮ | FRND-078 | 0.0.10 |
| Notices | Swipe follows the finger | phone touch: drags from first pixel, also during entrance; past 30 % or flick slides out once (no second fade from centre); short drag snaps back fully opaque; swipe starting or ending on OK / action presses nothing; vertical scroll; reduced motion (gone at once) | SYNC-162 (c), H-1901 | 0.0.10 |
| Notices over dialogs | Dialog scroll position kept when a notice appears | scrolled dialog with focus on last control: no jump | H-1493, H-1509 | 0.0.10 |
| Page FAB | Label with large text | 390/320 at 200 %: label wraps, button grows upward, collapsed is 56x56 with same name, never covers last row or footer; Add menu x stays 56x56 | COLL-094 (l), H-1943 | 0.0.10 |
| What's new dialog | Lead line "So much has changed." | with one entry: its title is quiet grey subtext; several entries: normal h3 titles; aria-describedby = lead (+ lone title) | LOG-086 (a), 092, 095 | 0.0.10 |
| What's new dialog | Feature rows + "Other small things" | only with a dated feature entry (see below); open rows make content scroll with "Oh, cool!" pinned; scroll region becomes a tab stop ("What's new entries") only when overflowing | LOG-027, 028, 091, 092 (d) | 0.0.10 |
| What's new dialog on load | Title "What's new", one button "Oh, cool!" (focused) | 390 bottom sheet, full-width button; desktop medium; close by button, Escape, backdrop, Back, swipe down, each records seen (no reopen on reload); offline; several missed releases; new account and signed out see none; never stacked with Set a password or another dialog | LOG-080 to 092, SYNC-188 | 0.0.9 |
| Sign-in dialog | "Sign in": Email address, Password with "Show password" toggle, "Sign in" | intro "Sign in to import your cards and decks. They're saved..."; disabled until @ and password; "Signing in…"; hint "Enter a valid email address." after blur without @; mismatch / "Too many tries..." / connection errors under form with focus; Enter; offline "You're offline." live; phone order: Sign in above the link button; autofill | SYNC-176 to 179 | 0.0.9 |
| Sign-in dialog | "Email me a sign-in link" (two presses) | first press: becomes filled, password and Forgot hidden, hint "Enter your email, then choose Email me a sign-in link again..."; second sends; "Sign in" goes back to password; Enter sends; bad address | SYNC-177 (d) | 0.0.9 |
| Sign-in dialog | "Forgot password?" | no email ("Enter your email address, then choose Forgot password? again."), "Sending…", neutral "If an account uses {email}, we sent it a link...", failure | SYNC-180 | 0.0.9 |
| Sign-in dialog | "New here? Create account" / "Already have an account? Sign in" | title "Create account", hint "At least 8 characters.", "Creating…", email in use, weak password; no link button or Forgot in this mode | SYNC-178 | 0.0.9 |
| Sign-in dialog | Sent state | "We sent a link to {email}. Open it on this device." / "We sent a new link to {email}." / "Not there? Check spam." / Send again / Use a different email (password cleared); intro hidden | SYNC-006, H-1420 | 0.0.9 |
| Set a password dialog | Required; read-only email, New password + show toggle, Sign out, Save password | only for an account without password; Escape/backdrop/Back do nothing; under 8 disabled; "Saving…"; offline disables both; "Password saved."; needs-recent state "Email me the link" then "Done"; 390 sheet cannot be swiped away | SYNC-184, 185 | 0.0.9 |
| Account Information | Password row: "We'll email you a link to set a new password." + "Set a new password" | "Sending…", success and failure notices, offline | SYNC-181 | 0.0.9 |
| Account Information | Switch "Show TCGplayer prices" (role=switch, on by default) | toggle mouse/keyboard/touch, 44 px; works offline and pushes later; prices vanish/return on pages and Home notice; survives reload; second device | SYNC-187, PRICE-081 | 0.0.9 |
| Account Information | No line under "Delete account and data"; "Your friends see this name." stays | offline: disabled + "You're offline." | H-1420 S11 | 0.0.9 |
| Username dialogs | Choose: "Friends find you by this name. It must be unique."; released: "Your username “{old}” is no longer available. Choose a new one."; Change and Add: no line | layout without the line | SYNC-153, 170 | 0.0.9 |
| Account menu | Email shown without "Signed in as"; offline is one status "Offline. Changes are saved on this device." (no "You're offline.") | pending chip "N changes not synced yet"; long email | SYNC-084, 151 | 0.0.9 |
| Account menu | "Sync now" gives notice "Synced." | success only when nothing pending and online; none otherwise | sync.service | 0.0.9 |
| Sign out dialog | Body "Your data stays in your account. Sign in to get it back." | warning "N changes haven't synced yet. They'll be lost if you sign out now." + Sign out anyway / Sync now | SYNC-090 | 0.0.9 |
| Delete dialog | "Deletes your account and all its data on every device. This can't be undone." / sign-in-first "For your safety, sign out and sign in again, then delete within 5 minutes." | field has no autocapitalize/autocorrect | SYNC-095 | 0.0.9 |
| Gate panel | "Sign in to track your collection and decks." / "Signed out. Sign in again." / "Loading your account…" / "Couldn't load your account. Try again." | every gated page | SYNC-009, 086 | 0.0.9 |
| Sync and sign-in notices | "Sign-in didn't finish.", "Signed out. Sign in to sync.", "Account deleted.", "Couldn't sync. Try again.", "Some data couldn't be read." | strings only | sync-engine MESSAGES | 0.0.9 |
| Finish signing in | text "Confirm your email." | other-device link | SYNC-006 | 0.0.9 |
| Breadcrumbs | Deck editor last crumb is "Edit" | `/decks/:id/edit`, desktop | H-1451 | 0.0.9 |
| Trade banner | Hidden (not dismissed) on `/friends/**` | shows again on other pages; View trades, Dismiss | TRADE-110a | 0.0.9 |
| Sidebar / skip link | "Workspace" eyebrow removed; skip link 44 px | rail and expanded | H-1420 | 0.0.9 |

#### No longer true in the old inventory
- "There is no password, set-password or Google flow; email link only" -> password + email link; required Set a password; Google still off (`authProviders` = password, email-link).
- "Send link" form and SIGN_IN_INTRO long text; provider-button row -> password form above (the email-only form remains only for a build without `password`).
- Tabs "Decks, Collection, Wishlist + account; Friends via account menu" -> Friends is a tab; account menu has no Friends item (old "4 on phone" dividers and account tab active on Friends are wrong).
- "Signed in as {email}", separate "You're offline." line, the "Workspace" eyebrow -> gone.
- Sent state, sign-out, delete, username, gate and notice strings in the old rows -> new strings above. Account Information delete line -> gone.
- Added-by-sweep row "Send again ... We sent a new sign-in link" -> "We sent a new link to {email}."

#### How to reach it with test data
- Emulators (`npm run e2e:emulators`, `web/e2e/password-sign-in.emu.ts`): accounts `name@example.test` made in Create account. Email links and reset codes come from the Auth emulator's `/emulator/v1/projects/<project>/oobCodes`.
- Set a password: sign in with an email link using a new address (the account has no password).
- Delete sign-in-first state: sign in more than 5 minutes earlier.
- What's new: in emulator Firestore set `users/{uid}.lastSeenRelease` to `0.0.7` and reload; or seed the sync log signed in with `lastSeenRelease` and Firebase blocked (`whats-new-h1507.e2e.ts`, `fixtures.ts`).
- 0.0.10 is undated, so the real dialog shows at most 0.0.9 (no feature rows). To see features and quiet title, `whats-new-h1980.e2e.ts` (`useChangelog`) rewrites the bundled array in the served script.
- Price switch: any account; visible prices need a price document in the emulator (not confirmed how to seed for manual runs; `prices-h1513.e2e.ts` caches it in localStorage `riftPrices.tcgplayer`).
- Friends badge, trade banner: second account with a request or pending trade (`friends-two-user.emu.ts`, `trades-two-user.emu.ts`).
- Swipe: needs a touch context; `web/e2e/notice-swipe.ts` sends CDP touch events. Large text: `html { font-size: 200% !important; }`.

#### Riskiest first (max 8)
1. Phone tab bar at 390 and 320, normal and 200 %: new two-part grid, script-driven scroll, fades, badge, pill transition.
2. Sign-in dialog at 390: one form with two modes; button order swaps by width, focus and errors, keyboard open over the sheet.
3. Set a password after email-link sign-in: cannot be dismissed, so any stuck state (offline, failed save, Back, swipe) traps the user.
4. What's new on load: waits for route and other dialogs; check it opens once, never stacked, and records seen on every way of closing.
5. Notice swipe on a real touch context: entrance cancel, pointer capture, no accidental Undo.
6. Price switch: offline toggle, reload, and prices plus Home footer notice agree.
7. FAB with large text against tab bar and footer.
8. Account menu offline and pending: single status line agrees with the chip.

No code/spec differences confirmed in this area.

### Added by sweep 2026-12-26
| Element | Scenarios to test | Source |
|---|---|---|
| Filters sheet | two filters in a row, a filter after a sort and after a search, on every list that keeps its filters in the address. | sweep 2026-12-26 |
| Sign-in dialog | 390 with 200 % text. | sweep 2026-12-26 |
| Notice with Undo | pressed twice with no sheet open (the theme button lies under it). | sweep 2026-12-26 |
| Set a password | asked again after a reload. | sweep 2026-12-26 |
| Friend's space, guide's Deck options, full editor's row menu | Back while open. | sweep 2026-12-26 |
| Tab bar and sidebar | page pressed while offline, then again online. | sweep 2026-12-26 |
