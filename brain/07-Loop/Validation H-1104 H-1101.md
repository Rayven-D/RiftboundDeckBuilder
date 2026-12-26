---
tags: [loop, validation]
date: 2026-12-25
board: [H-1104, H-1101]
verdict: PASS
---
# Validation H-1104 H-1101

## Try 1, at a7199c80 (base 693a428d): FAIL

Numbers below are as read. Since then, to stay clear of H-1829 in dev: SEARCH-074 is SEARCH-082, SPEC-014 ACs 28 to 33 are 29 to 34, and SPEC-007 AC 115 is AC 116.

Read-only check (no room on the PC for builds or tests). Behaviour and Accept hold on what was run: only the missing
copies are added and the deck is filled; the checklist only adds; each saves once with one Undo. Three spec
conformance points fail (rows H-1951 to H-1953).

### Checks run
- V-008, reused from the builder: lint, types, unit tests 5123 + 2 passed (eb46ab97, GitHub run 51881680213);
  production build with budgets (8b3240ff, run 51879968156). `git diff` shows only spec and browser test files since.
- Browser files, reused from the builder (733aa453, run 51880410112): 12 of 13 green, camera-scan-h1229 included.
  own-deck-h1104 10 of 11 (the known 320 px case below).
- V-010, V-011, V-012 on the changed files: no new statistics, SDK import, key or asset.
- Unit log scanned for NG0 codes (L-002): NG0956 comes from the new tile's `track c` (on purpose, one new tag per
  count; dev-mode warning only). NG0955 and NG0912 are not from changed files. No unhandled error.
- MUST IDs with no test title (L-007): none of the new ones (IMP-085, IMP-086, OWN-174 to OWN-177, SEARCH-074 to
  SEARCH-079). The older ones in SPEC-003, 005, 007, 014 and 015 were not touched by this change.
- Pre-check WARN (Collection Import line 863): accepted, the same notice text with that example's own counts.

### Failures
1. **spec-drift (L-014), H-1951.** Check: Camera Card Scan SCAN-001, SCAN-002, ACs 1 and 2 against the Add menu.
   Expected: the menu those requirements list. Actual: they list four pills (Paste, Import, Search for a card, Scan
   cards), three without a camera; the app and My Collection COLL-131 (a) have five and four. The builder changed
   camera-scan-h1229 to five pills, so that test no longer matches SCAN AC 1. API Contracts "Add menu" also says four
   or three.
