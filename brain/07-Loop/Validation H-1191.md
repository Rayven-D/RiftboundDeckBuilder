---
tags: [loop, validation]
---
# Validation H-1191

2026-12-10 · H-1190 H-1191 H-1192 H-1193 H-1197 H-1198 H-1199 · FAIL (H-1191, H-1199) · checks: lint, prod build, unit (L-002), e2e (9 files), trades + friends emulator suites, deck-editor diff, real browser (prod build signed out; emulator build signed in), L-001, L-003, L-007, L-011, L-014, L-016, L-017, L-019, L-021 · failures: trade pickers have no Remove 1 (H-1201); H-1199 spec text changed without version bumps, Wishlist sort labelled RJ's, SPEC-014 Summary / AC 15 still say "no sort", OWN-008 vs OWN-123 (H-1202)

Branch `loop/board-2026-12-10-add-cards`, HEAD c250def. Retry 3 blocks for H-1190 and H-1192 are in [[Validation H-1190]] and [[Validation H-1192]].

## Runs
- Lint: pass. Production build (`npm run build`, web-prod-c250def): pass.
- Unit: 212 files, 3,317 tests, all passed; no `NG0` code, no unhandled error (L-002).
- e2e (dev build, port 4310): `add-cards-h1191`, `add-menu-h1106`, `wishlist-add-dialog-h1049`, `wishlist-add-gap`, `wishlist-overlay`, `wishlist-no-match-h1080`, `deck-editor`, `home-h787`, `decks-scroll-kept`: 60 passed. `brain/07-Loop/H-1106-*.png` (4 files) were regenerated and restored.
- Emulators (JDK 21 prepended): first try, the Functions emulator timed out loading (10 s discovery limit) and the username dialog never closed; with `FUNCTIONS_DISCOVERY_TIMEOUT=60`, `trades-two-user.emu.ts` and `friends-two-user.emu.ts`: 7 passed. Environment, not code.
- `git diff dev...HEAD -- web/src/app/shared/deck-editor web/src/app/pages/deck-editor`: empty. PASS (AC 25g, DECK-112 0.35).

## Real browser
- **Production build** served on 4391 (stopped after): signed out, Home, /decks, /collection, /wishlist at 1440 and 390, dark and light: 0 `a[href*="/tournaments"]`; /tournaments opens ("Tournaments" h1); Home's Winning decks band has no button and reads the HOME-024 text; 0 console errors. The Add cards hosts can't open signed out on prod (the sign-in panel gates Collection and Wishlist), so the hosts were measured on the dev and emulator builds below.
- **Emulator build, signed in** (a throwaway account): Home, /decks (no decks), /collection, /wishlist, /friends at 1440 and 390, both themes, with the account menu open: 0 links to /tournaments. The empty Decks state shows **Import deck** and **New deck** (OWN-123), see H-1202 (d).
- **Trade pickers** (first real-browser measurement, two signed-in users on the emulators), Add your cards and Add `<friend>`'s cards:
  - 1440: 1024 x 810, title, search box and first tile 24 px from the left, last tile 24 px from the right, grid 16 px below the bar, 16 px column and row gaps, 6 across, Name / Set & number sort, focus in the search box. 1024: 992 x 810, the same insets and gaps.
  - 390: the tall sheet (380 x 832), handle 36 x 4, Close 44 x 44, **3 columns 8 px apart**, 16 px sides, footer 69 px tall. Screenshots in both themes look like the Wishlist's and Collection's.
  - All three widths: the overlay shows **Add 1** only; no result ever has **Remove 1**, even with a count of 1 or more. FAIL, H-1201.
- Wishlist Add cards vs Collection Search for a card: the e2e `add-cards-h1191` measures both at 1440 and 390 in both themes, Collection on the real card snapshot (L-016). Results: the same positions (±1), 1024 x 810, 24 px insets, 16 px gaps, 3 across at 8 px, the sheet focused on phones, Clear search focusing the box, the sort, the overlay and the middle-right badge. My own signed-in check of the Wishlist dialog (1440, dark) matched: the same sort, "Showing 0 of 50 cards", "No cards match “zzzz”." with Clear search. A selector error in my script stopped the remaining combinations, so the e2e run is the evidence for them.

## Judgements the builder asked for
- **Trade line (AC 25i):** the picker shows `GNE-005 · 0 of 1 can be sent · 1 in locked decks` as one line under the name; Collection shows the printing label on its own line. AC 25i lets "the lines under the art" differ by host, and TRADE-011 / TRADE-012 own those lines without fixing how they break, so this is not a failure. Because the host table cell lists "name, printing label, the 'can be sent' line", the spec should say which reading it means (H-1202 (e)).
- **The all-locked reason** ("All 3 are in locked decks.") sits on the art's bottom edge as help (SEARCH-069 (c)), while TRADE-011 says it is "shown under the result" and AC 25i lists it among the lines under the art. This is a spec contradiction, so it goes to H-1202 (e). The build follows SEARCH-069 (c).

