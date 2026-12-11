---
tags: [loop, validation]
updated: 2026-12-11
---
# Validation H-1221 H-1222 H-1223

Branch `loop/board-2026-12-11-1142`, uncommitted tree. Lessons applied: L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-023, L-024. Previous try: [[Validation H-1194 H-1218 H-1185 H-1220 H-1221]].

2026-12-11 · H-1221 · FAIL · lint, unit, full e2e, emulator suite, Chrome probes (Move dialog, Home captions, Trades rows) · nit 4 is not ruled out: the CAT-080 line it relies on is wrong in Chrome and Home's captions have no line (H-1226)
2026-12-11 · H-1222 · PASS · Chrome probe on the emulators, four row variants at 1440 and 390; unit TRADE-111 · none
2026-12-11 · H-1223 · FAIL · scripted pin scan, L-019 brackets, spec lines vs code and Chrome · stale pins of SPEC-005 0.43 / SPEC-010 0.37 (H-1225); CAT-080 claim false, OWN-160 1 px cause wrong (H-1226)

## Checks
- **V-008:** lint clean. Unit 216 files, 3339 tests pass; no `NG0`, nothing unhandled (L-002).
- **E2E (L-024):** full suite 321 passed, 1 skipped (20.8 min). Emulator suite 7 of 7.
- **H-1222 (L-023, L-024):** temporary two-user probe on the emulators (deleted afterwards). Rows checked: Waiting for you, Waiting for friends, History on both sides, each at 1440 and 390. `.name` has two children (`name-group`, `row-time`); time right edge to row content edge 0 px in all eight. History links read exactly "Bea..., You declined, just now, You get 1, You give 1" and "Ari..., Declined by Ari..., just now, You get 1, You give 1"; open rows' ARIA snapshot reads "..., New trade," / time "just now" / ", You get 1, You give 1". No `/\s,/` name anywhere in the AX tree.
- **H-1221:** nit 1: Chrome reads the Move To radio "Generated Binder, Here now" (1440, 390), as OWN-170 (c) now says. Nit 2: test title matches the order. Nit 3: see H-1222. Nit 5: From trigger gap 8 px at 390 with no ellipsis, 12 px at 1440. Nit 4: **fails** (below).
- **H-1223:** SYNC-084 line matches `statusParts` and the template (chip, then hidden ", ", then the second line; "Synced, 1 change not synced yet, <time>"). OWN-110 (f) matches `armJumpEnd`. OWN-160 (a) no-cap matches `captureAnchor`; the "1 px lower" is marked *default, proposed* and matches the build (measured 1.000 px at 1440 and 375), but the stated cause is wrong (below). All new clauses are *default, proposed*; none is labelled RJ (L-011). L-019: every edited Depends-on line is balanced and matches dev's count. The spec-writer had no shell; the scripted pin scan was run here.

## Failures
- **Pins (L-001), H-1225:** [[Accounts and Sync]] Depends-on line 113 still `[[Your Decks Ownership View]] v0.42` (its own 0.37 changelog says "Pins ... SPEC-005 0.43"); [[Physical Copies and Folders]] SPEC-005 v0.42, SPEC-010 v0.36; [[Trades]] and [[Wishlist]] SPEC-010 v0.36, while the [[Spec Index]] cells for SPEC-015, 016, 019 already say 0.43 / 0.37; board row H-1179 cites `[[Accounts and Sync]] 0.36`.
- **CAT-080 / nit 4, H-1226:** CAT-080 v0.10 says a screen reader and copy-paste read the mixed case. Chrome reads "RIFT BUILDER / TOURNAMENTS" (and DECKS, COLLECTION, WISHLIST, DECK HISTORY) at 1440 and 390, and the figcaption's innerText is upper case. [[Home Page]] has no line for its four captions.
- **OWN-160 (a) cause, H-1226:** the 1 px comes from the section bar sitting 1 px over the header (bar top 56, header bottom 57), not "the sticky bar's rounded height".

## Notes
- The e2e run rewrote four tracked `brain/07-Loop/H-1106-*.png` screenshots; restored with `git checkout`. Probe files deleted; the servers the runs started stopped with them.