2. **code-bug, H-1952.** Check: OWN-175 (c), tiles "in the missing list's order (OWN-051)". Input: card X as champion
   (1) and in main (2), 1 owned, card Y missing and listed before X in main. Expected: Y, then X. Actual: X, then Y
   (`ownDeckList` orders by the card's first counted entry, even when that entry is not short).
3. **spec-drift (L-036), H-1953.** Check: every guard matches a requirement. Input: in the checklist press Add, then
   close before the fill step appears, with a short deck. Actual: the copies are saved with no "Fill your decks?" step
   and no deck filled (the same if the plan changes after "Add and fill decks" and the checklist is already closed).
   Expected: a stated rule; IMP-081 (a) and (e) say the step shows before anything is written, and SEARCH-078 (d) only
   says the write finishes. The unit test is titled SEARCH-078 (d), which does not say this. The window is short.

### Open: 320 px with 200 % text
Add covers Cancel in the "I own this deck" review (own-deck-h1104, test 10). Known; the shared button rule (H-1842)
merges first. Rerun after dev is merged. Not a new row.

### Open: label checks never run
The `labelInside` checks added to own-deck-h1104 after eb46ab97 have never run. Run them with the rerun above.

### Open: pictures and speed on the PC
Pictures at 390 and 1440 (both Accept columns name these sizes; the browser tests pass there, with no screenshots).
SEARCH-079 (f): the spec's 100 ms with the CPU slowed 4 times; GitHub only proves 300 ms.

### Open: left until dev is merged
Spec versions, pins, Spec Index, changelog trimming, UI Index.

### Notes, not failures
- Checklist, Show list with every tile at 0: the disabled button reads "Add 1 copy" (the add search does the same; the
  "I own this deck" review reads "Add 0 copies").
- The review closed during a save, then a result of "changed" or "refused", shows "Decks changed. Try again." as a
  notice; OWN-176 (b) names only a failed write. Covered by H-1953.
- "Free copies go in too" can count a free copy of a card that is not in the card data, which the fill skips
  (`fillableCopies`, older behaviour).

### Measured on the PC, 2026-12-25, at 0726b44a (production build)
SEARCH-079 (f), 390 x 844, CPU slowed 4 times, three runs, limit 100 ms: longest scroll task 94, 50 and 0 ms; tap to
new count 51, 17 and 16 ms. All within the limit; the first run's scroll is close to it. 36 pictures taken at 390 and
1440 in both themes, kept outside the repo (real card art).

## Retry 1, at 6b4b5ee7 (base 37bab1bd): FAIL, text only

Read-only check of H-1104, H-1101 and H-1951 to H-1953. By reading, the code matches the specs and the three points of try 1
are fixed. What fails is wording in two specs (row H-1955); no app code needs to change for it. No build or test was run here.

### Try 1's failures
- **H-1951, met.** SCAN-001, SCAN-002, ACs 1 and 2 and API Contracts give the pills of COLL-131 (a): five, four without a camera.
- **H-1952, met by reading.** `ownDeckList` gives the deck's copies to its entries in zone order, as the missing list does, and
  places a card at its first short entry. The unit test has the deck of the row, with 1 copy and with 0.
- **H-1953, met by reading.** SEARCH-078 (d) and IMP-086 state both cases (closed before the step; plan changed after the
  press), OWN-176 (b) states the notice for changed and refused. The tests named for them assert that.

### Checks run (reading, git, scripts)
- Pre-check: PASS, 1 accepted WARN (Collection Import line 863).
- Merge: no conflict markers; no requirement ID lost or doubled by it; ACs 29 to 34 (SPEC-014) and 116 (SPEC-007) follow on
  from dev's; no old number left in specs, UI notes, services or tests for this run's items.
- Merged code against this run's: `railRows` with unresolved cards, the wishlist count-down over all ids of a printing, the kept
  guide draft, and the button rule of H-1842 (the least height comes from the same token `.own` sets). No disagreement found.
  Both writers of the view state keep `checklistSet`.
- a94726bf: the four icons match Material's `[matButtonIcon]` slot, and the shared rule in styles.scss gives the size and gap
  the removed rules gave. 1630e279: the hint uses the muted colour.
- L-007: every new MUST ID (IMP-085, IMP-086, OWN-174 to OWN-177, SEARCH-075 to SEARCH-079, SEARCH-082) is in a test title.

### Failure
1. **docs (L-001, L-011, L-014), H-1955.** Check: changelog claims, RJ's words and old strings.
   (a) SPEC-005's 0.54 changelog says OWN-153 names the new button or dialog. Actual: OWN-153 is unchanged and does not name it.
   (b) SPEC-005 section W says RJ's words settle "only two things", its changelog says "two picks", and Open question 47 sends
   the printing to an open question. Expected, as IMP-085 and its Open question: three things, with "3)a" (Printing not specified).
   (c) SPEC-020's Summary still calls Scan cards "a fourth action"; it is the fifth now (SCAN-001, COLL-131 (a)).

### Not proven yet, depends on the round on 43f10817
Types, lint, build and all units on the merged code; own-deck-h1104 (320 px with 200 % text, the label checks, the icons level with
their text); set-checklist-h1101, redesign-h788, wishlist, add-menu-h1106, camera-scan-h1229. HEAD differs from it only in `brain/`.

### Notes, not failures
- button-wrap-h1842 (from run 9) opens the Add menu and Deck detail at 200 % text and is not in that round. It has not run with
  the fifth pill.
- The title of the SPEC-020 AC 2 test in camera-scan-h1229 still says "four pills", and a comment in fake-camera.ts "three-pill";
  the checks themselves expect five.
- The 36 pictures are from before the icon and hint changes. The new browser test measures the icons of two of the four buttons
  (I own this deck, Copy missing list).

## Retry 2, at 88330ece (base 37bab1bd): PASS by reading, with open conditions

Only `brain/` changed since retry 1; `web/` is the same as at 43f10817. Nothing was built or run here but the pre-check (PASS,
the same accepted WARN).

- **H-1955, met.** SPEC-005's changelog names OWN-050, OWN-111, OWN-154 and OWN-161, exactly the older requirements that
  changed. Section W, Open question 47 and the changelog give RJ's three answers, as IMP-085. SPEC-020's Summary says "the fifth
  action", as SCAN-001, and its list of open questions names Scan cards; Open question 6 agrees and needed no change.
- The same mistakes were searched for in the six specs, API Contracts and the two briefs of this run: none left.
- H-1951 to H-1953 are as in retry 1.

### Results on 43f10817 (GitHub run 51888940462)
As the coordinator reported them; the saved output was not opened here. Green: types, lint, build, all unit tests;
own-deck-h1104 13 of 13 (320 px with 200 % text, the label checks and the icon tests); set-checklist-h1101 14 of 14;
wishlist 13 of 13. This closes try 1's open points on 320 px and on the label checks.

### Open conditions
The PASS holds only if the rest of that round is green too. No result yet: button-wrap-h1842, redesign-h788, add-menu-h1106,
camera-scan-h1229 and the other files still running.

### Note, not a failure
SPEC-005 quotes "3)a" in section W, but its own "RJ's words" list has only the other two answers; the quote with its question is
in SPEC-003.

### Open conditions met
The round on 43f10817 (GitHub run 51888940462) is green, 7 of 7 jobs: types, lint, build, 5246 unit tests, 241 browser tests in 12 files,
1 skipped on purpose (screenshots). button-wrap-h1842, redesign-h788, add-menu-h1106 and camera-scan-h1229 (103 of 103) included. The unit
log has no NG0 error from the files of this run (L-002). Added by board run 10, not by the validator.
