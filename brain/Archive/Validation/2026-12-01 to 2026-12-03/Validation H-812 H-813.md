---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-812 H-813

2026-12-03 · H-812, H-813 · FAIL · checks: V-009 (frontmatter, numbered MUST rows, Given/When/Then in ACs 87 to 89, wikilinks in changed notes), L-001, L-003, L-004, L-007 (N/A, not built), L-008, Accept of both rows, pin versions of 11 specs read against the files, rule 9 evidence grep (app.config.ts, playwright.config.ts, stalled-transition.ts, Session Log), SYNC-150 (g) / WISH-001 claim, --dur-fast 120 / --dur-med 220 in styles.scss.

Failures:
- L-001 | pins lag the diff's own bumps: SPEC-015 is now 0.2.5, SPEC-016 0.1.7, SPEC-013 0.3.8, but SPEC-005 `pins:` and Depends-on cite SPEC-015 0.2.4 and SPEC-016 0.1.6; Home Page `pins:` and the Spec Index SPEC-017 row cite SPEC-015 0.2.4, SPEC-016 0.1.6; Test Data cites SPEC-015 0.2.4, SPEC-016 0.1.6; Wishlist cites SPEC-013 0.3.7, SPEC-015 0.2.4. Expected: the new versions, or a stated reason. Actual: not moved (all pin-only bumps, so likely no content difference).

Notes:
- H-812 pin work checks out: SPEC-006 0.26.1, SPEC-007 0.23.1, SPEC-010 0.25 changelogs match the differences stated; the Wishlist SPEC-010 lag (SYNC-150 (g) vs WISH-001 / AC 1) is real and listed, not hidden.
- Rule 9 matches its evidence: "dev builds" is backed by `ng serve` in the e2e, and the app.config.ts comment (AbortError, dev builds); the text says production was not tested and that RJ's yes covers dev builds only.
- H-813: RJ's words are tagged only on OWN-162 (b); (c) to (g) and Open question 34 are marked default, proposed; ACs 87 to 89 are testable at 1440 and 375; SPEC-005 0.33 is in the Spec Index and Current State; builder row H-814 exists.
- The "about 220 ms" overlap in OQ 34 and OWN-162 (e) (out 120 ms, in 220 ms) matches `--dur-fast` / `--dur-med` for the Card / List fade (`vt-view-swap`); not checked for the theme and Decks-list fades.
- The Spec Index SPEC-017 row says SPEC-006 0.26 and SPEC-007 0.23 while the frontmatter says 0.26.1 and 0.23.1 (older lag).

## Retry 1

2026-12-03 · H-812 · PASS · H-813 · FAIL · checks: V-009 (frontmatter, numbered MUST rows, Given/When/Then in ACs 87 to 89, wikilinks in the 10 changed notes: 0 unresolved by script), L-001 (versions of SPEC-005, -013, -015, -016, -017 against `pins:`, Depends-on, Spec Index, Current State), L-003 / L-007 (N/A: nothing built), L-004 (pins of every spec the changed specs cite), L-008 (220 / 120 ms, 1 s, 3 to 180 ms, about 4 s traced), Accept of both rows, rule 9 evidence grep (`app.config.ts` line 37 "AbortError in dev builds", `playwright.config.ts` `npx ng serve`, `STALLED_AFTER_MS = 1000`, Session Log InvalidStateError), OWN-162 (c) to (f) and ACs 87 to 89 read against `scoped-transition.ts`, `theme-toggle.ts`, `decks-page.ts` (`listTransition`, `openFilters`, `patchQuery`), `deck-list.ts` (`DeckListQuery`), `deck-tile.ts`, `decks-page.html`, `styles.scss`, TEST-025.

Failures:
- H-813 | Accept "testable ACs for each fade" | AC 89 needs "two ownership chips: chip X hides only D1 and chip Y hides only D3". Expected: a setup that can exist. Actual: the ownership filter is one value (`DeckListQuery.own: OwnOption | null`; a chip shows the decks in one state), so X hiding only D1 puts D2 and D3 in state X, and Y hiding only D3 puts D1 and D2 in state Y: D2 would be in two states, impossible for any data. With the TEST-025 decks it fails anyway (two locked decks with no chip, one partial deck). The 375 variant ("X hides D1, Y hides D3") has the same problem. The AC needs another way to drop one tile (for example search text, the Lock filter, or a builder-made fourth deck).

