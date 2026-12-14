---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1123 H-1125

2026-12-10 · H-1123, H-1125 · PASS · checks run: `npm test` (198 files, 3120 tests, 0 NG0 / unhandled / todo lines in the output), `npm run lint` clean, emulator e2e `trades-two-user.emu.ts` with `--repeat-each=2` (2 of 2 pass, includes the AC 25 chip block at 1440 and 390), screenshots `h1125-chip-1440.png` and `h1125-chip-390.png` read (outlined chip after the name at 1440; muted second line with `swap_horiz` at 390), L-002, L-003, L-007 (AC 25 and TRADE-111 titled in unit specs and e2e), L-017 (no-chip rows C and D asserted in unit; chip absent after decline asserted in unit), L-021 (no focus move in the Accept, SKIPPED as out of scope) · failures: none

## H-1123
- `it.todo` at old line 122 is gone (grep for `it.todo` in the file: none); the kept test title now begins "AC 33 / IMP-068 (c)". Suite green.

## H-1125
- AC 25 unit tests: one trade, chip on B only, name "Trade waiting for you from Zoë", link `/friends/trades/t1`; two trades link `/friends/trades?with=uB` and read "2 trades waiting for you"; declining both removes it; chip stops the row click.
- TRADE-111 unit tests: `?with=` lists only that friend's trades in each group with "Showing trades with {name}" and **Show all trades**; empty group left out; "No trades with {friend}."; unknown uid and no param show the unfiltered tab.
- e2e covers the chip at both widths (href, icon, outline vs muted); decline-removes-chip is unit only (jsdom), not in the browser.
- NOTE: on phones the chip link is about one text line tall (no min-height); brief §4.1 asks for a muted second line, so left as built. Not filed.

## H-132 finding (not part of verdict)
- Confirmed: no CAT-070/074 controls (Tournaments is the CAT-080 placeholder); COLL-074 withdrawn (test "AC 31 / SPEC-007 COLL-074 withdrawn" in `gated-pages.spec.ts`); AC 46 and AC 31 gate tests present and green in the full run. AC 45 is titled at lines 415 and 502 and green.
