---
tags: [loop, ui-sweep, testing]
updated: 2026-12-09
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
status: inventory: built 2026-12-13 @ 97fa560
last swept: 2026-12-13 @ 97fa560 ([[Sweep 2026-12-13]])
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

## Collection
key: collection
status: inventory: built 2026-12-13 @ 97fa560
last swept: 2026-12-13 @ 97fa560 ([[Sweep 2026-12-13]])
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

## Decks
key: decks
status: inventory: built 2026-12-13 @ 97fa560
last swept: 2026-12-13 @ 97fa560 ([[Sweep 2026-12-13]])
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

## Deck editor and import
key: editor
status: inventory: built 2026-12-13 @ 97fa560
last swept: 2026-12-13 @ 97fa560 ([[Sweep 2026-12-13]])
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

## Wishlist
key: wishlist
status: inventory: built 2026-12-09 @ 758debd
last swept: 2026-12-13 @ 97fa560 ([[Sweep 2026-12-13]])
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

## Friends and trades
key: friends
status: inventory: built 2026-12-13 @ 97fa560
last swept: 2026-12-25 @ 734941f1 ([[Sweep 2026-12-25]])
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

## App shell and account
key: shell
status: inventory: built 2026-12-13 @ 97fa560
last swept: 2026-12-13 @ 97fa560 ([[Sweep 2026-12-13]])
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