Notes:
- H-812 pin cascade is fixed: SPEC-005, Home Page, Test Data and the Spec Index SPEC-017 row cite SPEC-015 0.2.5 and SPEC-016 0.1.7; Wishlist cites SPEC-013 0.3.8 and SPEC-015 0.2.5; the Spec Index SPEC-017 row now says SPEC-006 0.26.1 and SPEC-007 0.23.1. Wishlist keeps SPEC-010 0.24.1 on purpose, with the difference listed.
- Rule 9 still matches its evidence (dev builds = `ng serve`; production not tested; RJ's "yes" covers dev builds only).
- OWN-162 (e) timings match `styles.scss`: `--dur-fast` 120 ms / `--dur-med` 220 ms; Card / List and `vt-list-fade` take old 120 and new 220, `vt-theme` takes 220 for both, `vt-list` tile groups 220 (tiles leaving 120, tiles arriving 120 after 60 ms, so 220 is the maximum).
- OWN-162 (c) focus: a dispatched `click` does not focus but does run activation (link, button, checkbox), so the explicit focus step is right and buildable. (f) theme second press: the re-dispatched click runs `toggle()` while `scoped > 0`, so `canAnimate` is false and the theme toggles without animating; "two toggles, no third" in AC 88 is buildable.
- AC 89 at 375: the code reading is right (`afterClosed` runs `patchQuery(q, false)` after `overlayRef.dispose()` removes the pane, `tiles = false` gives `vt-list-fade`); the AC says it was not run in a browser and that the test must fail if `vt-list-fade` never shows.
- AC 89 first case says D1 "stayed in place", but pressing an ownership chip opens the active-filter row (`[class.open]="chips().length > 0"`), which pushes the grid down. The centre of D1 most likely stays inside D1, so the expected result holds, but the wording is wrong. Fix it in the same retry.
- Home Page changelog: the H-813 pin-only line names only SPEC-005 0.33, although `pins:` also moved SPEC-015 to 0.2.5 and SPEC-016 to 0.1.7 (cosmetic).
- L-004 lag outside this scope: the SPEC-005 Depends-on paragraph still has SPEC-004 at v0.7 (current 0.8). Current State lists SPEC-002 as 0.8.2 and SPEC-003 as 0.19.3 (current 0.8.4, 0.19.4). Both are older lags.
- RJ's words: only "1 second is good", "2) yes" and "3 yes" are tagged as decided (rule 9, rule 10, OWN-162 (b), OWN-110 (h), OWN-160 (f)); (c) to (g) and Open question 34 are *default, proposed*.

## Retry 2

2026-12-03 · H-813 (H-812 recheck) · FAIL · checks: L-009 (every Given in ACs 87 to 89 against `deck-list.ts` `DeckListQuery` / `matchesDeck` / `byDefault`, `deck-ownership-view.ts` `ownershipFilter`, `decks-page.html`, `decks-page.ts` `setQuery` / `listTransition` / `openFilters`, `deck-filters-dialog.ts`, `scoped-transition.ts` `canAnimate`, `styles.scss` `vt-list` / `vt-list-fade`, `decks-page.scss` `.active-filters-*`, `deck-tile.ts`, `app.html`), fixture run: `ng test` sample-data.spec + test-data.spec (2 files, 23 tests passed: A and B locked and complete, O open and partly available, ids and names in order), browser probe (temporary Playwright file, deleted after; Large set via `buildSeed()`, reduced motion, settled boxes at 1440 x 900, 1440 x 600, 375 x 812), L-001 / L-004 (versions of 18 specs against Spec Index, Current State, `pins:` and Depends-on of SPEC-005, Home Page, Test Data, Wishlist, Physical Copies), V-009 (frontmatter, ACs numbered with Given/When/Then, wikilinks in 9 changed notes: 0 unresolved by script), L-008 (no number in ACs 87 to 89 claimed as measured).

Failures:
- H-813 | AC 89 Given and OWN-162 (f) "a control that is new during the change (for example Clear filters ...)" | Expected: Clear filters is a new node when the row opens. Actual: `decks-page.html` always renders the Clear filters button inside `.active-filters-reveal` (inert, opacity 0, clipped while closed), so it is the same node before and after. Probe at 1440 x 900 before / after "Partly available": box [32,280,120,324] then [172,280,260,324] (left, top, right, bottom). The AC's Then (filters still active) still holds, but only by OWN-162 (d) (2) (Q is outside the before box because the new "Partly available" filter chip pushes the button right), not because the button is new. The spec also does not say whether an inert element counts as a control in the before record. Fix the reason in AC 89 and the example in (f).
- H-813 | AC 88 scroll case "a viewport height at which the page scrolls by at least 20 px (for example 1440 x 600)" | Expected: 1440 x 600 scrolls by at least 20 px with the three test decks. Actual: the probe measured `scrollHeight - innerHeight` = 7 px at 1440 x 600 (0 at 1440 x 900, 281 at 375 x 812). A 10 px script scroll is not possible there. Give a height that works, for example 375 x 812, or a smaller 1440 height checked in a browser.

Notes:
- AC 89 holds against the probe: default order A, B, O ([32..475], [491..934], [950..1393] at top 284); after "Partly available" only O is left, at [32,344,475,538] (h = 60 px), so P = A's centre (253,381) is inside O's after box and outside its before box: nothing is activated. Search field [32,219,352,259] and "Ready to build" chip [410,219,552,259] keep their place (the chip counts ignore the own filter). From `?own=partial`, Remove filter leaves A (new) under O's old centre (253,441): nothing is activated. At 375, Lock "Locked" from the dialog moves A from [304..474] to [364..534] (h = 60 < 170), so the intersection exists; the Filters button stays at [248,235,292,279].
- AC 88: D1 = "Generated Locked A" is first; the whole tile is the `a.deck-tile` link; the phone tab bar has Collection; the theme toggle is in the header at both widths.
- AC 89 lists "the three ownership chips" as fade starters; the "All" chip (`setOwn(null)`) starts one too. Not a failure; worth one word.
- H-812 fixes still hold: SPEC-005 `pins:` and Depends-on cite SPEC-004 0.8, SPEC-002 0.8.4, SPEC-015 0.2.5, SPEC-016 0.1.7; the Home Page changelog line now names SPEC-015 0.2.5 and SPEC-016 0.1.7; Current State shows SPEC-002 0.8.4 and SPEC-003 0.19.4; the Spec Index matches every frontmatter version.

## Retry 3

2026-12-03 · H-813 (H-812 recheck) · PASS · checks: OWN-162 (d) not-recorded rule and (f) examples, ACs 87 to 89 read against `decks-page.html` (`.active-filters-reveal` `[inert]="chips().length === 0"`, Clear filters always rendered, filter chips `@for ... track c.key`, four ownership chips incl. "All" `setOwn(null)`, native search input), `decks-page.ts` (`shownChips`, `listTransition`), `decks-page.scss` (row grid-rows transition), `styles.scss` (`html.vt-list .active-filters-reveal { transition: none }`); L-009 (every Given in ACs 87 to 89 reachable; each Then follows from (d) (1) to (3)); browser probe (temporary Playwright file, deleted after; `buildSeed()`, motion on: 4 runs passed); L-008 (probe figures in ACs 88 and 89 labelled "the validator's probe"); L-001 / L-004 (18 spec frontmatter versions against the Spec Index: all match; SPEC-005 0.33 in Current State and Home Page pins); V-009 (frontmatter, numbered MUST rows, Given/When/Then, wikilinks in the 10 changed notes: 0 unresolved by script); Accept (RJ's words only on OWN-162 (b); the new not-recorded rule marked *default, proposed*).

Failures: none.

Notes:
- Validator's probe (this retry), 1440 x 900, motion on: before the "Partly available" press the row has `inert` and Clear filters is at [32, 280, 120, 324]; in the first frame after the DOM update the root has `vt-list`, `document.getAnimations()` has 19 entries, `inert` is gone and the button is already at [171.9, 280, 259.9, 324], the same as on the settled page. So the AC 89 Q case holds by (d) (1) (not recorded) and the "final place at once" claim is right. Q also lay inside A's before box; A is gone, so nothing else can land.
- Validator's probe (this retry): scroll range 0 px at 1440 x 600 (Retry 2 found 7 px), 47 px at 1440 x 500, 281 px at 375 x 812. AC 88 says 1440 x 600 does not qualify either way. At 375 x 812, D1 is [16, 304, 344, 473.6] and D2 starts at 485.6: after a 10 px scroll, P (1 px inside D1's bottom) falls in the gap between the tiles, so nothing is activated, as the AC says.
- "All" is now in AC 89's list. It starts a fade only when an ownership filter is on (pressing it with none on changes nothing). Wording could say so; not a failure.
- Retry 2 failures are fixed: (f) and AC 89 no longer call Clear filters a new node, and (d) now defines which controls are not recorded (inert or inside inert, visibility hidden, display none, no box; opacity not looked at).
