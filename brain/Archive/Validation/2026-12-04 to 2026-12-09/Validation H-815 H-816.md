---
tags: [loop, validation]
updated: 2026-12-04
archived: true
archived_on: 2026-12-13
---
# Validation H-815 H-816

2026-12-04 · H-815 H-816 · FAIL · lessons L-001, L-003, L-004, L-008, L-009; V-009; AC 1 / AC 87 / three choices vs code; pins; line endings; leftovers grep · 1 failure

Checks that passed (run, not read): WISH-001 and AC 1 vs SYNC-150 (g), `account-menu.ts` (label `username ?? 'Account'`, aria `Account: {name}`), `app.scss` (28 px avatar, ellipsis) and `wishlist.e2e.ts` (no username, 320/360/390) and `redesign-h789.e2e.ts` (20-char name, ellipsis, 28 px); AC 87 point P (five fractions 0.5, 0.15, 0.3, 0.7, 0.85, 4 px margin, dry run, fails if none) vs `fade-click.e2e.ts` 132-133, 196-222; three choices (DRAG_PX 10, mousedown preventDefault on root, focus preventScroll) vs `scoped-transition.ts`; `clickable` / `.deck-bar` appear only as "removed" statements; Open question 34 open; no default written as RJ's; SPEC-005 0.34, SPEC-016 0.1.8 consistent in Spec Index and Current State; wikilinks resolve; no CRLF churn (files are LF in HEAD and now; diffs 30 +/26 - only intended lines).

Failures
- pins: SPEC-005 line 75 (Depends-on bullet) says the frontmatter `pins:` is the same list but cites SPEC-016 0.1.7; frontmatter says 0.1.8. Row H-819.

Notes
- Wishlist AC 1 says the long-name case "is not tested yet"; `redesign-h789.e2e.ts` (R-32) does test a 20-character name with ellipsis at 320 px (not 360 px, no "other four tabs" check). Wording only.
- Pin lag (L-004): Home Page, Physical Copies and Folders, Test Data pin SPEC-005 0.33; Home Page also SPEC-016 0.1.7. Text-only changes, no requirement cited changed.
- The "column is 72 px" at 360 px is 360/5 arithmetic, stated as such.

## Retry 1

2026-12-04 · H-815 H-816 · PASS · lessons L-001, L-003, L-004, L-009; V-009; whole diff re-read; pins, Given/Then, line endings · 0 failures

- Pins: SPEC-005 line 75 now cites SPEC-016 0.1.8 (frontmatter 0.1.8); Spec Index and Current State show SPEC-005 0.34 and SPEC-016 0.1.8; Wishlist Depends-on cites SPEC-005 v0.34. H-819 resolved, set to done.
- Wishlist AC 1 note now says the long name is only tested at 320 px (redesign-h789.e2e.ts), 360 px being H-818; matches the test.
- Line endings: all five edited files keep CRLF as in HEAD (CR counts equal line counts).
- Note: Home Page, Physical Copies and Folders, Test Data still pin SPEC-005 0.33 (text-only lag, L-004).
