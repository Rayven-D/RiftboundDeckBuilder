---
tags: [loop, validation]
item: H-1780
updated: 2026-12-25
---
# Validation H-1780

Spec first (this part to Retry 3), then the build ("Build").

**Verdict: FAIL** (three small spec gaps). Commit `eaeb10b4` (on `fc8caf73`) against `3b18aa3d`. Spec: [[Camera Card Scan]] 0.8.0.

## Checks
- Pre-check: PASS, 0 fail. WARNs are the missing board row and new ACs with no test title (expected, no code). Consumer [[TCGplayer Prices]] reread: nothing to change beyond the pin.
- RJ Q68 compared by script with the message in the brief: both halves unaltered. Q69 and Q70 are relayed by the orchestrator; no original was available to compare.
- RJ's part against default, proposed (L-011): consistent in the Summary, section T and Open question 51.
- Older rules and ACs: read against SCAN-167 to 171; one miss below.
- Feasibility against `web/src/app/shared/scan/` (read only): no blocker found.
- V-009 (links, pins): pass by pre-check. V-010: no statistics.
- V-008, L-027, unit, build, browser tests: SKIPPED (no code for this item).

## Failures
1. **Precision, SCAN-170 against SCAN-156.** Input: two soft frames over the held card during the 2 s, picture not moved. Expected: the spec says whether the 2 s stop, go on or restart. Actual: SCAN-156 ends the hold on them; SCAN-170 (a) to (d) does not cover it. SCAN-171 (e) settles only the count of three.
2. **Consistency, SCAN-117 (b).** Input: what counts as "added" for the strip's fall-back. Expected: SCAN-168's extra copy is in the list, as in SCAN-116 (a). Actual: "a lock, a choice, a search pick, a \"Scan anyway\" lock or a swap" only, against SCAN-168 (b) "a newly added card in every way".
3. **Testability, AC 189.** Input: "a still card on a stand under ... a torch", "40 same-card swaps with a hand ... on a stand and hand-held". Expected: says simulated camera or a real phone, and who runs it. Actual: neither; "before the build is accepted" cannot be judged.

## Notes (not failures)
- AC 182, first case: the list also reaches x3 if no third card is laid, so it does not show the third card was counted.
- SCAN-171 (e) cites a W3C draft for "no refocus event"; no research note or link backs it. RJ asked this question (Q69), and how precise detection is stays unmeasured.
- SCAN-171 (e) passes over soft frames while (d) relies on seeing the hand; a fast, blurred hand may go unseen. AC 189 should measure it.
- SCAN-120 (e) still says the card in view is not added again after Undo; SCAN-028's "by a read" sentence covers it.
- SCAN-100 keeps an old `sameCardStayMs` 2000 row ("the message stays 2 s") beside the new one; already stale before this change.
- [[Brief H-1229 Camera Scan]] still shows "Card already scanned." with "Scan anyway".
- For the builder: the message's "Pause" and the top bar button are both named "Pause scanning".

## Retry 1

**Verdict: PASS.** Commit `ab07a4ed`; only the three failures and what their fixes touch.

- Failure 1, fixed: SCAN-170 (c) says soft frames neither stop nor restart the 2 s, that no copy is added on one, and what happens when the 2 s end during the blur. AC 184 covers all three cases. Agrees with SCAN-156 and SCAN-171 (e).
- Failure 2, fixed: SCAN-117 (b) lists SCAN-168's extra copy.
- Failure 3, fixed: AC 189 names the simulated camera, run by the builder; a phone try is RJ's and only reported.
- The stale `sameCardStayMs` row is corrected. SCAN-171 (e) now links the W3C draft (not re-read by the validator).
- Pre-check: PASS, 0 fail (WARNs as before). Build, unit and browser tests: SKIPPED (spec only).
- Note: SCAN-168 (a) still says "added at once"; SCAN-170 (c) is the exception for a blur and SCAN-168 does not point to it.

## Retry 2

**Verdict: FAIL** (three gaps). Commits `3fc9dccc` and `4e5be31a`; only SCAN-172 and what it touches.

