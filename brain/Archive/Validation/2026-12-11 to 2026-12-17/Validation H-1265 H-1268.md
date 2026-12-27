---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1265 H-1268

2026-12-12 · H-1265, H-1266, H-1267, H-1268 ([[Camera Card Scan]] SPEC-020 0.2.9) · `loop/H-1102-scan-spike` at d14b6eb, origin/dev merged in · **PASS** (all four) · checks: V-008 to V-012, lessons L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020, L-023, L-024, L-025, Accept of each row · two text-only rows filed (H-1269, H-1270).

**Failures (docs, not blocking the build)**
- pins: the [[Spec Index]] gives SPEC-010 as 0.36.1; the spec is 0.36.2. Row H-1269.
- docs: the SPEC-020 Summary leaves out Q17, Open question 29 and the Add another defaults; "the user can select the camera" is in quotation marks as RJ's words but is a paraphrase; four as-built defaults are not listed in the Open question they cite. Row H-1269.
- docs: [[API Contracts]] changed after v1.72 without a new version or changelog entry. Row H-1270.

**Runs on d14b6eb**
- Lint clean, build OK.
- **Full e2e: 424 passed, 1 skipped, 0 failed (29.9 min).** This is the first complete run on the merged code. H-1241's flaky test passed.
- Unit: first run 3522 of 3523; the failure was the known flaky H-1258 (`dialog-history.spec.ts` AC 12, `history.length` expected 7, got 6). Full rerun: 3523 of 3523. No `NG0` or unhandled errors.
- Emulator suite, run alone on Java 21: 9 of 9.

**Read and checked**
- ACs 39 to 56 and the changed AC 18: each has a named test, and the test bodies assert the clauses. All 63 MUST IDs and ACs 1 to 56 are named in test titles (scripted).
- Camera streams: only `openSteady` calls `getUserMedia`. Every stream it returns becomes the screen's open one or is stopped on arrival. Close, sign-out, the review, hiding, `pagehide`, a switch, an error and a late arrival all stop it.
- Privacy notice: the five text blocks of [[Privacy Notice Draft]] 0.9 are in the app file word for word. `check:privacy-release` was not run; it fails until release prep.
- Pins: no stale Depends-on or `pins:` entry. Depends-on brackets balance. Q16 to Q18 match RJ's table wherever they are quoted, apart from the paraphrase above.
- Since 7d85a71: only tests, brain notes and `scan-screen.scss` changed. The old and new styles give the same computed values for every element and its `::before` and `::after`: 102 snapshots, 0 differences (390 and 1440, dark and light; loading, ready, list, torch on, card strip, Add another, menu, error, and focus on each control). With the component styles removed the same check finds over 160,000 differences, so it does detect changes.
- Chrome accessibility tree at 390 and 1440: "Choose camera" (menu, expanded state), "Camera 0" (checked), "Camera 2", "Add another copy of Jinx, Demolitionist, OGN-030a/298 Alt Art", and at 99 disabled with the limit text as its description. "Camera 2 didn't open. Still using Camera 0." shows and is announced.

**RJ's phone (S24+, build 7d85a71):** "It works beautifully", after being asked to try the light, leaving the page, two tabs and Add another. Picking another camera (Accept of H-1266 and H-1267) was not on that list, so his words cover it only in general.

**Not tested:** any iPhone; hover and forced-colors styles in the style comparison.
