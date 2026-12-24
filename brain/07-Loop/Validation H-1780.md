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
