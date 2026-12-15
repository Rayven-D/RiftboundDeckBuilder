---
tags: [loop, validation]
updated: 2026-12-15
---
# Validation H-1513 H-1514

Checked at HEAD 7847878b on `loop/board-2026-12-14-1656` (merge of origin/dev c87fba1c), emulators only.

2026-12-15 · H-1513 · **FAIL** · full Playwright, emulator suite, own browser and emulator probes, trace, spec check · H-1540 (own e2e fails), H-1541 (scan swap not read when the price read fails), H-1542 (rail tooltip), H-1543 (untested / unnamed IDs), H-1544 (spec text), H-1546 (editor gap)
2026-12-15 · H-1514 · **FAIL** · same · H-1540 (`mark-tiles-h1514.e2e.ts` fails at 1440 and 390), H-1543 (COLL-138, SPEC-007 AC 94 in no title)
2026-12-15 · H-1534 · **FAIL** · whole-tree grep, fixture header read, functions tests (147, run by the caller) · H-1545 (ADR-0016 line 98)
2026-12-15 · H-1535 · **PASS** · trace, unit tests · none
2026-12-15 · H-1536 · **PASS** · trace, unit tests, e2e at 1440 and 390 (with H-1540's seed fix in a scratch copy) · none of its own; its e2e cannot run green until H-1540
2026-12-15 · H-1537 · **PASS** · (a) to (d) stated, versions, pins, index · none; the tests its new ACs name are H-1543
2026-12-15 · merge of origin/dev · **FAIL** · versions, pins, lost text, citations, rules, scan e2e · H-1540, H-1541

## Checks run
- **By the caller on this tree, not repeated:** lint, both `tsc` configs, `ng test` 3,889, build (initial 599.82 kB), `test:rules` 132, `test:functions` 147.
- **Full `npx playwright test`** (579 tests, 1440 and 390): 562 passed, 1 skipped, 16 failed: 10 are H-1540, 4 are H-1541, `card-details-h1471.e2e.ts:306` is H-1538 (also 1 of 4 alone on origin/dev), `whats-new-h1507.e2e.ts:368` passed 4 of 4 alone (H-1547).
- **Reruns alone:** scan ACs 69, 70, 79, two runs each: HEAD 2 of 8 pass, origin/dev 8 of 8 pass (own worktree, own `npm ci`). `prices-h1513` and `mark-tiles-h1514` with the seed field added in a scratch copy: 13 of 13 pass.
- **`npm run e2e:emulators`** in a clean checkout: all 32 repo tests pass.
- **Own emulator probe:** signed-out Home shows the notice and Home and Tournaments send no Firestore request; a real read fills the rail ("$1.90"); the switch off removes every chip at once and writes only `showPrices`, `updatedAt`, `syncedAt`; it holds after a reload and on a second browser, which does not read the price document; on again needs no reload; no new read at 3 h, a new one at 25 h; `enabled: false` hides everything and leaves the switch; sign-out keeps only `riftPrices.tcgplayer`; rules accept `showPrices` + `lastSeenRelease` together and apart, and refuse a wrong type of either.
- **Own browser probe** (1440 dark and light, 1024 dark, 390 dark and light; invented prices): totals add up (Master $16.34, places $14.74 + $0.80 + $0.80 + $0.00), mark tile order and names, FOIL and PROMO colours, deck chip steps, names and announcements, "No Price Info" plain and not focusable, Wishlist total unchanged by a search, one tcgplayer.com link per card dialog and none elsewhere, no sideways scroll, no console errors.
- **Screens with no price document against origin/dev** (7 screens, 1440 dark and 390 light): 12 identical, Wishlist 2 pixels apart, editor at 1440 20 px taller (H-1546).

## Merge
- SPEC-010 0.42, SPEC-020 0.3.2, [[API Contracts]] 1.87: headers, changelogs, index and current pins agree (L-001, L-019, L-025). SPEC-010 AC 132 / Open question 40 / section S and SPEC-020 AC 140 / Open question 40 / section P are cited consistently.
- Text: every line of either parent missing from the merge is a renumber, a pin or version move, or joined into another line. Nothing lost.
- `validAccountUpdate` takes both fields, the create still takes only `lastSeenRelease`.
- Nits, not filed: SPEC-010's 0.39 changelog line still says "new section R" (now S; the 0.42 line explains it); API Contracts' "Marks per place" heading cites SPEC-019 0.1.22 (now 0.1.23).

## Judged
- **"$1.80":** as a bare text-format example it names no card and does not break the no-live-price rule (PRICE-051, the brief, ADR-0016 line 135). ADR-0016 line 98 names the Darius card with it, so it does (H-1545).
- **AC 30 without axe:** the e2e's computed contrast, focus ring, hit area and forced colours are a fair stand-in, at 390 only; the AC text should say so (H-1544 (f)).
- **AC 77 against AC 79, AC 76's order, SYNC-187 "debounced":** all three are real spec faults, the build is right (H-1544).

## Lessons used
L-003 / L-007 (hit), L-014 (hit), L-020 (base rerun), L-024 (hit: editor gap), L-030 (PNGs restored). Held: L-001, L-002, L-019, L-025, L-029, L-031 to L-033.

## Retry 1
Checked at HEAD 162a01cd (fixes 2b9e8f1a, 162a01cd), emulators only.

2026-12-15 · H-1513 · **FAIL** · all suites, own probes of the price read on the scan screen, comparison with origin/dev · H-1548 (price chips on the scan screen against SCAN-108 (g))
2026-12-15 · H-1514, H-1534, H-1540, H-1541, H-1542, H-1543, H-1544, H-1545, H-1546 · **PASS** · same · none

**Checks run**
- Lint clean, both `tsc` configs clean, `ng test` 3,896 (no `NG0`, no unhandled error), build (initial 599.82 kB), `test:rules` 137, `test:functions` 151, `e2e:emulators` 32.
- **Full `npx playwright test`** (591): 588 passed, 1 skipped, 2 failed. `card-details-h1471.e2e.ts:306` (390) is H-1538; `card-sheet.e2e.ts:208` measured a button at 43.9 px, 44 expected (H-1550). Both pass 4 of 4 alone, on HEAD and on origin/dev c87fba1c: load flakes.
- **H-1540:** both files pass in the full run; every e2e seed with its own sync log now carries `lastSeenRelease`.
- **H-1541:** the four scan tests pass 4 of 4 alone (16 of 16) and in the full run, as do the 8 new guide box tests.
- **H-1543:** scripted title search (5,291 titles): all 48 PRICE MUST IDs and every ID the row lists are named; the AC 131 and AC 29 tests exist under the specs' names.
- **H-1544:** (a) to (f) each read one way; pins and index clean for SPEC-003 0.36, SPEC-006 0.39, SPEC-010 0.43, SPEC-021 0.2.1 (only changelog and history lines keep old versions).
- **H-1534, H-1545:** no Darius line with 1.8 / $1.80 outside research notes, history and the rows that report it.
- **H-1546:** without prices the editor panel, page heights and rail match origin/dev on 5 pages at 1440 dark and 390 light (screenshots differ by at most 47 faint pixels).

**The builder's three defaults (H-1541)**, measured in a scratch copy, twice each
1. *Reload, or switching prices off and on, skips the 5-minute wait:* stated by no requirement, contradicts none (PRICE-081 needs no reload). The wait itself does contradict SCAN-108 (g), "read once when the screen opens if it is not cached": after a failed read on Collection, opening the scanner with the connection back made 0 reads and showed no chip. **Failure, H-1548 (b).**
2. *Prices that arrive after the scanner opened without room show next time:* contradicts SCAN-108 (g), "a card read before it arrives gets its chip when it does". With a cached document older than 24 h that is empty or `enabled: false`, and the new one arriving after the scanner is ready: prices on, 0 chips in the card view and the list, no attribution. **Failure, H-1548 (a).**
3. *The reserved room stays after a first read fails:* the card view slot stays 96 px, each row keeps 32 px and the list foot 70 px, all empty. H-1541's Accept needs that during a countdown; no requirement says for how long, and PRICE-101 says "nothing else changes". **Note**, to be stated with H-1548.

**Swap with the list open (390):** pre-existing. A locks, B is swapped in 0.4 s later: B is not read within 12 s, 2 of 2 on HEAD and 2 of 2 on origin/dev; after 1.9 s, or with the list closed, it is read on both. Row H-1549.

**Lessons used:** L-020 (base rerun), L-024 (comparison), L-030 (PNGs restored). Held: L-001, L-002, L-003, L-007, L-014, L-019, L-029. L-027 not in scope: the lock and loop files did not change.

## Retry 2
Checked at HEAD 54eb1801 (specs f1ce80ec, code 54eb1801), fake camera and a held price read, 390 dark. SPEC-020 0.3.4 and SPEC-021 0.2.3 (another session, during this run) were not judged.

2026-12-15 · H-1513 · **FAIL** · named e2e files, unit, own probes, mutations, spec check · H-1584 (SCAN-108 (h) / AC 141 (d) against the build); every other check passes
2026-12-15 · H-1548 · **FAIL** · spec check, own probes · H-1584 (a difference between spec and build with no row)
2026-12-15 · H-1549 · **FAIL** · spec check, timing probe · H-1585 (SCAN-140 (b) against SCAN-112 (b), (c))
2026-12-15 · H-1551 · **PASS** · unit, e2e, own probes, mutations · none (documentation row H-1586)

**Checks run**
- Lint clean, both `tsc` configs clean, `ng test` 3,901 of 3,901 (239 files; no `NG0`, no unhandled error), build (initial 599.82 kB).
- **Playwright, 17 files** (all `camera-scan*`, `prices-h1513`, `mark-tiles-h1514`, `collection-*`, `wishlist*`, `import-marks-h1168`): 251 run, 250 passed, 1 failed. `collection-scroll.e2e.ts:23` (H-173, one value 1, expected 0) passes 4 of 4 alone: load flake, file not touched by the diff.
- Not tested here: full Playwright suite, `test:rules`, `test:functions`, `e2e:emulators`, 1440 and light theme for the changed cases.
- Pins, index and brackets for SPEC-020 0.3.3 and SPEC-021 0.2.2: clean. Every new clause is marked *default, proposed*, with Open questions 40, 41 and 28.

**Retry 1's two probes**
- Read failed on Collection, scanner opened at once: exactly 1 read; card read before the document shows no chip, then "$5.57" in the card view and the row; box unmoved.
- Late document, no room (cached document empty, and `enabled: false`): 0 chips, no attribution, `--slot-h` stays 64 px, the box has 1 place over 1 s; opened again, both chips show.

**H-1541's guard is not weaker.** "A read starts" now fails the opening read first, so its room is reserved; the no-room case moved to the new AC 81 (c) test. In a scratch copy, removing the kept room fails 8 of 12 tests, and removing the 5-minute wait fails 4 of 12.

**AC 81 (e), "20 cards": pass.** The unit test asks 30 times up to 1 ms before 5 minutes (1 read), then at 5 minutes (2); the e2e checks real chips. Own probe: 20 rows shown after a failed read plus 6 more scans made 1 read.

**Failures**
- **H-1584:** SCAN-108 (h) says the room is "kept until it closes" and the empty room "stays until the scanner closes" (AC 141 (d), PRICE-101). The build decides again each time the scanner becomes ready. After the page is hidden and shown (SCAN-017; also what a press on a price chip does), scanner never closed: the empty room goes (`--slot-h` 96 to 64 px, box top 118 to 171); and late prices with no room appear (0 to 1 chip, box top 171 to 118). The same code path runs after Try again, a camera change and the import review's way back (from the code, not run). No scan is lost: the guide box is not shown while the camera restarts, so the text is the likely fix.
- **H-1585:** SCAN-140 (b) adds the card "at once ... no countdown is left to wait for". In its own main case (A's new row moves the box) the box moves as the 3.5 s countdown starts, so about 2 s are left when the 1.5 s is over (measured). SCAN-112 (b), (c) hold such a lock until the countdown ends. SCAN-110 still says "the one exception" is the name check.

**Lessons used:** L-034 and L-032 (H-1584, H-1585), L-033 (H-1586). Held: L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020, L-030.
