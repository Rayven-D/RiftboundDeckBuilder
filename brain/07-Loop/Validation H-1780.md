---
tags: [loop, validation]
item: H-1780
updated: 2026-12-24
---
# Validation H-1780 (spec only)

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
