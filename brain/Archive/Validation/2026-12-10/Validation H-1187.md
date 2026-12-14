---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1187

2026-12-10 · H-1187 · **FAIL** · lint, build, unit, 7 e2e files (22 tests), production-build browser probe at 1440 and 390 · 1 failure

## Checks
- `npm run lint`: pass. `npm run build` (production): pass.
- Unit: 211 files, 3304 tests pass; no `NG0` lines (L-002).
- e2e `footer-riot-h1187`, `collection-scroll`, `list-scroll-back`, `decks-scroll-kept`, `fab-footer`, `tab-switch-top`, `cold-load`: 22 of 22 pass.
- `collection-scroll.e2e.ts` (+60 px): legitimate. With the old midpoint (base file) the test fails at `expect(id).toBeTruthy()` (no tile under the viewport centre), before any scroll-restore assertion; the restore assertions (`scrollSettled` equals `before` after Back and Escape) are unchanged. Not masking COLL-093.
- Real browser, production build served on a free port (stopped), 1440 and 390: `/` shows both full Riot paragraphs verbatim (match to the "Who we are" text of privacy-notice.md, markup aside); `/decks`, `/collection`, `/privacy` show only the short line (href `/privacy#who-we-are`), no horizontal overflow; deep load of `/decks` never shows the full text (MutationObserver, flash=false); no console errors; H-1106 pngs untouched.

## Failure
- AC 118 anchor landing: clicking the link on `/decks` lands on `/privacy#who-we-are` with the heading at viewport top 0 to 25 px (scrollY 182), under the 57 px sticky header, at 1440 and 390 (stable 50 ms to 2.5 s). Expected: heading below the header. `html` scroll-padding-top computes 64 px but the router anchor scroll ignores it. The e2e passes because it only asserts `box.y >= 0`. Filed as H-1189 (builder).

## Notes
- L-003: ACs 116, 118 and AC 13 have tests that name them (unit app.spec.ts, privacy-page.spec.ts, e2e footer-riot-h1187).
- Stray files left in `G:\` (tmp_unit.txt, scratch_cs.bak) created by this run; could not delete (safety check). Safe for RJ to remove.

## Retry 2
2026-12-10 · H-1187 + H-1189 · **PASS** · lint, production build, unit, 5 e2e files (14 tests), production-build probe at 1440 and 390 · 0 failures

- `npm run lint` and `npm run build` pass. Unit: 211 files, 3304 tests pass, zero `NG0` lines (L-002).
- e2e `footer-riot-h1187` (now asserts heading top >= header bottom), `collection-scroll`, `list-scroll-back`, `decks-scroll-kept`, `tab-switch-top`: 14 of 14 pass. `ViewportScroller.setOffset([0, 64])` does not disturb Back restoration on Collection and Decks or the tab-switch-to-top.
- Real browser, production build on a free port (stopped), 1440 and 390: clicking the short link from `/decks` and a direct load of `/privacy#who-we-are` both land with the heading top at 64 px, header bottom 57 px (fully visible, scrollY 118); no console or page errors.
- H-1106 pngs untouched (git status clean apart from the ignored stray files).