- Pre-check: PASS, 0 fail (WARNs as before). Build, unit and browser tests: SKIPPED (spec only).
- RJ Q71 to Q75 match the wording relayed by the coordinator. RJ's part and default, proposed are kept apart (SCAN-172 Source, Summary, section T, Open question 51 (a)).
- Arithmetic of ACs 190, 193 and 194 against SCAN-172 (c), worked by hand: correct (x4, x3, x1; foil rows x3 and x1, x2; x13, x1, x6; foil x3 and x3; top 6 from x93, giving x99).
- Scanning staying paused, the typed field, focus and 320 wide are specified. Agrees with SCAN-117, 126, 127, 160 to 163 and 169.

### Failures
1. **99 limit, SCAN-171 (a) against SCAN-167 (d).** Input: an unmarked row at 96, the card left in the box, so the third extra copy makes 99. Expected: the spec says whether scanning pauses and the dialog asks. Actual: the pause is tied to the moment SCAN-167's message "would show again", which at 99 it does not; SCAN-171 and 172 say nothing about it and AC 194 starts at x93. Read one way, the 3 copies stay with no question.
2. **Never without an answer, SCAN-172 (d) and AC 191.** Input: the dialog open, then a reload. Expected: copies are not added without the user's choice (ask again, or name the exception in Open question 51 for RJ). Actual: the kept list holds x4 and nothing asks again, under a clause saying copies are never added or discarded without a choice.
3. **Live region, SCAN-172 (c).** Input: Undo pressed on "Added `<n>` copies of `<name>`.". Expected: the line the live region says, as for a row's Undo (SCAN-091). Actual: none is specified and AC 193 checks none.

### Notes
- No AC checks that the tooltip covers neither the pill nor an Undo notice (SCAN-169 (c)), or that SCAN-169 (e)'s line follows the answer. At 320 wide the room beside the pill is small.
- SCAN-062, 092 and 126 (f) still describe Escape, Back, Close and Add as usual; SCAN-172 (d) is a narrower exception they do not point to.
- The question's wording while the number field is empty is not given.

## Retry 3

**Verdict: PASS.** Commit `bcfa1c0b`; only the fixes.

- 99, fixed: SCAN-171 (a) puts the pause before SCAN-167 (d). AC 194 covers x93, x96 and x97 before the run; the figures agree with SCAN-172 (b) and (c).
- Reload, settled: SCAN-172 (d) and Open question 51 (a) name it as the one case where the copies stay without an answer. It is default, proposed, so RJ can change it.
- Undo, fixed: SCAN-172 (c) gives the live line and AC 193 checks it.
- Earlier notes, fixed: the empty field (SCAN-172 (b)), the no-cover clause (AC 180), the line after the answer (AC 192).
- Pre-check: PASS, 0 fail (WARNs as before). Build, unit and browser tests: SKIPPED (spec only).
- Note: AC 191 does not check that the dialog stays closed after the reload.

## Build

**Verdict: FAIL**, on two missing test results. No fault was found in the code or the spec. Commit `0d64343f`, base `788e5475`, 2026-12-25. Read only: the validator ran no build, unit or browser test.

