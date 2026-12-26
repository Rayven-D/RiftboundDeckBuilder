---
tags: [loop, validation]
date: 2026-12-25
board: [H-1104, H-1101]
verdict: FAIL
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
