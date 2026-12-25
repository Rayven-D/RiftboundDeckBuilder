---
tags: [loop, validation]
updated: 2026-12-24
---
# Validation H-1800

2026-12-24 · H-1800 ([[Test Draw]] SPEC-023 0.1.0; `claude/h-1800-test-draw-50e5ea` at e4af3620) · **FAIL** · L-001, L-002, L-003, L-007, L-011, L-014, L-036, L-037, V-008 to V-012 · 2 failures, both proof or wording; no wrong behaviour found

Reading-only pass: nothing was built or run on this PC. Test proof comes from the builder's GitHub Actions run 51726464011.

## Checks run
- **Reuse conditions:** met. The run is on ec6093fb; `git diff e4af3620 ec6093fb --stat` shows 3 `.github/` files only, and the working tree was clean at e4af3620. All 11 jobs succeeded and their logs were read.
- **Reused from the builder (e4af3620, tested as ec6093fb):** lint passes; build passes; unit 4,154 of 4,154 in 250 files (`test-draw.spec.ts` 7, `test-draw-dialog.spec.ts` 8); browser 397 passed, 0 failed, 1 skipped (`redesign-h788` screenshots); emulators 42 passed. `test-draw-h1800.e2e.ts`: 4 of 4 (Browser 7/8). The run leaves out `camera-scan-*` and `prices-h1513`; this change touches neither.
- **First download:** PASS. 600.08 kB raw against 599.99 kB on `dev` 788e5475 (run 51723127298): 0.09 kB more. Estimated transfer 147.50 kB against 147.63 kB.
- **L-002:** `NG0912` (`account-header.spec.ts`) and `NG0955` (`move-dialog.spec.ts`) in the unit log, both in files this change does not touch. None from the new code, no unhandled errors.
- **L-003, ACs 1 to 8:** each has a named test. ACs 1 to 7 assert what they say. AC 8 does not in full (H-1801).
- **L-007, MUST IDs:** every ID has a named test; DRAW-015 only inside the browser title's range "DRAW-010 to DRAW-016". Clauses with no assertion, read in the code only: the official image (DRAW-012; fixtures have no picture URL and the browser test blocks pictures), the button on locked and read-only decks (DRAW-010; it sits outside every condition), Back and the backdrop (DRAW-015; shared `AppDialog`).
- **L-036, the open guard:** it sits after the only `await`. `openDialogs.length > 0` also stops Test draw when another dialog opened while it loaded, which DRAW-016 does not say.
- **L-037:** the browser test measures at both named sizes (1440 x 900, 390 x 844).
- **Rules:** `test-draw.ts` matches Core 112, 114, 116 and 117.1 to 117.3, read today on the jeff425 mirror. The riftbound.gg page returned no mulligan text to a plain download, so its wording was not confirmed.
- **Card data:** a script over `data/cards.json` found a default-printing picture for every card and an energy for every unit, spell and gear.
- **V-009 to V-012, L-001:** pins (SPEC-001 0.8.0, SPEC-005 0.49, SPEC-006 0.40) match the live specs; CRLF kept in the 4 brain files; no statistics, host SDK or key in the diff.

## Failures
- **H-1801 | builder | traceability (L-003), AC 8:** expected: "draw, choose 2, no third, one mulligan, New draw, by pointer and by keyboard". Actual: the keyboard test in `web/e2e/test-draw-h1800.e2e.ts` chooses 1 card, then mulligans; it never chooses a second or tries a third.
- **H-1802 | spec-writer | docs (L-011, L-014):** expected: the *default, proposed* clauses named in an open question, and SPEC-005 agreeing with SPEC-023. Actual: SPEC-023's only open question is Riot's rules test; OWN-156 (b) still lists only source, legality and Rule check, and OWN-154 (c) does not list Test draw under Large.

## Not checked
- The look in both themes, 320 px wide, and a real screen reader: they need a browser run.

## Retry 2
2026-12-24 · H-1800, H-1801, H-1802 (SPEC-023 0.1.1, SPEC-005 0.49.1; 9fe56d95) · **FAIL** · H-1802 passes; H-1801 fails on one assertion, so H-1800 stays open · L-001, L-002, L-003, L-007, L-011, L-014, L-020, L-036, L-037 · no wrong behaviour found

