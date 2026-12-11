---
tags: [loop, validation]
date: 2026-12-11
board: H-1205, H-1206, H-1207, H-1208, H-1210, H-1211, H-1212
---
# Validation H-1205 to H-1212 (no `#`, no middle dot)

Branch `loop/board-2026-12-11-no-dot` (5296437) against `origin/dev` (fde0295). Try 1 of H-1205 / H-1206 is [[Validation H-1205]]. Built from [[Brief No Middle Dot]] and [[My Collection]] 0.40.

2026-12-11 · H-1205 · PASS · L-001, L-011, L-019, COLL-004 text · none
2026-12-11 · H-1206 · PASS · lint, unit, grep for `#` before a number, COLL-004 test titles · none
2026-12-11 · H-1207 · PASS · `card-dialog-printing.spec.ts` (4 tests, AC 88 renders `CardDialog`), lint, unit · none
2026-12-11 · H-1208 · FAIL · L-011, L-001 · SPEC-001 AC 20 example "Origins (OGN) 012" has no set size, but COLL-004 has "066a/298" (RJ "leave it there") and the build shows it; SPEC-001 0.6.9 calls the own-line rarity *default, proposed* while SPEC-007 0.40 and the Spec Index credit RJ ("Yes, keep it") (H-1216)
2026-12-11 · H-1210 · FAIL · inventory grep including `*.md` · the brief misses `web/src/app/core/privacy/privacy-notice.md:3` "Effective 2026-11-25 · Last updated 2026-12-10", shown on /privacy (H-1213)
2026-12-11 · H-1211 · FAIL · grep of quoted `·` strings in live specs, L-001 board scan · [[Privacy Notice Draft]] line 100 still has "Effective … · Last updated …" (H-1214); todo row H-1179 still pins [[Accounts and Sync]] 0.35.1, which is now 0.36 (H-1214)
2026-12-11 · H-1212 · FAIL · lint, unit, full e2e, flaky reruns, browser probe, contrast, L-007 · `·` still shown on /privacy (H-1215); COLL-113 and the changed SPEC-005 ACs 36, 38, 40, SPEC-007 AC 56 and SPEC-010 AC 41 have no test titled with them (H-1217)
2026-12-11 · (pre-existing) · test-fail · L-020 · `deck-detail-section-bar.e2e.ts:83` "phone 375 … keeps it current" fails 1 of 4 and 1 of 12 on HEAD, and 2 of 12 on `origin/dev` (H-1218)

## Checks run
- **V-008:** lint passes. Unit: 215 files, 3329 tests pass, with no `NG0` and nothing unhandled (L-002). Full e2e on 4374: 299 pass, 1 skipped (16.2 min).
- **L-020 (the four tests the builder called flaky):** I reran deck-detail section bar, motion-p3 Show more, redesign-h788 OWN-159 (dialog title font) and wishlist H-1050 with `--repeat-each=4`. 55 of 56 passed. The failure was the section bar at **375**, not 1440: "wheel: expected sideboard, got runes". Isolated ×6 on HEAD it failed 1 of 12. Isolated ×6 in a clean `origin/dev` worktree with its own `npm ci`, it failed 2 of 12 ("wheel" and "keyboard"). So the failure is pre-existing, and it is filed as H-1218. The other three never failed. The base worktree is removed and no server is left running.
- **Strings:** `grep "·"` over `web/src/app` (`ts`, `html`, `scss`), outside `*.spec.ts`, finds HTML, TS and SCSS comments only. There are no `·` or `&middot;` escapes. **But** `core/privacy/privacy-notice.md:3`, which is bundled and rendered on /privacy, has "Effective 2026-11-25 · Last updated 2026-12-10". The browser probe confirms it shows on /privacy. Every other page probed (/, /decks, /wishlist, /friends/trades, /changelog, /collection, deck detail) shows no `·`.
- **Tab titles (browser):** "Collection | Rift Builder", "Generated Open | Rift Builder", "Privacy notice | Rift Builder", "What's new | Rift Builder". The §3 parsers now use `titleParts` / `TITLE_SEP`, and `labelParts` returns separate fields.
- **Accessibility snapshot (browser, Large test set):**
  - Deck detail at 390, both themes: `heading "Missing , 11 copies"`.
  - Select bar at 1440, both themes: `status: 3 cards selected , 5 copies`. Its textContent is "3 cards selected, 5 copies".
  - Card dialog row: `link "Generated Open"` followed by the text ", Needs 1 more".
  - All three are the Accept strings, apart from a space before the comma that the tree adds and the capital "N". They are read the same aloud. This is noted, not failed.
