---
tags: [loop, validation]
---
# Validation RJ fixes 2026-12-14

Branch `loop/card-facts-revert` (base origin/dev 5b8f657b + PR #244), commits 2734f5f2 (card facts rows), 846a8d72 (Home hero phone spacing), 765014f9 (own deck Keywords). Definition of done: RJ's three chat requests of 2026-12-14, verbatim in the commits.

2026-12-14 · RJ fixes (card facts revert, Home hero, own deck Keywords) · FAIL · unit x2, lint, tsc app+spec, full e2e, targeted reruns, Playwright checks at 1440/800/390/375/360 both themes, L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020, L-023, L-024 (partly), L-029, L-030, L-031, CRLF, changelogs, ID diff · failures: SPEC-005 lazy keyword-index clause called *default, proposed* only in the changelog (L-011, H-1490); SPEC-011 KW-057 cites RJ 2026-12-14 without his quote in the Summary (L-011, H-1490); Wishlist prose "SPEC-005 (pinned at 0.47 above" vs pin 0.47.2 (L-001, H-1491)

## In the running app (all PASS)
`ng serve` on 4374 (Playwright webServer, stopped after each run), Firebase blocked, the Large test set (`buildSeed`) and the real-card seed (`buildRealSeed`).
- **1. Card facts rows.** Collection card dialog 1440 and sheet 390, Wishlist details 1440 and 390, Deck detail Card tab 1440, card dialog 800, sheet 390: labelled rows, no `·`. Real card (Ahri, Alluring): `Card Type: Champion Unit` / `Domain: Calm` / `Energy: 5 | Power: 1 Calm` / `Might: 4`, read from Chrome's accessibility tree as four separate paragraphs with those exact names (L-023). Large set: `Card Type: Unit` / `Domain: Unknown`. Friend dialogs: SKIPPED here (need the emulators, see below); unit tests cover them.
- **2. Home hero.** 390, 375, 360, light and dark, reduced motion on and off: the mark's frame starts 32 px under the CTA buttons and ends 32 px above the hero's bottom (the next section starts exactly at the hero bottom); the fan cards sit 76 to 89 px under the buttons and inside the hero; no horizontal overflow. 1440: two columns, unchanged by construction (the CSS is inside `@media (max-width: 40rem)`). Note: at 1440 the mark's frame ends 2 px past `section.hero` (cards 61 px inside); that is the base layout, not this change.
- **3. Own deck Keywords.** Real seed, Ahri, Confident: 1440 Card tab and 390 sheet show headings `This deck`, `Your printings`, `3 owned but not available`, `Card`, `Keywords`; Keywords sits right after Card, with the row "Disarm" and its reminder text, and no "Source:" text. A card with no keyword shows no Keywords heading (e2e AC 96).
- **Keyword index cost (builder's question for RJ).** Deck detail before any card is opened: 1440 and 390 load the same 110 JS/JSON responses (169 requests in all), so no extra network request; the index is built from the already loaded card snapshot (CPU only). No console errors at either width.

## Tests
- Unit run 1: 3681 of 3683 pass; `home-page.spec` HOME-070 / AC 11 and `dialog-history.spec` AC 12 failed (files the change does not touch). Run 2: 3683 of 3683 pass, no NG0, no unhandled errors (L-002). Both flakes are already on the board (H-1313, H-1258, H-1455).
- `ng lint`: pass. `tsc -p tsconfig.app.json` and `tsconfig.spec.json`: pass. No untracked files (L-029).
- Full e2e (`E2E_PORT=4374 npx playwright test`, one run, nothing else in this checkout): 510 pass, 1 skipped, 2 failed: `collection-sweep-h1421` finding 4 (Previous card not within 80 px of the dialog top after scrolling) and `notice-dialog` SYNC-161 (c) 1440x800 (last control bottom 818 > 800). Both passed 3 of 3 isolated with `--repeat-each=3` (L-020): flaky under full-suite load, H-1493. The commits' own e2e (home-hero-spacing, card-details-h1471 AC 96, keyword-explanations) passed in the full run.
- Emulator suite: SKIPPED (ports 8080, 9099, 4400, 5001, 4320 held by another session's emulators and server; not started by me). L-024 asks for it; the facts block shows on friend pages, so it should run before merge.
- L-024 screenshot diff against the base commit: not done (no base build); the builder's before/after PNGs and the measurements above stand in for Home. MISSED-risk, noted.
- L-030: the e2e run rewrote 16 tracked PNGs under `brain/07-Loop/`; restored with `git checkout`. Against origin/dev only the three new `brain/04-UI/screenshots/home-hero-2026-12-14/` PNGs differ.

## Specs and brain
- Traceability (L-003, L-007, scripted grep of test titles): OWN-014a, OWN-112 (g), OWN-112 (h), AC 96, AC 90, AC 10, OWN-060, COLL-103, AC 61, WISH-033 (g), CARD-058 (b), KW-057, HOME-061, HOME-010, DECK-149 are all named. Unnamed: none.
- IDs against origin/dev: no requirement ID lost in any of the 17 changed specs; SPEC-005 AC count 85 to 86 (AC 96 added), nothing lost, AC 96 unique; SPEC-007, SPEC-016, SPEC-011, SPEC-001 AC counts unchanged.
- Pins (L-001, scripted, wrapped Depends-on lines joined, history in parentheses ignored): every live Depends-on and `pins:` pin of SPEC-005 0.47.2, SPEC-001 0.7.2, SPEC-007 0.44.1, SPEC-016 0.2.18, SPEC-011 0.4.1 is current; Spec Index version cells match. Prose: **Wishlist line 38 still says "SPEC-005 (pinned at 0.47 above"** while the pin above is 0.47.2 (H-1491). Shared Cards and Lock-in is `superseded`, skipped. Paren balance on edited Depends-on lines (L-019): balanced.
- Changelogs: one line per version, no duplicates, top entry = frontmatter version for all five bumped specs.
- Old strings (L-014, L-031): "Unit · Fury · 6 energy · 6 might" and the other K2 one-line forms appear only in history lines or "withdrawn" notes in live specs and briefs; none in e2e or emulator tests.
- L-011: **SPEC-005 0.47.2 changelog says "Reading the index only when details are shown is *default, proposed*"**, but OWN-112 (h) states it ("The keyword index is read only when a card's details are shown") with no label, AC 96 states it as fact, and no Open question, Summary bullet or Spec Index cell names it. **SPEC-011 KW-057** now names the own-deck host as "RJ 2026-12-14", but the Summary "What RJ decided (his words only)" has no 2026-12-14 quote and the requirement's source column still reads only *default, proposed* (H-1490).
- OWN-112 (h), AC 96, the SPEC-005 Summary and changelog all say own decks never had Keywords and this is an addition, as asked.
- CRLF: every changed brain .md is CRLF throughout. Copy Review K2 and DECK-C8 are marked reverted, but each row has 7 cells under a 6-column header, so the note falls outside the table when rendered (nit, H-1492).
- Other sweep copy still in place: K1 (no source line) holds in code and in KW-050; the other Copy Review rows are untouched by the diff.

## Rows filed
H-1490 (P1 spec-writer, L-011 labels), H-1491 (P1 spec-writer, Wishlist prose pin), H-1492 (P3 builder, nits, L-024), H-1493 (P3 builder, flaky e2e).

## Retry 2
Diff checked: `git diff 765014f9..79e951c1` (7 files), branch loop/card-facts-revert.
2026-12-14 · RJ fixes (card facts revert, Home hero, own deck Keywords) · PASS (try 2) · docs, pins, L-001, L-011, L-024, CRLF · failures: none
- H-1490 fixed: SPEC-005 OWN-112 (h) and AC 96 now say "*default, proposed*, Open question 43"; Open question 43 (Open questions section, line 962) is the only 43 in that section (the other "43." at line 800 is an acceptance criterion in another list) and matches the text (index read only when details are shown; on desktop Deck detail the Card tab always shows a card, so it is read on every deck open; alternative named). SPEC-011 KW-057 source column and the RJ-words list quote RJ exactly: "On decks card details, still having the keywords descriptions will help too. Revert that back" (identical in SPEC-005 changelog, OWN-112 (h), AC 96).
- H-1491 fixed: Wishlist line 38 now "SPEC-005 pinned at 0.47.2 above". The diff adds no other stale pin: every SPEC-005, SPEC-011, SPEC-001, SPEC-007, SPEC-016 version it adds is current; remaining "0.47" strings are history or this note's own description of the old text.
- Line endings: SPEC-005 and Wishlist 978/978 and 320/320 lines CRLF; Keyword Explanations 0/228 CRLF (LF in the repo, git normalises, as agreed); the board, this note and the ledger CRLF throughout.
- H-1490 and H-1491 are `done` on the board.
- Nit only (L-024, H-1492): Keyword Explanations is LF in the worktree, while the try 1 line says every changed brain .md is CRLF.
