---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-10]], [[Session Log 2026-12-03 to 2026-12-06]], [[Session Log 2026-12-01 to 2026-12-03]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-24 to 2026-11-25]], [[Session Log 2026-11-23 to 2026-11-24]] (archived).

## 2026-12-14: Card facts rows back, phone hero spacing, own-deck Keywords (`loop/card-facts-revert`)
- Builder, three commits on RJ's chat words. (1) "Revert the card details to what it was previously, where it had different rows for each and energy and power was split with |": `card-facts.ts` and its tests restored from before H-1421; SPEC-005 0.47.1, SPEC-001 0.7.2, SPEC-007 0.44.1, SPEC-016 0.2.18 state the labelled rows again; DECK-C8 and H-1452 superseded (H-1452 done); Copy Review K2 and DECK-C8 marked reverted. (2) "fix the first image on the home screen for mobile, it's spacing is off": below 40rem the deck mark and the fan share one grid cell, so the frames sit 32 px under the buttons and 32 px inside the hero at 390, 375 and 360; 1440 unchanged; new `home-hero-spacing.e2e.ts`, screenshots in `04-UI/screenshots/home-hero-2026-12-14/`. (3) "On decks card details, still having the keywords descriptions will help too. Revert that back": own deck card details show Keywords (OWN-112 (h), AC 96, SPEC-005 0.47.2; SPEC-011 0.4.1 KW-057), an addition since own decks never had them. Pins moved in every consumer, the Spec Index and Current State.

## 2026-12-14: Merge origin/dev e64c0a5b (PR #242, Legend champion names) into `loop/ui-sweep-fixes-2026-12-13`
- Spec versions dev took first, ours renumbered after them: SPEC-001 0.6.13 → 0.7.1, SPEC-003 0.32 → 0.33, SPEC-002 0.8.11 → 0.8.12, SPEC-020 0.2.13 → 0.2.14; changelog lines relabelled "built as X on the H-14xx branch, renumbered at the merge onto Y"; in-text refs, pins, Depends-on, Spec Index cells, Current State rows and the H-640 "Current pins" block moved. No requirement, AC or Open-question ID clashed.
- Repaired on our side: Deck Import DECK-085 and AC 13 and Collection Import IMP-010 / CSV file rule had literal `\n` / `\r\n` turned into real line breaks by an earlier merge; restored. Spec Index SPEC-001 duplicate 0.6.13 clause removed (H-1484 (1)); dev's unescaped `string | null` in that cell escaped.
- Code: sweep copy kept, card names through `displayName` (deck import notes, removed lines, trade card names with the H-1423 title-case fallback, wishlist dialog keeps `effect`); LEGAL-016 tests expect "Master Yi, Wuju Bladesman is banned."; collection import keeps "Used code VEN-155.".
- Tests: tsc app + spec clean, ng lint clean, ng test 3682/3682 (227 files), no NG0 lines. Scripted pin scan: 279 pin references, 0 stale current pins (the 53 old-version mentions are history text, same set as HEAD); Depends-on brackets balanced.

## 2026-12-14: Merge H-1422 (Decks, deck detail, history, editor, deck import) into `loop/ui-sweep-fixes-2026-12-13`
- Specs renumbered onto HEAD: SPEC-005 0.44 → 0.47 (its Open question 40 → 42), SPEC-015 0.7.2 → 0.8.1; SPEC-006 0.37 and SPEC-002 0.8.11 kept. Pins, Spec Index and Current State moved; scripted pin scan clean.
- Reconciled: editor/import save notice "Deck saved." + Undo (EDIT-C12); Restore, Fork, Duplicate keep H-1421's short copy sentences (S23); Deck detail Add to wishlist keeps H-1423's "Added N cards." (H-1422's override removed); DECK-C8 removes nothing since K2's one-line facts (H-1452); OWN-171 full-colour art kept.
- Tests: tsc app + spec clean, ng lint clean, ng test 3671/3671 (227 files) first run; playwright --list 507 tests in 54 files.

## 2026-12-14: Card details everywhere (H-1471), `loop/H-1470-card-details-everywhere`
- Builder: COLL-136 Previous / Next in the Collection card dialog on every size (phone step bar, `[` / `]` skip text fields, focus to the tile last shown or the nearest one, disabled when the card leaves the tiles shown); FRND-071 card details on a friend's collection (step bar), deck (tiles are buttons; `app-deck-card-dialog` friend mode) and wishlist (`app-friend-wish-dialog` rebuilt as the card-details frame with Card facts, Keywords, Previous / Next); OWN-171 deck details art always full colour.
- Tests: lint clean; ng test 3611/3611 (225 files); e2e full run 476 passed, 1 skipped, 2 failed (both new H-1471 tests, timing; fixed, then 4/4 clean runs of the file); emulator e2e 20/20 incl. new 2b (ACs 26 to 28). H-1471 to `verify`.

## 2026-12-14: Firestore index check (H-1230, `loop/board-2026-12-14-1040`)
- Builder: `functions/test/index-check.ts` finds every `.where`/`.orderBy` chain in `functions/src` and every `query(where, orderBy)` in `web/src` with the TypeScript parser and checks it against `firestore.indexes.json` (`indexes: []` = none; several equality/array fields need an exact composite); unreadable queries fail with file and line. `npm run test:indexes` (16 tests) runs in functions CI. Audit: added `trades (parties CONTAINS, status ASC)` for `trades.ts` / `trade-hooks.ts`; not deployed (RJ). [[API Contracts]] trades line updated.

## 2026-12-14: Page crash on 390 px email-link sign-in (H-1322, `loop/board-2026-12-14-1040`)
- Builder: the app, not the test browser. Set a password opened inside the link clean-up's `vt-instant` route view transition and Chromium's renderer died (0x80000003; Playwright Chromium and Edge, headless and headed; not with `--disable-gpu`, not at 1440). Found with CDP crash codes and CSS bisection (Home Deck building panel, its patterned stats bar; html scroll block). `routeSettled()` (`shared/route-transition.ts`) now gates Set a password and Choose a username. 390 probe: 0 of 5 fresh-browser sign-ins before, 5 of 5 after; heap flat (15-17 MB). New e2e and unit guards; [[Browser Tests]] notes how to read a crash.

## 2026-12-14: Board run 2026-12-14-1040 (one PR, code; `loop/board-2026-12-14-1040`)
- Usage-saving mode, orchestrator in one session with subagents (start_session refused under Remote Control). 5 groups, all PASS: H-1230 Firestore index check (CI; new `trades (parties, status)` composite, deploy left to RJ); spec text pass H-1223 H-1225 H-1226 H-1227 H-1228 H-1482 H-1498 H-1499 H-1500 (SPEC-001 0.7.2, 004 0.9.2, 005 0.47.1, 017 0.2.1, 019 0.1.21); flaky tests H-1241 H-1258 H-1313 H-1501; sign-in H-1325 H-1326 H-1327 H-1502 (SPEC-010 0.38.3); H-1322 Chromium crash at 390 px (dialog opened during a view transition; `routeSettled()`).
- Filed: H-1503 (shared e2e `dismissNotice`), H-1504 (Functions emulator discovery timeout in the e2e script), H-1505 (audit other auto-opened dialogs for `routeSettled()`). Old WIP `loop/H-1221-sr-nits` not applied (conflicts after #243); H-1221 stays todo.