## Acceptance by item
- **H-1191 FAIL.**
  - Passed: AC 25a, 25b, 25d, 25e, 25f, 25g, 25h by e2e and unit; AC 25i layout by measurement.
  - Failed: AC 25i overlay. SEARCH-069 (e) ("Add 1" alone at 0, then "Add 1" over "Remove 1", in the three hosts) and the host table ("the same overlay acting on the trade column's line") require Remove 1. The picker has none, and `add-cards.spec.ts` codifies "never in the trade pickers".
  - Passed: AC 23 and AC 24 e2e; DECK-112 / 125 / 146 / 147 (the editor files are unchanged, and deck-editor e2e passes); Dialog Conventions line added.
- **H-1193 PASS.** AC 117 (new e2e plus my checks), Home AC 3 / 4 / 5 / 11, /tournaments opens, lint, build, unit and e2e. The empty Decks state keeps New deck, which is RJ's OWN-123; the spec text is at fault (H-1202 (d)).
- **H-1199 FAIL (docs).**
  - Passed: the answers are verbatim (11 identical copies of the answer quote, 26 of "actually just keep the deck editor the same as it is now"); the host table and DECK-112 match; the pin scan is clean.
  - Failed, see H-1202:
    - (a) Commit 252d4d2 changed requirement text in [[My Collection]] COLL-134 (c), [[Wishlist]] WISH-021 and [[Your Decks Ownership View]] OWN-163 (a), and their Depends-on / `pins:` (SPEC-014 0.6 → 0.7, SPEC-006 0.34 → 0.35), with no version bump and no new changelog entry. It also rewrote the existing 0.39, 0.2.13 and 0.41.1 entries to read "Pin SPEC-014 0.7". SPEC-014's 0.7 changelog calls these three changes "pins only". Judged against L-001 and the spec-writer rule "version specs and keep a changelog": a failure.
    - (b) L-011: WISH-021 labels the Wishlist's Name / Set & number sort as RJ's ("4) yes"). SPEC-014's host table says the Wishlist sort is "as built … *default, proposed*", and RJ's answer 4 is that Collection gains the sort.
    - (c) SPEC-014 still says "no sort" for SEARCH-064 in the Summary (line 41) and in AC 15 ("there is no sort control"). Open question 6 (b) "no sort control" and (f) "large (40rem)" are not marked superseded by v0.7.
- **H-1190, H-1192, H-1197, H-1198 PASS.** See the retry blocks in their notes.

## Lessons applied
- **L-001** (scripted over all live specs' joined Depends-on and `pins:` lines for SPEC-014 0.7, SPEC-006 0.35, SPEC-019 0.1.17, SPEC-007 0.39, SPEC-016 0.2.13, SPEC-005 0.41.1, SPEC-010 0.35, SPEC-017 0.1.7; Spec Index cells; prose "pinned at"): clean. The H-1191 row still names 0.6 / 0.34 in its first sentence, but its "Scope after H-1199" note pins 0.7; it is history in an open row, NOTE. The proposed prose check ("is unchanged" / "pins only" claims) found H-1202 (a).
- **L-002:** clean.
- **L-003:** AC 15 vs SEARCH-064 v0.7 disagree (H-1202 (c)); AC 22 vs OWN-123 (H-1202 (d)).
- **L-007** (scripted, every MUST ID in SPEC-014, SPEC-019 and SPEC-017 against test titles). SEARCH-066 to 069, AC 25a to 25i, TRADE-011 / 012, HOME-024 and AC 117 are named. Unnamed IDs:
  - SPEC-014: SEARCH-007, 013, 035, 038, 055, **064** (changed in 0.7; its sort is tested only under the AC 25i / TRADE-011 titles), 072, 081.
  - SPEC-019: TRADE-001, 002, 030, 035, 037, 050, 052, 055, 057, 058, 066, 067, 068, 096, 097, 141, 160, 161.
  - SPEC-017: HOME-005.
  - All were already unnamed on `dev`. SEARCH-064 goes to H-1201.
- **L-011:** H-1202 (b). The other RJ labels match his words.
- **L-014:** the impacts in SPEC-014 0.7 (Deck Import, Trades, Wishlist, My Collection, Your Decks) all carry the change, but three were not bumped (H-1202 (a)). Decks Components and the v0.35 impacts entry are fixed (H-1198).
- **L-016:** Collection Search for a card runs on the real snapshot in e2e; the prod build has 0 `/api` requests behind the sign-in gate. **L-017:** no-match and empty states screenshotted.
- **L-019:** the Depends-on lines edited in 252d4d2 are balanced (they passed the scripted scan in retry 2 and kept their counts).
- **L-021:** focus on open (the search box at 1440, the sheet at 390) and Clear search focusing the box were probed in a real browser.
- **L-018, L-020:** not in scope.

## Rows filed
- H-1201 (builder, P1): the trade pickers get Remove 1 (SEARCH-069 (e), AC 25i), plus a test title naming SEARCH-064.
- H-1202 (spec-writer, P1): items (a) to (e) above.
- `next_id` was 1200, but H-1200 is already used (archived, the count badge), so the rows are H-1201 and H-1202 and `next_id` is now 1203.
