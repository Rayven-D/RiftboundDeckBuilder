---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1300

2026-12-09 · H-1300 · FAIL (one spec-pin row; build and behaviour PASS) · checks run: lint (clean), build (ok), unit 189 files / 2980 tests green with no NG0 or unhandled errors (L-002), e2e 234 passed / 1 skipped incl. the 4 sheet-height tests (AC 92: all tall sheets top 12 px, bottom 844; Delete deck and place sheet fit content; overflow scrolls inside; 1440 unchanged), L-003 and L-007 traceability (OWN-163 (a) to (g), AC 92, DECK-103, COLL-094 (k), COLL-114 each named in a `sheet-height`/`import-dialog` test title), L-001 scripted pin scan, L-019 parenthesis balance (balanced), L-011 (OWN-163 (a), (b) RJ, (c) to (g) default, proposed: consistent) · failures: Accounts and Sync still pins SPEC-005 at v0.36.3 (board H-1301).

Notes: 47 px notch is covered only by a unit test on the token (builder's note; accepted, Chromium cannot emulate the inset). Edit folder still fits its content (spec names only New folder).

## Retry 1

2026-12-09 · H-1300, H-1301 · FAIL (one new docs row; H-1300 and H-1301 Accept met) · checks run: L-001 scripted pin scan (wrapped Depends-on lines joined, top-level pins only, superseded SPEC-008 skipped) over every live spec for SPEC-005 0.37, SPEC-006 0.29, SPEC-007 0.29: 19 current pins in 8 specs, all at the bumped versions (Accounts and Sync now SPEC-005 0.37, SPEC-006 0.29, SPEC-007 0.29; Test Data 0.37 / 0.29 checked by hand); CRLF on `Accounts and Sync.md` (2084 lines, 0 bare LF) and on the board (76/76); L-019 parens: Depends-on block 42/42 (dev 41/41), edited line 16/15 as on dev 15/14 (the block wraps); tooling unit specs via `ng test --include src/tooling/**` 13 files / 104 tests green, 0 NG0 or unhandled errors (plain `npx vitest run src/tooling` cannot run them: no Angular globals) · failures:
- pins | L-001 | `Wishlist.md` Depends-on line 34: expected every statement of the current SPEC-005 pin to read 0.37; actual later clause "SPEC-005 (pinned at 0.36.3 above; ...)" while the pin above is 0.37 (already stale at 0.36.4 on dev) → H-1302 (spec-writer).

Notes: H-1301 marked done. The Accounts and Sync note jumps from v0.36.3 to v0.37 without naming 0.36.4 (a pin-history detail only; 0.36.4 is the PR #183 merge, no OWN id cited there). Card Search and Filters lists SPEC-007 in `depends_on` but has no Depends-on line (its convention), so no pin to check.

## Retry 2

2026-12-09 · H-1302 (closes H-1300) · PASS · checks run: (1) `Wishlist.md` line 34 now reads "SPEC-005 (pinned at 0.37 above; 0.37, H-1300: OWN-163 phone sheet height only, ...; 0.36.4 and 0.36.3 before; ...)", matching the line's own leading pin SPEC-005 0.37; (2) L-001 scripted scan of every live spec (Depends-on lines with wrapped lines joined, `pins:` frontmatter, every "pinned at X" phrase; superseded SPEC-008 skipped): the only "pinned at <version>" left in `02-Specs` is Wishlist's 0.37; every current SPEC-005 / SPEC-006 / SPEC-007 pin is 0.37 / 0.29 / 0.29 (Accounts and Sync, Friends and Visibility, Physical Copies and Folders, Wishlist, Trades, Home Page and Your Decks Ownership View `pins:`); the other versions the scan found are history clauses ("was", "0.36.4 and 0.36.3 before", "Pin check, H-807 (SPEC-005 0.29.1 to 0.32.5)"); no `0.36.x` stated as a current pin; (3) CRLF on `Wishlist.md`: 325 of 325 lines CRLF, 0 bare LF; board 77/77; (4) L-019 parens on the Wishlist Depends-on line: 60/60, same as HEAD and `origin/dev` (60/60). No failures.

Notes: H-1300 and H-1301 Accept were already met in retry 1; no code changed since. Outside this Accept (it names live specs): the Spec Index "Depends on research" cells still give older pins, e.g. SPEC-017's cell "`pins:` SPEC-004 0.8, SPEC-005 0.36.3, SPEC-006 0.28.1, SPEC-007 0.28.2" against Home Page's frontmatter 0.37 / 0.29 / 0.29, and SPEC-010, 013, 015, 016 and 018 cells at SPEC-005 0.36.3. They were already behind on `dev`, and the Index cells have lagged for a long time (the SPEC-005 row names SPEC-006 0.16.1). No row filed; the orchestrator can decide whether the Index cells need a spec-writer sweep.