### Checks
- Pre-check: PASS, 0 fail (WARN: no board row here). ESLint on the changed files: `src` clean; 2 errors in e2e files on lines this change did not touch (`npm run lint` does not cover `e2e`).
- Traceability by script: all 109 MUST IDs of SPEC-020 and ACs 177 to 196 have a titled test. The new tests were read against their ACs: they assert what the ACs say.
- GitHub run 51737740358 (commit `58576848`, the same code), logs opened, reused: extra-h1780 67 passed and 6 skipped (AC 189's measurement), strip 91, stack 25 (one is its expected failure at 3 s a read), h1229 103, left 41, heat 21, foil 15, the other camera files green, sign-out 2, AC 85 20 of 20, ACs 109 and 110 80 of 80, lint, types and build green. Unit 4180 of 4181.
- This PC, reused: low-confidence-h1710 and misread-h1607, 4 of 4.
- AC 189: every figure in the spec matches the two logs (72 swaps for 2 = 35 + 37, 6 of them rough on a stand; 48 and 48; shadow 11 / 0 / 5; 1 in 22 s for the first run of 3).
- Constants (`extraCopyMs` 2000, `extraCopiesMax` 3, `resetTiles` 2) agree in the code, SCAN-100 and API Contracts. TCGplayer Prices reread: nothing to change beyond the pin.
- RJ's part (Q68 to Q76) is kept apart from default, proposed in the Summary, section T, the Source column, the AC headers and Open question 51.

### Failures
1. **AC 61 wrong-card batches (L-027).** Expected: `AC61_ALL=1`, `camera-scan-left -g "AC 61" --repeat-each=4`, twice, 168 runs. Actual: the log holds each of the 21 tests once (21 passed). The decider and the loop changed, so the batches are due.
2. **Unit run (V-008, L-002).** Expected: green, or green on a rerun. Actual: `decks-import-save.spec.ts` DECK-098 failed in both GitHub runs of this branch (`519ab938`, `0d64343f`). This change does not touch it, and it passed on three branches without the fix, so it is a timing fault; its fix `021c8543` is not on this branch.

### What was looked at hardest
- **Never without an answer:** only Add and Discard change the list. Escape, the backdrop and Back leave the dialog open (Back puts its history entry back at once, so a second quick Back can't reach the scanner either). The kept list is not saved meanwhile, so a reload brings the 3 copies back, as stated.
- **Movement and blur:** seen on every sharp look, in the countdown too, also while SCAN-150's limit makes the reads wait. Soft frames are skipped, and the sharp pictures on both sides are compared. No copy is added on a soft frame.
- **99:** timer, pause at exactly 99 and the dialog's top are right, foil rows included.
- **Foil and Undo:** each copy is followed by its row; Undo never goes below the count before the Add.
- **Focus, live region, 320 wide:** covered by passing tests; no screenshot was judged.
- **Back after a sign-out in another tab with the dialog open:** one press can do nothing. Two dialogs close at once and `dialog-history.ts` takes only the top one's history entry off. No requirement forbids it, nothing is lost, and any two stacked dialogs closed together do the same on `dev`. Not a failure.
- **Known limits:** Undo by counts, a reload losing a restored row, and a passing shadow are stated correctly.

### Notes
- low-confidence-h1710 (AC 170 at 390) fails on GitHub on two other branches too, in the same way (0.9 to 1.5 s against 2.5 s). It passed here on the PC.
- No test swaps **different** cards back to back with a shaking phone and the real 2 s: AC 61's swaps hold the timer off, AC 184 lays one card with a still phone.
- Open question 51 does not name the newer defaults: the two-row rule of SCAN-168 (a), Undo by counts, the dialog closing with the scanner, and a camera error under it. Its heading covers them in general.
- AC 189 does not say that SCAN-150's limit on moves was lifted for the measurement.
- API Contracts goes from 1.103 to 1.105; 1.104 is on another branch.
- The build warns that the initial bundle is 4 bytes over its 600 kB budget.

## Build, retry 1

**Verdict: PASS.** Commit `7a14b044`, base `3611c8a2`, 2026-12-25. Read only, as before. Judged: H-1780 and the merge resolution, not the merged branches' own work.

- **Both failures closed.** AC 61 with `AC61_ALL=1`, `--repeat-each=4`: two jobs, each 84 of 84 (all 21 tests, 4 times). Unit: 4570 of 4570, with the DECK-098 fix `021c8543` on the branch; no new `NG0` code or unhandled error.
- **Reused:** GitHub run 51744153988 on `aaa44e5b`, which is `7a14b044` plus three `.github` files (checked by diff). Logs opened: "AC 184, AC 154" 20 of 20, the 15 camera files 459 passed, 1 failed, 7 skipped (6 of them are AC 189's measurement), prices-h1513 15, sign-out 2, types, lint and build green. The initial bundle is within its budget again.
- **The one failure is not this change's:** low-confidence-h1710, AC 170 at 390 (1.04 s against 2.5 s), as on two other branches; it passed on this PC at `0d64343f`. It is row H-1779.
- **Scan code:** `web/src/app/shared/scan/`, the shared dialogs and `fake-camera.ts` are identical to `0d64343f`; only the strip e2e differs, by a shared helper that closes the notice (`dismissNotice`). So the review, the older runs and AC 189's figures still hold.
- **Merge:** compared by script, every line either side added to the four notes is in the merged text, apart from version numbers, pins and the remark that 0.7.1 is on another branch. The Spec Index row follows the other side's short form; the 0.8.0 history is in SPEC-020's changelog. API Contracts 1.103 to 1.110 are all listed, H-1780's as 1.110. Pre-check: PASS, 0 fail; its 4 WARNs belong to the merged branches.
- **The two spec points:** Open question 51 and AC 189 now say them, and both match the code and the test (`movesMax: 1000`).
- Not tested yet: different cards swapped with a shaking phone and the real 2 s, and the dead Back press (H-1755, H-1756).
