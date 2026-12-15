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
- SPEC-010 0.42, SPEC-020 0.3.2, [[API Contracts]] 1.87: headers, changelogs, index and current pins agree (L-001, L-019, L-025). SPEC-010 AC 132 / Open question 40 / section S and SPEC-020 AC 80 / Open question 35 / section P are cited consistently.
- Text: every line of either parent missing from the merge is a renumber, a pin or version move, or joined into another line. Nothing lost.
- `validAccountUpdate` takes both fields, the create still takes only `lastSeenRelease`.
- Nits, not filed: SPEC-010's 0.39 changelog line still says "new section R" (now S; the 0.42 line explains it); API Contracts' "Marks per place" heading cites SPEC-019 0.1.22 (now 0.1.23).

## Judged
- **"$1.80":** as a bare text-format example it names no card and does not break the no-live-price rule (PRICE-051, the brief, ADR-0016 line 135). ADR-0016 line 98 names the Darius card with it, so it does (H-1545).
- **AC 30 without axe:** the e2e's computed contrast, focus ring, hit area and forced colours are a fair stand-in, at 390 only; the AC text should say so (H-1544 (f)).
- **AC 77 against AC 79, AC 76's order, SYNC-187 "debounced":** all three are real spec faults, the build is right (H-1544).

## Lessons used
L-003 / L-007 (hit), L-014 (hit), L-020 (base rerun), L-024 (hit: editor gap), L-030 (PNGs restored). Held: L-001, L-002, L-019, L-025, L-029, L-031 to L-033.
