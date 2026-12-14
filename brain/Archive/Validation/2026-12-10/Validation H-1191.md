---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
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

## Retry 2
2026-12-10 · H-1191 H-1199 H-1201 H-1202 · FAIL (H-1199, H-1202) · checks: lint, unit (L-002), e2e add-cards-h1191 + deck-editor, trades emulator suite, deck-editor diff, L-001 (scripted), L-003, L-011, L-014, L-019 (scripted) · failures: two stale Depends-on pins (My Collection SPEC-014 v0.6, Accounts and Sync SPEC-005 v0.41.1); Wishlist **Open:** line still calls the 3-across grid *default, proposed* and names decks; Accounts and Sync labels the empty state's New deck *default, proposed* (H-1203)

Branch `loop/board-2026-12-10-add-cards`, HEAD db36043 (fixes c25ddd0 for H-1202, e61fa8c for H-1201).

### Runs
- Lint: pass. Unit: 212 files, 3,318 tests, all passed; no `NG0` code, no unhandled error (L-002).
- e2e (port 4310): `add-cards-h1191` and `deck-editor`: 12 passed.
- Emulators (JDK 21.0.13 first on PATH, `FUNCTIONS_DISCOVERY_TIMEOUT=60`): `trades-two-user.emu.ts`: 1 passed. It now checks Add 1 alone at 0, then Remove 1 at a count of 1 (at 1440 and after resizing to 390), and Remove 1 removing the receiving line, after which the split closes.
- `git diff dev...HEAD -- web/src/app/shared/deck-editor web/src/app/pages/deck-editor`: empty. `brain/07-Loop/H-1106-*.png` were not regenerated.

### Retry 1 failures
1. **Trade pickers' Remove 1: fixed.** `trade-picker.ts` passes `removeLabel` and `(remove)`. `removeCopy` lowers the line by 1 and removes it at 0. The unit test (titled with SEARCH-064, SEARCH-069 (e), AC 25i, TRADE-011, H-1201) checks: no Remove 1 at 0; the split at ×2; Remove 1 back to ×1, then to 0, after which the split closes and focus moves to Add 1; the status reads "Removed one Ion Arc.". A `trade-screen.spec.ts` unit covers `removeCopy`. The builder's choices are allowed by the spec, because the host table says "the same overlay acting on the trade column's line (*default, proposed*)" and SEARCH-069 (e) says "what Add 1 and Remove 1 do is the host's". Those choices are the accessible name "Remove 1 `<card>` (`<printing>`) from the trade", the status text and focus to Add 1 at 0 (as Note H-977 §5).
2. **Version bumps: fixed, but the pins are incomplete.** My Collection 0.39.1, Wishlist 0.2.14 and Your Decks Ownership View 0.41.2 each have a new entry. The 0.39, 0.2.13 and 0.41.1 entries are byte-identical to their original text (f558b18 / baf6c1a). The SPEC-014 0.7 Impacts now says "requirement text, new patch versions; not pins only". **But** [[My Collection]]'s `**Depends on:**` line still pins `[[Card Search and Filters]] v0.6`, while its own 0.39.1 entry says "Pin SPEC-014 0.7" and the Spec Index cell says 0.7.1. FAIL, L-001, H-1203 (a).
3. **WISH-021: fixed.** The sort is "as built; *default, proposed*, RJ's "4) yes" is Collection gaining it". **But** the Wishlist Summary's **Open:** line (v0.2.13) still says "the 3-across phone grid … are *default, proposed* … RJ's words are only the shared element for Collection, the Wishlist and decks". WISH-021 and the v0.2.14 Summary bullet give the 3-across grid to RJ (answer 2) and take out the deck editor. FAIL, L-011 (the Summary and its Open line), H-1203 (c).
4. **SPEC-014 0.7.1: fixed.** The Summary's SEARCH-064 bullet has the v0.7 sort ("the 'no sort' of v0.4.6 is withdrawn"). AC 15 offers Name / Set & number with ~~there is no sort control~~ struck. Open question 6 (b) and (f) are struck and marked superseded by v0.7. SEARCH-064's "large (40rem)" is struck.
5. **Empty Decks state: fixed in OWN-008, AC 22 and Accounts and Sync 0.35.1** (Summary, SYNC-150 (i), AC 117, Open question 31 (a)). **But** SYNC-150 (i) and Open question 31 (a) list "the Decks empty state keeps its two buttons, Import deck and New deck" under "*Default, proposed*, not RJ's". OWN-008 and OWN-123 give the empty state's New deck to RJ (H-715, "Yes to all"), and L-011 requires a consumer spec to carry the owner's RJ source. Also, the Accounts and Sync `**Depends on:**` line pins `[[Your Decks Ownership View]] v0.41.1`, while its 0.35.1 entry says "Pin SPEC-005 0.41.2" and the Spec Index cell says 0.41.2. FAIL, L-001 and L-011, H-1203 (b) and (d).
6. **All-locked reason: reconciled.** SEARCH-069 (c), the host table's "Lines under the art" row, AC 25i and TRADE-011 / TRADE-012 (Trades 0.1.18) all put it as help on the art's bottom edge, with one line under the name.