Reading-only pass again: nothing was built or run on this PC. Logs, code and pictures were read.

### Checks run
- **Run 51732991065** (33caacfb = 9fe56d95 plus 3 `.github/` files): lint and build pass, 600.08 kB; `test-draw-h1800.e2e.ts` 4 of 4, no retries; unit 4,156 of 4,157. All new unit tests pass.
- **Reused from the builder (e4af3620, tested as ec6093fb, run 51726464011):** browser 397 passed, 0 failed, 1 skipped; emulators 42 passed. Since then only 3 test files and `brain/` notes changed; the one changed browser file was run again.
- **The unit failure is not from this change (L-002, L-020):** `decks-import-save.spec.ts:120` fails with the same message on scanner commit 519ab938, which has no Test draw code. The app code here is the same as at e4af3620, where all 4,154 passed, and the decks page doesn't use Test draw. Likely cause, from the code: the test waits for the dialog to close, then reads the deck count once, without waiting for it. The repeat runs L-020 asks for were not done (nothing may run here). Row H-1804.
- **H-1801, new unit tests:** the default-printing test would fail on the first or any other printing (DRAW-012). The locked and read-only setups are the same ones the lock tests use (DRAW-010). Both prove their clause.
- **H-1802, L-011, L-014:** Open question 2 names the defaults of DRAW-004 to DRAW-006 and DRAW-010 to DRAW-016 and matches the Source column and RJ's quoted words. OWN-154 (c), OWN-156 (b) and AC 80 name Test draw. DRAW-016 matches the guard in `open-test-draw.ts` (L-036).
- **Pre-check's CHECK line:** of the listed specs, besides Test Draw only Home Page names OWN-156, as a pointer; none repeats the changed text.
- **Pictures:** 3 of the 16 opened (chosen at 390 light and 1440 dark, page at 390 dark): layout, ring, check mark, texts and button place as specified; the energies match the cards.

### Failures
- **H-1803 | builder | traceability (L-003), AC 8, H-1801's Accept:** expected: the keyboard test proves a third card can't be chosen. Actual: it presses Space and then Enter on the third card and checks only after both. If the limit were broken, Space would choose the card and Enter would let it go, so the check would still pass (the toggle logic replayed in a small script, with and without the guard, ends in the same state). The pointer and unit tests do prove the limit.

### Not checked
- 320 px wide and a real screen reader.

## Retry 3
2026-12-24 · H-1800, H-1801, H-1803 (SPEC-023 0.1.1; 20805578) · **PASS** · L-002, L-003, L-020 · 0 failures

Reading-only pass: nothing was built or run on this PC. Logs, commits and the diff were read. Since 9fe56d95 only the keyboard test and this note changed.

- **H-1803, H-1801, AC 8:** the keyboard test now checks all four cards after Space and again after Enter. Replayed in a small script without the limit, the check after Space fails, as it should. Run 51734847871 (05dec400 = 20805578 plus 3 `.github/` files): `test-draw-h1800.e2e.ts` 4 of 4 at 1440 and 390, retries off.
- **Full unit run:** 4,157 of 4,157 in run 51734159272 (adb6e49d = 9fe56d95 plus 3 `.github/` files). It counts for 20805578: the only code change since is one browser test, which the unit run does not load. Same two known `NG0` codes as before, none from the new code.
- **The earlier unit failure (L-002, L-020):** the full rerun passed and `decks-import-save.spec.ts` alone passed 10 of 10, so it comes and goes. H-1804 was dropped: 021c8543 on `loop/combined-2026-12-24` makes the test wait for the count, which is the cause named in Retry 2. That commit's own message says it was not run yet.
- **Reused from the builder:** lint and build at 9fe56d95 (run 51732991065); other browser files 397 passed, 1 skipped, and emulators 42 passed at e4af3620 (run 51726464011). No app code changed since either.
- **Still open, not a failure of these items:** the pre-check's H-640 pin, until `dev` is merged in.
- **Not checked:** 320 px wide and a real screen reader.
