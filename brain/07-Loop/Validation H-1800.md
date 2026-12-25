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
