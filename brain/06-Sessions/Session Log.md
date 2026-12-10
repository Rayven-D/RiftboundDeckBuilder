---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-09]], [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-09: Board run 2026-12-09-2138, the UI sweep rows (orchestrator, parallel, one PR; `loop/board-2026-12-09-2138`)
- RJ: "run as much as you can in parallel each on their subsessions. you are the orchestrator. for this board run, we're going to only have one big pr with everything we changed". Trimmed 43 done rows first.
- Four parallel sub-sessions in worktrees: A H-1049, H-1054, H-1050 (d), H-1056 (10, 16, 17) (Add cards dialog, sign-in panel, search bar); B H-1052, H-1053, H-1050 (a, b, c, e), H-1056 (11, 12, 15) (Wishlist page, Deck detail; H-1066 found and fixed on retry); C H-1055 (pages open at the top after a forward navigation; `list-scroll.ts`, `app.ts`); D H-1051, H-1057 specs (Wishlist 0.2.5, Card Search 0.5.2, Accounts and Sync 0.29.2) and H-1082 to H-1085 pins (passed on retry 2).
- Follow-ups as subagents in worktrees (the app refused new sessions from an automated turn): H-1080 text-only no-match with Clear search on six hosts (Opus build and validation); H-1067 WISH-060 narrow chip (0.2.6); H-1068, H-1069 spec text (Wishlist 0.2.7, Home 0.1.3, Your Decks 0.37.1); H-1070 the flaky WISH-042 Undo test (a test race, already flaky on the base); H-1071 SPEC-005 pins (retry 1 PASS).
- Every item passed `/validate`; ledger and lessons updated (L-020 now asks for isolated reruns on the base). Open for RJ: SYNC Open question 26 (H-1081), Wishlist Open question 23, the 99-copies line placement vs Note H-977.
- One PR into `dev` (code, RJ merges). PR #189 (`loop/H-1400-variant-ribbons`) also edits `wishlist-tile.ts`: expect a small conflict for whichever merges second.

## 2026-12-09: First UI sweep, Wishlist (`/ui-sweep wishlist`, `loop/ui-sweep-2026-12-09`)

- Run 1 tested the main checkout's stale `dev` (0a9bd54, 153 commits behind) and was redone; the skill now sweeps `origin/dev` in its own worktree. Run 2 on 758debd at 1440 and 390, both themes, reduced motion: 0 P1, 8 P2, 9 P3; of run 1's 16 findings 1 fixed, 4 changed, 10 still there. Rows H-1049 to H-1057. Report [[Sweep 2026-12-09-2]].

## 2026-12-09: UI sweep skill (RJ asked)

- New `/ui-sweep` skill (`.claude/skills/ui-sweep/`: SKILL, checks, setup) and `ui-tester` agent (no code): a manual full UI test at 1440 and 390 wide, every page, element and scenario, both themes, on the emulators with throwaway accounts A (Large), B (Small), C (empty). Area by area, one browser; findings become board rows. Inventory: [[Coverage]] in `brain/07-Loop/UI Sweep/` (built by the first run). Servers: `ui-sweep-emulators`, `ui-sweep-web` (port 4330) in `.claude/launch.json`. Not run yet.

## 2026-12-09: H-1300 one phone sheet height for every dialog (builder, `loop/H-1300-mobile-dialogs-full-height`)
- RJ: "Let's unify all dialogs for mobile to go up all the way", then "Same cap, fit content". Built SPEC-005 0.37 OWN-163 (AC 92), OWN-105 (a), OWN-153 (f), OWN-154 (g), DECK-103 / AC 38, COLL-094 (k), COLL-114.
- One token `--sheet-height` (styles.scss `:root`, the H-698 formula); `SHEET_HEIGHT` in card-sheet.ts is `var(--sheet-height)`. Add cards (EditorSearchSheet) and Decks Filters drop their `100svh`; `.import-deck-panel` is a `--sheet-height` sheet with rounded top corners (still no handle or swipe); the place sheet's cap is the token (was 85dvh); `.dialog-sheet-panel` caps at the token minus `--kb-inset`. New folder gets a `tall-sheet-panel` class (phones only: `--sheet-height` tall, the form fills it and the actions sit at the bottom). The place sheet was clipped (not scrolled) when its content passed the cap; its host is now a flex column whose body scrolls (AC 92).
- Choices for RJ: only **New** folder is tall (Edit folder, the same dialog, stays content height, as the spec names New folder only); the import dialogs' top corners are now rounded like the other sheets. The 47 px notch clause of AC 92 can't be emulated in Chromium; it is covered by the token check in `src/tooling/sheet-height.spec.ts`.
- Tests: `src/tooling/sheet-height.spec.ts` (9), `e2e/sheet-height.e2e.ts` (4, AC 92 at 390 x 844 and 1440 x 900). Screenshots in `web/test-results/H-1300/`.

## 2026-12-09: H-1109 builder, the collection add search follows Wishlist 0.2.4 (`loop/H-1100-add-cards-research`)
- After the dev merge, `collection-add-dialog.ts` passed the removed `[top]`; now `[middle]="true"` (WISH-024) and the WISH-025 touch reveal (SEARCH-065 (a) v0.5.1, AC 23d, 23j). The overlay still changes the pending list.
- Shared the reveal: new `web/src/app/shared/wishlist/tap-reveal.ts` (`TapReveal`, keyed by the result's `data-*`), used by the Wishlist Add cards and the collection add search; the CSS was already shared (wishlist-add-dialog.scss).
- Tests: lint clean, prod build OK, unit 3016/3016 (one unnamed failure on the first full run, green on rerun: the known flake), e2e 245 passed, 1 skipped (port 4337; another session held 4310). New unit tests AC 23d, 23j; e2e AC 23j on touch at 390 and the hover / focus reveal at 1440; screenshots H-1106-search-390 / -1440 refreshed.

## 2026-12-09: H-1043 / H-1044 Wishlist Add cards count to the middle right (`loop/wishlist-count-middle-right`)
- RJ, chat, via the orchestrator: "Put it on the middle right". SPEC-016 0.2.3 WISH-024 + AC 30; pins in Home Page and Your Decks Ownership View; Current State question archived.
- RJ approved the tag editor UI (H-1029 Gate 2), verbatim: "The tag looks good and I approve it."; Current State line archived. H-1030 to H-1032, H-997, H-042 and H-203 stay open (RJ: "The rest we can do later").
- H-1046 / H-1047 (RJ: "Stay hidden until a card is tapped and just how I describe"): SPEC-016 0.2.4 WISH-025, on touch the overlay is hidden until the card is tapped (a click reveals; a click elsewhere or focus leaving hides); desktop keeps hover. Defaults listed for RJ in WISH-025 (a) to (e).
- Validation found two stale SPEC-016 pins (Friends and Visibility, Trades): H-1045, fixed here.
- `app-count-badge` `middle` (top 0, bottom 0, margin auto; no transform) replaces the merge's `top`. At 390 it sits over the Add 1 / Remove 1 line, clear of both labels, and takes no tap (e2e AC 30).

## 2026-12-09: RJ's answers part 2, orchestrator side session (combined PR #183)
- Recorded RJ's part 2 answers: ADR-0008 accepted ("I accept adr 0008 to keep empowered description empty"); H-1003, H-1018 "patch", H-1019, H-1021 and H-1028. Built keyword explanations (H-1000, H-1001), "master yi" search and Riot tag filters removed (H-1003), the Your tags filter (H-1027) and the Collection tag editor (H-1029).
- Validation part 2 ran 4 rounds; the final gate was green (lint, build, 2965 unit tests, 223 e2e). KW-012a (object keywords borrow by object phrase) took one extra spec-and-build round: it changes Gutter Guardian's Show Off text and the source card on 4 Stun rows only, checked on all 868 real keyword rows.
- Open for RJ: gate 2 UI review of the tag editor; H-1030 to H-1032 future tag ideas; H-997.
- Merged `dev` (PR #185, H-1200 badge bottom right) into PR #183: the tag editor ids became COLL-126 to COLL-130 (section P) because dev's badge owns COLL-125; dev's new ACs moved to the next free numbers (SPEC-007 AC 73, SPEC-006 AC 68, SPEC-005 AC 91); SPEC-007 0.28.3, SPEC-006 0.28.2, SPEC-005 0.36.4. Wishlist Add cards keeps its count at the top right (*default, proposed*).

## 2026-12-09: H-1200 count badge to the bottom (middle, then right) (builder, `loop/H-1200-count-badge-bottom`)

- RJ: "move the card number count (x2 or more) to the bottom middle of each card since the current position covers the might ... make it slightly bigger". `app-count-badge` is now bottom middle, 24 px (26 px on phones), 14 px bold, on every host; the editor result uses the same component (`from` 1, `bump`). Hosts stack it 4 px above their bottom overlay via `--count-badge-lift` (Deck detail compact chip and editor "In deck" pill: 28 px); the Collection tile projects it into the deck / lock band so it sits 4 px above any band height ([[My Collection]] COLL-125, [[Collection Components]] §3).
- Tests: `count-badge.spec.ts`, `editor-result.spec.ts`, `web/e2e/count-badge-h1200.e2e.ts` on the real card snapshot (`web/e2e/real-cards.ts`). Before / after shots in `04-UI/screenshots/H-1200/`. On real art the badge covers the end of the flavour line and the middle of the printed footer (artist credit) on portrait cards; on battlefields it sits on the letterbox bar.
- RJ saw it and said "Move it to the bottom right" (SPEC-007 0.25.1): the badge now sits with its right edge 4 px in (`right: var(--space-1)`); size, lift and bump unchanged. On real art it covers the right end of the printed footer (the © line and the tail of the artist credit); over a band or chip it covers the right end of the last rules / flavour line; on battlefields it is on the letterbox bar. After shots regenerated.

## 2026-12-09: H-1029 Collection tag editor, builder
- RJ: "Bring the tag editor only to collection"; on the defaults "Let's keep it for now" (bulk, merge, colours are H-1030 to H-1032). Built SPEC-007 0.28.1 COLL-126 to COLL-130 (ACs 62 to 72): Tags button beside Export CSV (icon on phones, also on the empty collection), Your tags dialog (create, rename, Exclude from decks switch with confirm, delete with confirm, no Undo), Tags section in the Collection card dialog (chips, ARIA combobox, create on the fly). Pure edits in `shared/collection/tag-edit.ts`, writes through `TagStore.save` only. A deleted tag leaves the Collection `tag` selection and URL and the deck editor's selection (other tab) with "1 filter value not found and was ignored". Tests: tag-edit.spec.ts, collection-page.spec.ts (H-1029 block), e2e tag-editor.e2e.ts (1440 and 390, AC 69 other pages). API Contracts v1.65.

## 2026-12-09: New ways to add cards, research only, side session (`loop/H-1100-add-cards-research`)
- RJ asked for new ways to add cards to a collection. Researcher wrote [[Adding Cards Sources]] (facts, sources and dates). The orchestrator checked two Riot card images: the code prints at the bottom left as `OGN • 030a/298` and `OGN • 299*/298`, and there is no barcode.
- [[Adding Cards Options]] ranks five options: quick add by number or name, set checklist, a camera read of the printed code (prototype first), presets for other apps' exports, and "I own this deck". Not recommended: artwork recognition, barcodes, precon presets, and copying a friend's collection.
- Board H-1100…H-1104 `needs-RJ`. No code or spec changed. The PR is brain-only, left for RJ to read.
- RJ, same day: H-1100 becomes a FAB menu on Collection (Paste, Import, Search for a card), with search results "Per printing" and "Build a list first". This is H-1105, spec-writer, started after PR #183 merged.

## 2026-12-09: H-1106 builder, the Collection Add menu and the add search (`loop/H-1100-add-cards-research`)
- Built from [[My Collection]] 0.29 COLL-131 to COLL-134 and COLL-094 (f) to (h), [[Collection Import]] 0.22 IMP-060, IMP-062, IMP-082, and [[Card Search and Filters]] 0.5 SEARCH-065. The floating button, the empty-state button and `?add=1` now open a menu with three choices, Paste, Import and Search for a card, stacked above an ×. The menu is a dialog with no visible surface: the backdrop is the scrim, and a copy of the button is drawn above it. A dropped file still opens the dialog directly.
- Search for a card is a new `collection-add` search host with one result per printing. It builds a list of up to 99 copies per printing, with Show list, steppers and a discard confirmation. Pressing "Add <c> copies" commits through the existing import commit as an Add, with the fill step shown inside the search.
- New code: `shared/import/add-list.ts`, `add-menu.ts` and `collection-add-dialog.ts`. `CardSheet` gained a close guard. `PageFab` gained the `popup` and `expanded` inputs.
- Tests: unit 3013 passed. Lint is clean and the prod build succeeds. The e2e `add-menu-h1106.e2e.ts` has 14 tests and all pass. Screenshots are in `07-Loop/H-1106-*.png`. Board H-1106 is set to `verify`.
