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
status: inventory: not built
last swept: never
Routes: `/`, `/tournaments`, `/changelog`, `/privacy`, unknown route → `/`
Specs: [[Home Page]] (SPEC-017), [[Tournament Deck Catalog]] (SPEC-004), [[Changelog]] (SPEC-012), [[Privacy Notice Draft]], [[Accounts and Sync]] (signed-out rules)
Briefs: [[Brief H-786 Home and Redesign]], [[Critique H-202 Changelog]], [[Design Direction]]
Files: `web/src/app/pages/home/`, `pages/tournaments/`, `pages/changelog/`, `pages/privacy/`, `shared/changelog/`, `shared/privacy/`

## Collection
key: collection
status: inventory: not built
last swept: never
Routes: `/collection` (tiles, search and filters, folders, tags, card dialog and sheet, Add to your collection, Load test data, export, Card Inbox)
Specs: [[My Collection]] (SPEC-007), [[Collection Import]] (SPEC-003), [[Card Search and Filters]] (SPEC-014), [[Physical Copies and Folders]] (SPEC-015), [[Test Data]] (SPEC-013), [[Keyword Explanations]] (SPEC-011)
Briefs: [[Collection]], [[Collection Components]], [[Brief H-707 Collection Folders]], [[Critique H-723 Collection Places]], [[Brief H-698 Card Dialog Mobile]], [[Dialog Conventions]]
Files: `web/src/app/pages/collection/`, `shared/collection/`, `shared/card-sheet/`, `shared/search/`, `shared/import/`

## Decks
key: decks
status: inventory: not built
last swept: never
Routes: `/decks`, `/decks/:id`, `/decks/:id/history`
Specs: [[Your Decks Ownership View]] (SPEC-005), [[Deck Legality]] (SPEC-002), [[Physical Copies and Folders]] (SPEC-015), [[Deck Import]] (SPEC-006, history)
Briefs: [[Decks]], [[Decks Components]], [[Deck Detail Build H-254]], [[Decks List Build H-463 H-465]], [[Brief H-731 Deck Stats Chart]], [[Critique H-730 Deck Stats]], [[Brief H-733 Motion Fluidity]], [[Scrolling Guidance H-173]]
Files: `web/src/app/pages/decks/`, `pages/deck-detail/`, `pages/deck-history/`, `shared/deck/`, `shared/deck-detail/`, `shared/deck-stats/`, `shared/deck-history/`

## Deck editor and import
key: editor
status: inventory: not built
last swept: never
Routes: `/decks/new`, `/decks/:id/edit`, Import deck (from the Add deck entry)
Specs: [[Deck Import]] (SPEC-006), [[Card Search and Filters]] (SPEC-014), [[Deck Legality]] (SPEC-002)
Briefs: [[Brief H-706 Search and Deck Editor]], [[Direction H-706 Search and Deck Editor]], [[Critique H-341 Deck Import Review]]
Files: `web/src/app/pages/deck-editor/`, `shared/deck-editor/`, `shared/search/`, `shared/import/`

## Wishlist
key: wishlist
status: inventory: built 2026-12-09 @ 758debd
last swept: 2026-12-09 @ 758debd ([[Sweep 2026-12-09-2]])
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
| Collection import commit (count-down) | default, undo | WISH-070..076: "3 cards left your wishlist: you have them now." (singular "1 card left ... you have it now.") |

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

## Friends and trades
key: friends
status: inventory: not built
last swept: never
Routes: `/friends`, `/friends/trades`, `/friends/trades/new`, `/friends/trades/:tradeId`, `/friends/trades/:tradeId/counter`, `/friends/:uid/collection`, `/friends/:uid/decks`, `/friends/:uid/decks/:deckId`, `/friends/:uid/wishlist`
Specs: [[Friends and Visibility]] (SPEC-018), [[Trades]] (SPEC-019), [[Accounts and Sync]] (unique usernames, trade notices)
Briefs: [[Brief H-830 Friends and Trades]], [[Critique Friends and Trades 2026-12-06]], [[Friends Page Build H-832]], [[Friend Pages Build H-860]], [[Trade Screens Build H-834]]
Files: `web/src/app/pages/friends/`, `pages/friend/`, `pages/trades/`, `shared/friends/`, `shared/trades/`

## App shell and account
key: shell
status: inventory: not built
last swept: never
Surfaces: sidebar, breadcrumbs, phone bottom tab bar, account menu (Change username, Theme, Sign out, Delete account and data), sign-in dialog and sign-in trades banner, notices (snack bars) over dialogs, footer (Legal Jibber Jabber)
Specs: [[Accounts and Sync]] (SPEC-010), [[Wishlist]] (nav icons), [[ADR-0011 Workspace Redesign]]
Briefs: [[Design Direction]], [[Redesign Option B 2026-12-04]], [[Dialog Conventions]], [[Brief H-733 Motion Fluidity]]
Files: `web/src/app/app.*`, `core/sync/`, `shared/account/`, `shared/notice/`, `shared/dialog/`, `shared/theme/`, `shared/sync/`, `shared/fab-dock.ts`, `shared/page-fab.ts`
