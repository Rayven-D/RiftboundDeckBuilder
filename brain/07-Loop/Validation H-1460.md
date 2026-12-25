---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation H-1460

**Verdict: PASS on try 2 (H-1460, H-1823, H-1824), see Retry 1.** The first try failed on texts only.

Try 1: 2026-12-25 · H-1460 ([[Accounts and Sync]] SPEC-010 0.45, SYNC-161 (i); `loop/H-1460-H-1757-notices-and-scan-fix` at 4be632e5, base 5222a9dc) · **FAIL** · L-001, L-002, L-003, L-007, L-011, L-014, L-037 · 2 failures, both in notes; no wrong behaviour found. H-1757 on the same branch is not covered here.

Reading-only pass: nothing was built or run on this PC.

## Checks run
- **Accept:** met. At 390 the notice lies within the 56 px top bar on `/wishlist` (`notice-top-bar-h1460.e2e.ts`, 10 of 10) and `/friends/trades` (`trades-two-user.emu.ts`, bottom edge at most 56). ACs 137 to 139 pass and assert what they say.
- **Reused from the builder (0a1536c1, GitHub run 51798413745):** browser 475 passed, 0 failed, 1 skipped; emulators 45; unit 4,616 of 4,616; speed 2 of 2; types, lint, build pass; `prices-h1513` 15; `camera-scan-overlay-h1602` 22; fade AC 89 40 of 40. Logs read. Outside `brain/`, 0a1536c1 and 4be632e5 differ only in H-1757's four scanner files. Lint, build and unit were not rerun here.
- **Pending:** the final GitHub run 51799553935 on 4be632e5. The camera files other than `camera-scan-overlay-h1602` did not run on 0a1536c1; the global style change reaches the scan view, so a retry needs their result.
- **L-002:** `NG0912` and `NG0955` in the unit log, in files this change does not touch (as in [[Validation H-1800]]).
- **CSS (by reading):** the app's dialogs and sheets are Material dialogs; `mdc-dialog--open` is set with and without animation and removed as the close starts; a stacked dialog keeps it on the one below. The scan view rule has the same weight and comes later, so it wins. Above 40rem nothing changes.
- **AC 111 test:** not weakened. Width, left and height are still compared; only the expected top follows SYNC-161 (i).
- **RJ's words (L-011):** only "Yes that will work on phones" and "1 yes"; the rest is marked *default, proposed*, with Open question 45.
- **Pictures at 390, light and dark:** as described; in the sheet pictures Close stays free. They were taken before `dev` was merged in.

## Failures
1. **spec-drift** (H-1823): [[Your Decks Ownership View]] AC 45. Given a rename or delete at 375 px, it expects the notice "just below the sticky page header". SYNC-161 (i) and the build put it over the top bar. SPEC-005 was re-pinned to SPEC-010 0.45 with this text unchanged.
2. **docs** (H-1824): live UI notes still say every notice opens under the header at every width: [[Design Direction]] "Notices", [[Decks]] (notices bullet), [[Decks Components]] (notices bullet). [[Brief H-972 Notice Swipe]] section 4 and AC 2 say the phone notice has the same top with and without a dialog.

## Notes
- AC 137's two-line case lengthens the text in the page. At 640 the theme button is not covered, which the AC allows.
- A long friend's name could make the counter-offer notice two lines, reaching below the bar; SYNC-161 (i) (1) allows it.
- SYNC-161 (i) (3), the scan view's place, has a stylesheet text test only, no browser measurement.
- H-1822's "also fails with `dev` styles" is the builder's laptop result, not rerun.

## Retry 1
2026-12-25 · 4be632e5 plus uncommitted changes in `brain/` · **PASS** for H-1460, H-1823 and H-1824 · no new rows. Reading only: nothing was built or run on this PC. H-1757 is not covered here.

The first try failed on two texts only; no wrong behaviour was found, and no code changed for this retry.

| Item | Result |
|---|---|
| H-1823 | PASS. SPEC-005 AC 45 now gives each width SYNC-161's place: at 375 with no dialog open over the top bar, at 768 and 1280 just below the header. A search of the specs found none that still puts a phone notice with no dialog below the header. |
| H-1824 | PASS. [[Design Direction]], [[Decks]], [[Decks Components]] (both places) and [[Brief H-972 Notice Swipe]] (section 4, AC 2) agree with SYNC-161 (i) and each other. The same sentence is also fixed in [[Brief H-830 Friends and Trades]] and [[Brief H-733 Motion Fluidity]]. |
| H-1460 | PASS. The notice tests passed again: `notice-top-bar-h1460` 10 of 10 (ACs 137 to 139), and the emulator set with `/friends/trades`. The scan view, open after try 1, now has its results. |

**Reused from the builder (4be632e5, GitHub run 51799553935, no retries), logs opened:** browser 475 passed, 0 failed, 1 skipped; emulators 45; unit 4,622 of 4,622; speed 2 of 2; types, lint, build pass; `prices-h1513` 15; `camera-scan-overlay-h1602` 22; AC 61 batches 168 of 168. The tested copy differs from 4be632e5 only in `.github/`. Lint, build and unit were not rerun here. `NG0912` and `NG0955` as in try 1.

**The two failed jobs:**
- "New AC 118 on the old scanner": 5 of 5 failed, as intended (H-1757's proof).
- `camera-scan-low-confidence-h1710` AC 170 (390): picker after 861 ms, at least 2500 expected. Not from H-1460: the same test failed with 0.86 s at `dcff82f3`, which does not have the style rule ([[Validation H-1790 to H-1794]]). The rule only sets a notice's top margin, and the scan view's own later rule wins there. Row H-1779 has it.

**No version change for AC 45: accepted.** The rule changed in SPEC-010 0.45, which has the changelog line; AC 45 only follows it, and SPEC-005 already pins 0.45. Earlier wording fixes were also made without a new version.

**Notes (not failures):**
- Three dated records still describe the old place: [[Note H-1057 Info Notice on Navigation]] ("What happens now", 2026-12-09), [[Redesign Option B 2026-12-04]] (RP-05, "Skipped") and [[ADR-0011 Workspace Redesign]] (RP-05 waits for RJ). None is a rule to build from; a short "since H-1460, see SYNC-161 (i)" would help.
- `camera-scan-stack-h1600` shows one red mark in its log: its known limit at 3 s a read, marked as an expected failure in the test.