### Lessons applied
- **L-001** (scripted: all live specs' joined `**Depends on**` blocks at top level, `pins:` lines, Spec Index cells, non-done board rows, prose "pinned at"; targets SPEC-014 0.7.1, SPEC-007 0.39.1, SPEC-016 0.2.14, SPEC-005 0.41.2, SPEC-010 0.35.1, SPEC-006 0.35, SPEC-017 0.1.7, SPEC-019 0.1.18):
  - Two stale pins: My Collection SPEC-014 v0.6 and Accounts and Sync SPEC-005 v0.41.1 (H-1203). Retry 1's scan missed the My Collection pin because it is in the `[[Card Search and Filters]] v0.6` form.
  - Every `pins:` line and the Spec Index are current. SPEC-008 is superseded and its old pins are history.
  - Open rows: H-1191's first sentence pins 0.7.1, and H-1199, H-1201 and H-1202 cite 0.7 as history of their own finding (NOTE). Blocked rows H-640, H-1031, H-1032, H-132, H-1130 and H-1194 carry old pins of these specs. They were already stale before this run, and their pins move when they are picked up (NOTE).
  - Prose: Trades' 0.1.18 entry says "Pin SPEC-014 0.7", while its Depends-on pins 0.7.1 (H-1203 (e)).
- **L-019** (scripted): every edited Depends-on block is balanced. Accounts and Sync 24/24, Wishlist 41/41, Trades 9/9, Physical Copies 31/31, Collection Import 12/12, Friends 6/6, Test Data 25/25, Your Decks 52/52.
- **L-011** on the new text: COLL-134 (c), the SPEC-014 Summary and Open question 6, TRADE-011 / TRADE-012, and the Spec Index cells match RJ's words. The Wishlist Open line and the Accounts and Sync empty-state label fail (H-1203).
- **L-003:** AC 25i quotes only the Sending picker's line ("`<a>` of `<o>` can be sent") for both pickers, while TRADE-012's Receiving picker reads "`<friend>` can send `<v>`". The host table row is the same (H-1203 (f)).
- **L-014:** SPEC-014 0.7.1's Impacts (Trades 0.1.18) is carried.
- **L-007:** SEARCH-064 is now named in a test title (the overlay test). Its sort is checked under the AC 25e / AC 25i titles.
- **L-021:** not in scope, because the H-1201 Accept moves no focus. Focus to Add 1 at 0 is checked in jsdom only (NOTE).
- **L-016, L-017, L-018, L-020:** not in scope.

### Notes
- The emulator e2e resizes to 390 with the picker already open, so it checks only that Remove 1 is there. It clicks Remove 1 with `force: true`. Retry 1 measured the 390 sheet layout in a real browser, and the overlay is the shared one.
- In My Collection, Wishlist and Your Decks Ownership View, the new patch entry sits below the entry it follows (0.39 above 0.39.1), against newest-first order. TRADE-012 lacks a period after "(… *default, proposed*)". Both are cosmetic and go in H-1203 (g).

### Acceptance by item
- **H-1201 PASS.** The AC 25i overlay in the trade pickers, Remove 1 lowering the line, the SEARCH-064 title, lint, unit and the trades emulator suite.
- **H-1191 PASS.** The retry 1 failure (the AC 25i overlay) is fixed. Everything else passed in retry 1, and the e2e and editor diff still pass.
- **H-1202 FAIL** (docs). Pins are not clean (L-001), and the Wishlist Open line and the Accounts and Sync label fail L-011.
- **H-1199 FAIL** (docs, retry 2). Its own pin change (My Collection to SPEC-014 0.7) never reached the Depends-on line. It is fixed under H-1203.

### Rows filed
- H-1203 (spec-writer, P1). `next_id` 1203 → 1204 (H-1203 to H-1209 unused in the brain and in git history).

## Retry 3
2026-12-10 · H-1199 H-1202 H-1203 · FAIL (H-1203 leftovers; H-1199 and H-1202 text PASS) · checks: L-001 (scripted, incl. `[[Name]] vX`), L-019 (scripted), L-011, L-003 · failures: H-1203 (a)-(d) fixed; (c)'s Summary half, (e), (f), (g) not done (H-1204)

### Checks
- **(a) My Collection Depends-on:** `[[Card Search and Filters]] v0.7.1` (was v0.6). Fixed.
- **(b) Accounts and Sync Depends-on:** `[[Your Decks Ownership View]] v0.41.2`. Fixed.
- **(c) Wishlist Open line:** now says the shared element, Wishlist spacing and 3 across are RJ's, deck editor excluded. Fixed. **But** the Summary's v0.2.13 bullet (line 24) still says "the same one ... the deck editor use" and "phone grid (now 3 across) ... all *default, proposed*", unmarked, while the v0.2.14 bullet right after says the opposite. FAIL, L-011, H-1204 (a).
- **(d) Empty Decks buttons:** SYNC-150 (i), Open question 31 (a), the line-26 Summary, AC 117 and the 5.1 entry credit Import deck and New deck to RJ's OWN-123 (H-715), and only "nothing replaces the Tournaments button" is the default. Fixed.
- **L-001 (scripted over all live specs' joined Depends-on and `pins:` blocks, both `[[Name]] vX` and `SPEC-NNN X` forms, Spec Index, non-done rows, prose "pinned at"):** every live pin of SPEC-014 0.7.1, SPEC-007 0.39.1, SPEC-016 0.2.14, SPEC-005 0.41.2, SPEC-010 0.35.1, SPEC-006 0.35, SPEC-017 0.1.7, SPEC-019 0.1.18 is current; the Index cells match. Older numbers found are changelog or pin-history text, superseded SPEC-008, or the rows' own findings (NOTE). Prose: Trades 0.1.17/0.1.18 entries say "Pin SPEC-014 0.7" (0.1.18's should say 0.7.1; H-1204 (b)). Blocked rows H-640, H-1031, H-1032, H-132, H-1130 and doing row H-1194 carry old pins already (NOTE, not touched by the diff).
- **L-019 (scripted):** no unbalanced `(` `)` or `[[` `]]` in any Depends-on or `pins:` block; Accounts and Sync 2/2 and My Collection 1/1 on the edited lines (0/0 before).
- **L-011 on new text:** Accounts and Sync and the Wishlist Open line quote only RJ's words and label the rest *default, proposed*. Only the Wishlist Summary bullet above fails.
- **L-003:** AC 25i and the host table still quote only "`<a>` of `<o>` can be sent"; no "can send" in the spec (H-1203 (f) not done; H-1204 (c)). TRADE-012 still lacks the period (H-1203 (g); H-1204 (d)). Changelog order is oldest-first at the foot of each spec and newest-first in the head list, consistent (no failure).

### Verdicts
- H-1199 PASS (docs; its pins and RJ labels are now correct).
- H-1202 PASS (a)-(e) as filed, except the Wishlist Summary bullet (H-1204 (a)).
- H-1203 FAIL: (c) Summary half, (e), (f), (g) not done.

### Rows filed
- H-1204 (spec-writer, P1). `next_id` 1204 -> 1205.
