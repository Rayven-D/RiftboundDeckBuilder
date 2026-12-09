---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-09]], [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-09: RJ's answers part 2, orchestrator side session (combined PR #183)
- Recorded RJ's part 2 answers: ADR-0008 accepted ("I accept adr 0008 to keep empowered description empty"); H-1003, H-1018 "patch", H-1019, H-1021 and H-1028. Built keyword explanations (H-1000, H-1001), "master yi" search and Riot tag filters removed (H-1003), the Your tags filter (H-1027) and the Collection tag editor (H-1029).
- Validation part 2 ran 4 rounds; the final gate was green (lint, build, 2965 unit tests, 223 e2e). KW-012a (object keywords borrow by object phrase) took one extra spec-and-build round: it changes Gutter Guardian's Show Off text and the source card on 4 Stun rows only, checked on all 868 real keyword rows.
- Open for RJ: gate 2 UI review of the tag editor; H-1030 to H-1032 future tag ideas; H-997.

## 2026-12-09: H-1029 Collection tag editor, builder
- RJ: "Bring the tag editor only to collection"; on the defaults "Let's keep it for now" (bulk, merge, colours are H-1030 to H-1032). Built SPEC-007 0.28.1 COLL-125 to COLL-129 (ACs 62 to 72): Tags button beside Export CSV (icon on phones, also on the empty collection), Your tags dialog (create, rename, Exclude from decks switch with confirm, delete with confirm, no Undo), Tags section in the Collection card dialog (chips, ARIA combobox, create on the fly). Pure edits in `shared/collection/tag-edit.ts`, writes through `TagStore.save` only. A deleted tag leaves the Collection `tag` selection and URL and the deck editor's selection (other tab) with "1 filter value not found and was ignored". Tests: tag-edit.spec.ts, collection-page.spec.ts (H-1029 block), e2e tag-editor.e2e.ts (1440 and 390, AC 69 other pages). API Contracts v1.65.

## 2026-12-09: H-1027 Your tags filter, builder (Collection and deck editor)
- RJ: "1021 just collection. It'll only affect the collection search and deck card search. Not wishlist card search". Built SPEC-014 0.4.21 SEARCH-036 (AC 22a to 22k) / SPEC-007 0.27 COLL-044: group `tag` "Your tags" under More in the Collection and deck-editor hosts only; chip "Tag: <label>"; Collection URL key `tag` (ids), `tagMode` retired; editor matches owned targets (no dormant). Tests: card-search-user-tags.spec.ts, e2e user-tags-filter.e2e.ts (Collection 1440/390, editor 1440, Wishlist has none). API Contracts v1.64.

## 2026-12-09: H-991 card-number search, orchestrator side session (`loop/H-991-card-number-search`)
- RJ: "Let's also allow the user to search by card number like RAD-090 and it's variants like RAD-090a"; then "For collections, wishlist and everywhere you search for a card" and "rad-090 will still show it's variants. Capital letters and spacing ( , -) don't matter. Every card search screen".
- SPEC-014 0.4.13 SEARCH-015, AC 17 to 17e (spec-writer). Builder: pure parser `card-number.ts`, wired into the shared matcher (deck editor, Collection, Wishlist page and add, trade pickers) and the friend collection. Validated: try 1 FAIL (H-993, friend collection untested), try 2 PASS.
- Parked for RJ: H-992 (label still "Search by name"). No PR: RJ wants one combined PR at the end.

## 2026-12-09: RJ's answers of 2026-12-09, orchestrator side session (combined PR #183, `loop/board-2026-12-09-combined`)
- Recorded RJ's words: H-992 "Just say search", H-996 "Yes keep it consistent. Any others like that also capitalize", H-989 "Patch it", H-969 "Approve", H-011 "I've already registered my product...", H-042 "not yet...", H-092 "yes research these...", H-484 "I like show/hide cards", H-203 "not yet", H-012 "stick to firebase for now" (ADR-0004 accepted). Later in the run: H-1002 Wishlist Add cards gap, H-1004 FAB over the footer, H-1009 / H-1010 card-tag search.
- Specs: SPEC-001 0.6.4, SPEC-002 0.8.7, SPEC-003 0.21.6, SPEC-005 0.36.3, SPEC-006 0.28.1, SPEC-007 0.26.2, SPEC-010 0.29.1, SPEC-014 0.4.19. Research: [[Keyword Definitions in the Riot API]], ADR-0008 option A2 (still `proposed`). Built: H-998, H-999, H-1002, H-1004, H-1008, H-1010, H-1014, H-1017.
- Validation: 4 rounds ([[Validation RJ answers 2026-12-09]]); final gate lint, prod build, unit 2868/2868, e2e 3 x 208 pass, emulator 7/7. Lessons: L-001 and L-011 widened, L-020 new.
- Parked for RJ: H-092 (ADR-0008), H-1018 (+ H-1009, H-1011, H-1016: SEARCH-016 labels after 3 tries), H-1003 (tag display names), H-997 (questions for Riot), H-042, H-203. Blocked on H-092: H-1000, H-1001.