## Retry 1
Covers H-1221 (try 4), H-1223 (try 2), H-1225, H-1226. Lessons applied: L-001, L-011, L-014, L-019, L-023. `web/` unchanged since the first run (no file under `web/src` newer than 13:21, this note was written 14:13; `git diff --stat -- web/` 4 files, +12 -4), so lint, unit and e2e were not rerun.

2026-12-11 · H-1221 · FAIL · Chrome caption probe (CDP AX tree, innerText) at 1440 and 390 · nit 4: Home's HOME-024 "Rift Builder / Tournaments" caption has no spec line (H-1227)
2026-12-11 · H-1223 · FAIL · scripted pin scan, L-019, spec lines vs Chrome · nit 4 line missing for HOME-024 (H-1227); OWN-110 (f), OWN-160 (a) and the other pins pass
2026-12-11 · H-1225 · FAIL · scripted pin scan (wrapped Depends-on joined, pins:, Index cells, open/blocked board rows) · Card Search and Filters 0.8 history entry rewritten to SPEC-005 0.43 (H-1228)
2026-12-11 · H-1226 · FAIL · Chrome probe on / and /tournaments at 1440 and 390; OWN-160 (a) vs `stickyOffset` · HOME-024 caption has no line; Home Summary says "four captions" (H-1227)

### Checks
- **Pins (L-001):** scripted scan of every live spec's `pins:` and Depends-on (wrapped lines joined) for SPEC-004, SPEC-005, SPEC-010, SPEC-017: every live consumer's current pin is SPEC-004 0.10.1, SPEC-005 0.43.1, SPEC-010 0.37 (Home Page pins all three). Only the superseded [[Shared Cards and Lock-in]] keeps old pins (frozen history). Spec Index rows show 0.10.1 / 0.43.1 / 0.1.9 / 0.37, and every Index Depends-on cell's current pin matches. Board rows H-1179 (0.37) and H-640 (0.43.1 OWN-120) moved; no open, todo or blocked row cites a current pin below these. Prose "pinned at" lines current. The "not cited here" claims hold (no consumer cites OWN-160 (a), OWN-110 (f) or CAT-080 by clause, except Home, which owns its own line).
- **Pin-only without a version bump:** acceptable. [[Validation Checks]] and L-001 require the pin to be current, not a bump; H-775 precedent; Accounts and Sync records it in a 0.37 pin-only changelog line and the others inline ("pin-only, H-1225/H-1226").
- **L-019:** every edited Depends-on and `pins:` line balanced, same count as `dev` (Accounts and Sync line 113 is +1 on both sides, paired with line 112). All new wikilinks resolve.
- **CAT-080 (H-1226):** template text is mixed case (`top-eight-example.ts`, `home-page.html`), `.panel-bar` has `text-transform: uppercase` (home-page.scss 302). Chrome (CDP `getFullAXTree`) computed names: "RIFT BUILDER / TOURNAMENTS" on `/tournaments` and on `/`, plus DECKS, COLLECTION, WISHLIST, DECK HISTORY on `/`, at 1440 and 390; `innerText` upper case, `textContent` mixed case. CAT-080 and HOME-020 to HOME-023 match.
- **OWN-160 (a):** the new cause matches `stickyOffset()` (header height + bar height) + LAND_GAP 12 + 2 = the 14 px line, and the measured bar top 56 / header bottom 57. *Default, proposed*; no RJ label (L-011).

### Failures
- **H-1227 (docs):** Home shows five captions; HOME-024's "Rift Builder / Tournaments" (Chrome name "RIFT BUILDER / TOURNAMENTS" at 1440 and 390) has no line, and the 0.1.9 Summary says "The four captions". Nit 4 asked for Home and Tournaments.
- **H-1228 (docs):** [[Card Search and Filters]] changelog 0.8 (H-1211) now says "Pins moved: [[Your Decks Ownership View]] 0.43"; on `dev` it said 0.42, which was true then. The rewrite is false as history and not current (0.43.1).

### Notes
- Playwright `ariaSnapshot()` reads these captions in mixed case ("Rift Builder / Decks, Example. ..."): it computes names itself and ignores `text-transform`. Chrome's own tree (CDP) reads upper case. For case questions read CDP, not `ariaSnapshot`.
- The probe file was deleted; the server it started stopped with it.
