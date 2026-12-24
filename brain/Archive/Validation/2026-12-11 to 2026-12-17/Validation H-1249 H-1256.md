---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1249 H-1256

2026-12-11 · H-1249 to H-1256 ([[Camera Card Scan]] SPEC-020 0.2.8, SPEC-015 0.7.1) · branch `loop/H-1102-scan-spike` at 6e330bb · **FAIL** (H-1251 fails; the other seven pass) · checks: V-008 to V-012, lessons L-001, L-002, L-007, L-011, L-019, L-020, L-023, L-024, Accept of each row.

**Failures**
- test-fail, H-1251: `motion.e2e.ts` expected 23 of 23, got 5 failures in the full run and 9 in a solo rerun. The new notice order also waits for plain "OK" notices. With `copies.service.ts` from 5d0a635 put back for one run (then restored): 23 of 23. Row H-1257.
- test-fail, flaky, not from this change: `dialog-history.spec.ts` AC 12 failed once; the full rerun passed. Row H-1258.
- spec-drift, H-1255: SCAN-101 has only "`<n>` results"; the app says "1 result" for one. Row H-1259.

**Results**
- Lint and build clean. Unit: first run 3490 of 3491, rerun 3491 of 3491, no `NG0` or unhandled errors.
- Full e2e: 352 passed, 1 skipped, 5 failed (all `motion.e2e.ts`). Emulator suite, run separately on Java 21: 9 of 9.
- H-1249: the e2e at 1440 and 390 holds one card through the pause and 15 s more: x1, one buzz, one chime.
- H-1250 (own Chrome probe, 390 and 1440): no horizontal overflow; at 390 both long names are cut with an ellipsis; no button is outside the screen.
- H-1252 (own probe, both widths): `elementFromPoint` at the centre of the pill and of the hint hits them; their text is white. Contrast was not measured as a ratio in the probe.
- H-1253 (own probe, both widths): "Back to printings" 147x44 and "Back" 64x48, distinct in Chrome's accessibility tree.
- H-1254: the two stale-picker unit tests pass. H-1255: every finding is marked fixed in the sweep note; the sign-out-in-another-tab test passes. The other findings were not each re-probed by hand. H-1256: ACs 21 and 32 to 38 have named tests, and they pass.
- Pins at 0.2.8 and 0.7.1 everywhere; all 60 MUST IDs and ACs 1 to 38 named in tests; the RJ quote script finds no mismatch, Q14 and Q15 included.

**Not tested:** a real phone camera (SCAN-102 to SCAN-104 ran on the fake camera only).

## Retry 2

2026-12-11 · H-1251, H-1257, H-1259 · `loop/H-1102-scan-spike` at 7ff051c (fix 89c42b6) · **PASS** · checks: V-008 to V-012, lessons L-001, L-002, L-011, L-019, L-020, L-023, L-024, Accept of each row · one P3 spec wording row filed (H-1264).

- Lint clean. Unit 3494 of 3494 on the first run, no `NG0` or unhandled errors. Build OK (to a scratch folder, `web/dist` not touched).
- Full e2e: 357 passed, 1 skipped, 0 failed; `motion.e2e.ts` 23 of 23, once at this commit (H-1257's Accept asks for twice; the coordinator asked for one full run). The spec file is unchanged. Emulator suite, run separately on Java 21: 9 of 9, including AC 38's add notice with Undo.
- The notice tests open real `MatSnackBar` notices (the old ones used a fake). Three temporary edits to `openAfterCommitNotice`, each reverted, were all caught: waiting behind any notice fails both H-1257 tests; not asking again fails the second-add test; never waiting fails the AC 38 and second-add tests.
- H-1259: SCAN-101 has "1 result" for one, as the app does; the Spec Index cell names ACs 35 to 38. Pin scan: no stale pin. Quote script: the only new quoted text since 6e330bb is "1 result"; the Spec Index quotes match RJ's words.
- spec-drift (P3, H-1264): COPY-094 says the wait ends when the add notice is "replaced"; the app also waits for a second add's notice.

**Not tested:** the second-add order in a real browser (unit tests only, animations off).