- **Chip contrast:**
  - Measured in the browser by compositing the 8 % tint: dark 5.87 on bg and 5.24 on surface and dialog; light 5.09 on bg and 5.45 on surface and dialog.
  - Computed from the tokens: raised is 4.58 dark and 4.64 light.
  - All are at least 4.5:1. Forced colours sets a `CanvasText` border.
- **L-001:** the scripted scan of every live spec's Depends-on (wrapped lines joined) and `pins:` finds every bumped spec at its current version. Older versions appear only as history. The Spec Index version cells match: SPEC-001 0.6.9, 003 0.30, 004 0.9, 005 0.42, 006 0.36, 007 0.40, 008 0.9.1, 010 0.36, 012 0.1.7, 014 0.8, 015 0.7, 016 0.2.15, 017 0.1.8, 018 0.2.6, 019 0.1.19. One open board row is stale: H-1179 (todo) still cites "[[Accounts and Sync]] 0.35.1 SYNC-104 (e)". H-1206, H-1207 and H-1208 cite 0.39.2 as the version that added the line, which is history.
- **L-019:** all 12 edited Depends-on and `pins:` lines are balanced.
- **L-011:**
  - My Collection COLL-004, COLL-103 (c), AC 88, Q27, the Summary and the Spec Index cell all carry RJ's "Yes, keep it" and "leave it there". The example strings stay *default, proposed*.
  - The Brief, Design Direction and specs credit RJ only with his quoted words. Every mapping is labelled *default, proposed*, so nothing is over-claimed.
  - Card Data Model 0.6.9 (Summary, changelog, AC 20) still says "the line's style is *default, proposed*" and has no set size. That is H-1216.
- **L-003 / L-007 (titles of `it(` / `test(` / `describe(`):**
  - Every ID in H-1212's list has a titled test except **COLL-113** (0 titles). Its tab title is checked only inside "H-723 desktop 1440" in `collection-places.e2e.ts`.
  - These changed ACs have no title: **SPEC-005 AC 36, 38, 40**, **SPEC-007 AC 56** and **SPEC-010 AC 41**.
  - AC 88 is named twice in `card-dialog-printing.spec.ts`.
- **L-014:** every spec in brief §5 was bumped. **L-017:** chips screenshotted at 1440 and 390 in both themes, including the "1 card" and "1 available" zone chips (scratchpad only). L-016, L-018 and L-021 are out of scope.
- **V-009:** all wikilinks in the 26 changed notes resolve. **V-010, V-011, V-012:** no metagame strings, no Firebase imports and no `RGAPI-` in the diff. No dependency added.

## Notes (not failures)
- [[Brief H-698 Card Dialog Mobile]] line 74 is a wireframe that still shows "Preview (SGP) · #007a". It belongs to a built brief and is history, and [[Design Direction]] says its no-dot section wins. **Not blocking.**
- The AC 88 test injects the string "Origins (OGN) 042" rather than AC 88's "042/298". It checks the DOM layout, not the set size.
- Stale comments still show the dot: `deck-detail.ts:427` "<deck name> · Rift Builder" and `trade-detail.ts:388` "2 × Ion Arc · OGN-012". Comments are excluded from the Accept.
- The H-1212 Accept on the board reads "… CSS `content`), code comments, `*.spec.ts` and the trade test harness". The word "except" is missing, so it reads as if comments must change too. The caller's copy has "except". I judged it with "except".
- The e2e run rewrites `brain/07-Loop/H-1106-*.png` (`add-menu-h1106.e2e.ts`). The branch commits four of them changed (a755b67), which is evidence churn for H-1106. I restored the two my own run touched.
- [[Spec Index]] cell for SPEC-001 already has the set size; only the spec's AC 20 lags.
