---
tags: [loop, validation]
date: 2026-12-11
board: H-1205, H-1206, H-1207, H-1208, H-1210, H-1211, H-1212
---
# Validation H-1205 to H-1212 (no `#`, no middle dot)

Branch `loop/board-2026-12-11-no-dot` (5296437) against `origin/dev` (fde0295). Try 1 of H-1205 / H-1206 is [[Validation H-1205]]. Built from [[Brief No Middle Dot]] and [[My Collection]] 0.40.

## Final verdict (retry 10, 2026-12-11)
**PASS, H-1205 to H-1219** on `loop/board-2026-12-11-no-dot` (be165e7) against `origin/dev` (fde0295). This uses the orchestrator's rule (*default, proposed*): a visible regression or a failing test blocks, and a screen-reader nit blocks nothing.
- Passed and set to `done`: H-1205, H-1206, H-1207, H-1208, H-1210, H-1211, H-1212, H-1213, H-1214, H-1215, H-1216, H-1217, H-1219. H-1218 (a flaky test that also fails on `dev`) stays open.
- Final checks: lint is clean. Unit: 3337/3337. Full e2e: 319 pass, 1 skipped, 0 fail. Two-user emulator suite: 7/7. The four blockers from retry 9 are fixed in Chrome at 1440 and 390, light and dark. The `/\s,/` sweep finds nothing, and no `·` is visible. Details are under Retry 10 below.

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

## Retry 2
Branch `loop/board-2026-12-11-no-dot` (053cb57) against `origin/dev` (fde0295); commits since try 1: c8007f0 (H-1213), 562471f (H-1214, H-1216), 053cb57 (H-1215, H-1217). Fix rows H-1213 to H-1217 checked here too.

2026-12-11 · H-1208 · PASS · L-011, L-001, L-019 · none
2026-12-11 · H-1210 · PASS · brief inventory (with H-1213), L-022 grep of every bundled file type · none
2026-12-11 · H-1211 · PASS · quoted `·` in live specs, L-001 board scan, L-011 · none
2026-12-11 · H-1212 · FAIL · lint, unit, build, browser probe 1440/390 both themes, forced wrap at 390, targeted e2e, L-020 · a chip that wraps to a new line starts 8 px in from its label's left edge, not left-aligned (SPEC-005 OWN-170 (d), SPEC-019 TRADE-111), a regression of 053cb57 (H-1219)
2026-12-11 · H-1213 · PASS · brief §4 row and §7.1 grep · none
2026-12-11 · H-1214 · PASS · Privacy Notice Draft 0.7.1 line 100, SYNC-174 / AC 66, H-1179 pin, Spec Index · none
2026-12-11 · H-1215 · PASS · /privacy in the browser, L-022 grep, lint, unit · none
2026-12-11 · H-1216 · PASS · L-011, L-001, L-019 · none
2026-12-11 · H-1217 · PASS · L-003 / L-007 title grep, `idea-b-h1217.e2e.ts` (5 pass), unit · none
2026-12-11 · (pre-existing) · test-fail · L-020 · `redesign-h788.e2e.ts:165` "OWN-161 / SPEC-005 AC 86" fails at line 218 (running animations under reduced motion not 0): HEAD 6 of 22, clean `origin/dev` worktree 7 of 18. Not filed (one row ID allowed); needs a row

### Checks run
- **V-008:** lint clean. Unit: 215 files, 3332 tests pass; no `NG0`, nothing unhandled (L-002). Build OK (`web-prod-053cb57`).
- **Browser probe (`E2E_PORT=4376`, Large test set, 1440 and 390, dark and light):**
  - /privacy: "Effective 2026-11-25" and "Last updated 2026-12-10" are two `.dates` paragraphs; no `·` in `main`. /decks and deck detail show no `·` either.
  - Accessibility tree: `heading "Missing, 11 copies"` (both widths, both themes); `status: 3 cards selected, 5 copies` (1440); the card dialog row is `link "Generated Open"` then the text ", needs 1 more". All three match the Accept form, with no space before the comma.
  - Chips on one line: label and chip line up (centre offset 0.9 to 3.9 px, inline baseline) on the zone headings, the Missing heading, the header copies line, the card dialog printing line and the select bar.
  - **Forced wrap at 390** (zone heading "Chosen Champion" narrowed to 150 px): the second chip "1 available" drops to its own line at **8 px** from the label's left edge (label at 0). Cause: `styles.scss` `.chip-row > app-meta-chip, .chip-row > * + * { margin-inline-start: var(--space-2) }`, an inline margin that stays at the start of a wrapped line; the old flex `gap` did not. The same rule puts 8 px before a chip that comes first (computed `margin-inline-start: 8px` on a leading `app-meta-chip`), as in the trade detail round chip (`trade-detail.html:143`, 159). That is H-1219.
  - At 390 the select bar was not probed: the "Couldn't sync" snackbar (Firebase blocked in the test) covers Select cards. Env, not a finding.
- **Targeted e2e:** `bulk-tags`, `footer-riot-h1187`, `home-h787`, `redesign-h788`, `collection-places`, `idea-b-h1217`: all pass except two flakes. `collection-places.e2e.ts:25` failed once ("Transition was skipped"), then passed 4 of 4 on HEAD and 6 of 6 on base. `redesign-h788.e2e.ts:165` is the pre-existing flake above. The H-1106 PNGs were not rewritten.
- **Strings (L-022):** `grep -rn "·"` over `web/src/app` with no file filter, outside `*.spec.ts`, finds two lines, both inside multi-line HTML comments (`deck-editor.html:47`, `trades-list.html:107`). There are no `&middot;` or `\u00b7` escapes.
- **L-001 (scripted, wrapped Depends-on lines joined, `[[Name]] vX` and `SPEC-NNN X` forms, SPEC-010-NOTICE on its own):** every live spec pins SPEC-001 at 0.6.10. Nothing pins the notice by version except history. The only older pins are in superseded SPEC-008 (`[[Card Data Model]] v0.4.2`) and in Spec Index history cells. No todo, blocked or doing row holds a stale SPEC-001 or notice pin. H-1179 pins [[Accounts and Sync]] 0.36.
- **L-019:** every Depends-on and `pins:` line edited since try 1 is balanced (9 lines). The Spec Index cells for SPEC-007, 014 and 016 are 4 short of "(" on dev too, because of RJ's "1) 2) 3)" quote.
- **L-011:** [[Card Data Model]] 0.6.10 gives the Summary, AC 20, the changelog and the Spec Index cell RJ's "leave it there" and "Yes, keep it". Only the example strings are *default, proposed*. [[Privacy Notice Draft]] 0.7.1 credits RJ only with the removal; the stacked form is *default, proposed*.
- **L-003 / L-007:** tests are titled for COLL-113 (`collection-page.spec.ts:1226`, `idea-b-h1217.e2e.ts:61`), SPEC-005 AC 36 (`idea-b-h1217.e2e.ts:34`), AC 38 (`decks-list.spec.ts:240`, `deck-detail.spec.ts:1322`), AC 40 (`deck-detail.spec.ts:481`, 1189), SPEC-007 AC 56 (`collection-page.spec.ts:908`) and SPEC-010 AC 41 (`sync-engine-round2.spec.ts:144`). All pass.
- **V-009:** wikilinks in the 13 brain files changed since try 1 resolve. **V-010, V-011, V-012:** nothing in the diff. L-016, L-018 and L-021 are out of scope.

### Notes (not failures)
- Zone headings with two chips still read "Main Deck, 39 cards , 38 available": a space before the second comma, the same as before the change, and read the same aloud. The three Accept strings are fixed.
- [[Brief No Middle Dot]] (H-1213) says SYNC-174 (c) and AC 66 quote the dated line with a `·`. They don't. H-1214 found that and left [[Accounts and Sync]] at 0.36, which is correct.

## Retry 3
Branch `loop/board-2026-12-11-no-dot` (cbf08a6, H-1219) against `origin/dev` (fde0295). Lessons applied: L-017 (forced wrap at 390, measured), L-002, L-003 / L-007, L-020, L-022.

2026-12-11 · H-1219 · PASS · lint, unit, browser probe 1440/390 light and dark, forced wraps, leading chip (synthetic DOM), `idea-b-h1217` e2e (OWN-170 (d) at 1440 and 390) · none
2026-12-11 · H-1212 · FAIL · lint, unit, browser probe 1440/390 light and dark, accessibility tree, targeted e2e, L-020 · OWN-011: a zone heading with two chips reads "Main Deck, 39 cards , 38 available" in Chrome (space before the second comma), expected "Main Deck, 39 cards, 38 available"; the same space follows every inline-flex chip before a hidden comma (Trades "Round 2 , Bea countered", header "55 of 66 copies available , 83 percent")

### Checks run
- **V-008:** lint clean. Unit: 215 files, 3332 tests pass; no `NG0`, nothing unhandled (L-002).
- **Browser probe (`E2E_PORT=4378`, Large test set, Firebase blocked, the "Couldn't sync" notice dismissed first; 1440 and 390, light and dark):**
  - **Forced wrap (L-017):** every deck detail zone heading narrowed to 1 px, label + 30 px and label + 100 px: all 144 wrapped chips start at **0 px** from the heading's content edge, at both widths and in both themes. Fixed.
  - **Leading chip (Trades "Round n"):** trades need two signed-in users, so the row was rebuilt in the live app page: the compiled `app-meta-chip` (its `_nghost` / `_ngcontent` attributes, `lead=false` so `.gap`), the new global `.sr-comma` / `.sr-sp`, and the trade-detail `.rounds li` / `summary` flex styles, in both the `<details>` and the plain variant. The chip starts at **0 px** in its row, label 4.4 px after it. Fixed.
  - **Accessibility tree:** `heading "Missing, 11 copies"`; `status: 3 cards selected, 5 copies` (1440) and `3 selected, 5 copies` (390); card dialog "Decks that need this card" row: `link "Generated Open"` then text ", needs 1 more". All three, at both widths and both themes, have no space before the comma.
  - **Two-chip zone headings: FAIL.** Every one reads with a space before the second comma: "Legend, 1 card , 1 available", "Main Deck, 39 cards , 38 available", … "Sideboard, 10 cards , 10 available" (both widths, both themes). [[Your Decks Ownership View]] OWN-011 gives the accessible text "Main Deck, 39 cards, 12 available". `deck-detail.spec.ts:261` passes only in jsdom. Cause, from the measurements: Chrome adds a space after the first chip's inline-flex `.mc` box, before the next chip's hidden ", ". The same space shows in the synthetic Trades row ("Round 2 , Bea countered"; TRADE-112 AC 22 / `trade-detail.spec.ts:382` expects "Round 2, Bea countered") and in the header copies line ("55 of 66 copies available , 83 percent", OWN-010 (f)). Retry 2 saw the zone headings as a note. It is a failure here because OWN-011 quotes the string.
  - **Layout:** chips sit on the label baseline (text bottoms within 1.2 px, centre offsets -0.1 to 3.9 px). There's no doubled gap at 1440. The label-to-chip gap is now one space, so 2.8 px on headings, 4.4 px on body rows and 6.2 px on Home captions. Chip to chip is 2.8 px. Retry 2 measured 8 px, the old flex `gap`. The brief §2 sets no gap, so this is a note, not a failure.
- **Targeted e2e:** `idea-b-h1217` 7 of 7 pass, including "SPEC-005 OWN-170 (d)" at 1440 and 390. `redesign-h788`: everything passes except `:165` (known H-1220, line 218, same failure). `deck-detail-section-bar.e2e.ts:83` (motion no-preference) failed at **1440 and 375** in the first run. Isolated `--repeat-each=4` on HEAD: 2 of 16 failed ("wheel" 1440, "keyboard" 375). It is pre-existing on fde0295 (Retry 2's clean base run, 2 of 12). The commit only touches chip CSS and markup. H-1218 should also name 1440. The H-1106 PNGs were not rewritten.
- **L-022:** `grep "·"` over `web/src/app` (all file types, outside `*.spec.ts` and the trade harness) finds code comments only.
- **L-003 / L-007:** "SPEC-005 OWN-170 (d) (H-1219, 1440/390)" is titled and passes. No real-browser test covers the OWN-011 two-chip accessible name or the Trades leading chip (that one needs the two-user emulator suite).

## Retry 4
Branch `loop/board-2026-12-11-no-dot` (94985b7, H-1219: `.mc` inline, transparent ", " lead, `.sr-zero`) against `origin/dev`. Lessons applied: L-023 (Chrome names, character for character), L-017 (forced wrap, gaps, baseline), L-002, L-007, L-020, L-022.

2026-12-11 · H-1219 · PASS · lint, unit 3332/3332, browser probe 1440/390 light and dark (forced wraps, leading chip, gaps, baseline, transparent comma), e2e idea-b-h1217 / deck-detail-section-bar / redesign-h788 31/31 · none
2026-12-11 · H-1212 · FAIL · same checks plus Chrome's own name computation · OWN-010 (f): the deck detail copies line reads "55 of 66 copies available , 83 percent" in Chrome (expected "55 of 66 copies available, 83 percent"), because `deck-detail.scss:11` `.visually-hidden` (component-scoped, higher specificity) overrides the global `.sr-zero`, so the span stays `position: absolute; display: block`; the filter group button reads "Type , 1 selected" (brief §4: "Domain" + chip, hidden ", 2 selected"), same cause (no `.sr-zero` at `card-search-bar.html:95`)

### Checks run
- **V-008:** lint clean. Unit: 215 files, 3332 tests pass; no `NG0`, nothing unhandled (L-002).
- **Accessibility tree (L-023; `E2E_PORT=4380`, Large test set, Firebase blocked, "Couldn't sync" dismissed; 1440 and 390, light and dark; Playwright `ariaSnapshot` plus Chrome's `Accessibility` CDP):**
  - Zone headings: "Legend, 1 card, 1 available", "Chosen Champion, 1 card, 1 available", "Main Deck, 39 cards, 38 available", "Battlefields, 3 cards, 3 available", "Runes, 12 cards, 2 available", "Sideboard, 10 cards, 10 available". Fixed, all four runs.
  - "Missing, 11 copies" (390; 1440 by the `idea-b-h1217` test). Select bar `status: 3 cards selected, 5 copies` (1440), `3 selected, 5 copies` (390). Card dialog printing line "GNA-001, 1 copy". "Decks that need this card" row: "Generated Open, needs 1 more". Deck editor zone headings "Main Deck, 40 / 40". Deck history "Version 1, Current". Home captions "Rift Builder / Decks, Example". Styleguide "Component preview, Sample data, not real cards". All with no space before a comma.
  - Trades round row (TRADE-112 AC 22), rebuilt in the live page from the compiled `lead=false` chip plus the global `.sr-comma`, in a `<summary>` and a plain flex `li`: "Round 2, Bea countered" in both. Fixed.
  - **Copies line, OWN-010 (f): FAIL.** `ariaSnapshot` gives `text: 55 of 66 copies available , 83 percent` at both widths and both themes. To rule out a Playwright quirk, the line was given `role=heading` and Chrome's own name read through CDP `getPartialAXTree`: "55 of 66 copies available , 83 percent". With `.sr-zero` forced to apply (`position: static; display: inline`) Chrome reads "55 of 66 copies available, 83 percent". The computed style of `.visually-hidden.sr-zero` in the page is `position: absolute; display: block`: `web/src/app/pages/deck-detail/deck-detail.scss:11` declares its own `.visually-hidden` (scoped by `_ngcontent`, so it beats the global `.sr-zero`). The new e2e "SPEC-005 OWN-010 (f)" passes because it joins StaticText nodes, which never show Chrome's inserted space; it needs to read a computed name (or `ariaSnapshot`). `friend-deck.ts` uses `friend-sections.scss`, which also has a scoped `.visually-hidden` (line 12), so the friend deck copies line very likely has the same fault (not run, needs two users).
  - **Filter group button: FAIL.** Collection, Type → Unit: Chrome's name is "Type , 1 selected" (`ariaSnapshot` `button "Type , 1 selected"`). `card-search-bar.html:95` puts the `aria-hidden` chip before a plain absolute `.visually-hidden` ", 1 selected". [[Brief No Middle Dot]] §4 gives "Domain" [2] with a hidden ", 2 selected". `card-search.e2e.ts` checks only `textContent`.
  - Not reached: wishlist count line (no wishlist in the set), friend pages and live Trades (need sign-in).
- **Layout (L-017), measured:**
  - Forced wrap at 390 (each zone heading and "Missing" narrowed to 1, 60 and 120 px): all 39 wrapped chips start at **0 px**, both themes. Screenshot at 120 px: "Main Deck", then each chip on its own line, left-aligned.
  - Leading chip (Trades row): the chip starts at 0 px. Chip to label is 7.9 px, the transparent comma is `rgba(0, 0, 0, 0)`.
  - Gaps. Label to chip, and chip to chip in the same row, are the width of ", " in the row's font, so they grow with it: 6.6 px (14 px editor headings), 6.9 px (select bar), 7.6 to 8.3 px (16 px), 7.8 px (11 px Home caption), 9.5 px (20 px zone headings, the same between chips), 10.3 px (dialog printing line at 1440). They are consistent within a row. They are not a fixed 8 px, which is a note: brief §2 sets no gap.
  - Baseline: chip text bottoms sit within 0 to 2 px of the label's.
  - Line height: unchanged on single-line rows (select 21/21, Missing 24/24, printing 26/26, editor 21/21). The Home caption is 17.5 px for a 16.5 px line-height (note).
  - The comma can't be seen in any screenshot, light or dark.
  - Copy: selecting a zone heading copies "Chosen Champion1 card1 available". The lead is `user-select: none`, so no comma and no space are copied. No spec sets copy text, so this is a note.
- **Targeted e2e:** `idea-b-h1217` 11 of 11, `deck-detail-section-bar` and `redesign-h788`: 31 of 31 together, `:165` (H-1220) and the H-1218 test included this run. No H-1106 PNG was rewritten. The probe specs were deleted.

## Retry 5
Branch `loop/board-2026-12-11-no-dot` (da1dae3, H-1219: scoped `.visually-hidden:not(.sr-zero):not(.sr-comma)` in deck-detail.scss and friend-sections.scss; filter group button label, chip and `.sr-zero` in one inline span; e2e read computed names). Lessons applied: L-023 (computed names, character for character, every spec-quoted string the sweep reached), L-017, L-022, L-002, L-020.

2026-12-11 · H-1212 · FAIL · lint, unit 3332/3332, Chrome computed-name sweep 1440/390 light and dark (CDP getFullAXTree names plus ariaSnapshot, 13 routes plus the select bar, card dialog and card details), filter button layout, e2e idea-b-h1217 / deck-detail-section-bar / card-search 22/22, L-022 grep · OWN-126: the deck detail card details "other decks" row reads `link "Generated Open , Holds 2"` in Chrome (expected "Generated Open, holds 2"), from `deck-card-content.ts:169-170` (flex `.attr-row`, absolute `.visually-hidden` ", " in `.row-attr`); OWN-003: `app-deck-heading` source line reads "1st, Riftbound Regional Championship: Europe , Nov 6, 2026 – Nov 8, 2026" (expected "…Europe, Nov 6, 2026 – Nov 8, 2026"), from `deck-heading.ts:13` (absolute ", " before a `display: block` `.dates`)

### Checks run
- **V-008:** lint clean. Unit: 215 files, 3332 tests pass; no `NG0`, nothing unhandled (L-002).
- **Fixed by da1dae3 (L-023, all four runs):** copies line, given a test role, computed name "55 of 66 copies available, 83 percent", `ariaSnapshot` `text: 55 of 66 copies available, 83 percent`; its `.sr-zero` computes `position: static; display: inline; font-size: 0`. Filter group button (1440, Type → Unit): computed name "Type, 1 selected", `toHaveAccessibleName` passes. At 390 the bar has no group buttons (filters sheet), so the button applies at 1440 only. The friend deck copies line (`friend-deck.ts:95`) uses the same `.sr-zero` and its scoped rule now excludes it; not rendered (needs two users).
- **Regression sweep, Retry 4's passing names (all four runs, unchanged):** zone headings "Legend, 1 card, 1 available" … "Main Deck, 39 cards, 38 available" … "Sideboard, 10 cards, 10 available"; "Missing, 11 copies"; select bar `status: 3 cards selected, 5 copies` (1440), `3 selected, 5 copies` (390); card dialog printing line "GNA-001, 1 copy"; editor zone headings "Main Deck, 40 / 40"; Home captions "Rift Builder / Decks, Example"; styleguide "Component preview, Sample data, not real cards". Every computed name on /, /decks, /wishlist, /privacy, /changelog, /collection, deck detail (with Missing), editor, history, the select bar and the card dialog has no space before a comma.
- **New failures found by the full-tree sweep (H-1212 B3 / OWN-003 work, missed by Retries 2 to 4):**
  - **OWN-126** (accessible name "`<deck name>`, holds `<h>`"): deck detail, clicking cards of decks 1, 2 and 3, every holds row reads `link "Generated Open , Holds 2"`, `"Generated Locked A , Holds 3"`, `"Generated Locked B , Holds 2"`, all four runs; styleguide `link "Jinx Aggro , Holds 1"` and `link "Jinx Aggro , needs 1, locked, holds 1"`. Cause: `deck-card-content.ts:169-170`, the hidden ", " is an absolute `.visually-hidden` inside `.row-attr`, a flex item of `a.attr-row`. The spec also writes "holds" lowercase; Chrome reads the visible "Holds".
  - **OWN-003** (accessible text "1st, Riftbound Regional Championship: Europe, Nov 6, 2026 – Nov 8, 2026"): `app-deck-heading` on /styleguide reads "1st, Riftbound Regional Championship: Europe , Nov 6, 2026 – Nov 8, 2026", all four runs. The test set has no tournament deck, so the live deck detail page wasn't reached; it is the same component (`deck-heading.ts:13`).
- **Filter button layout (1440, both themes):** height 36 (same as Set), label, chip and icon centred (offset 0), no overflow, chip to icon 2 px. Label to chip pill is now **12.8 px** (was 6 px with the old flex structure, measured by unwrapping the span in place), so the selected button is 106.4 px wide, not 99.6. The extra space is the chip's own `.gap` (a word-spaced space, about 8.8 px) that the old flex item dropped, on top of `.n { margin-left: var(--space-1) }`. Brief §4 sets no gap, so this is a note: the `.n` margin is now redundant. Screenshot looks balanced.
- **Targeted e2e (`E2E_PORT=4382`):** `idea-b-h1217`, `deck-detail-section-bar`, `card-search`: 22 of 22, H-1218 and H-1220 included. No H-1106 PNG rewritten. Probe specs deleted, no server left running.
- **L-022:** `grep -rn "·" web/src/app` (no file filter, outside `*.spec.ts` and the trade harness) finds comments only (including the `100·A/R` formula comments); no `\u00b7`, `&middot;` or `&#183;`.
- **Note:** Home figure names read "Rift Builder / Decks, Example . Example: a deck tile …" (space before the hidden period, from the absolute `.visually-hidden` after the caption). The same pattern was on `origin/dev` ("… · example" then ". Example:"), and no spec quotes the figure name.

## Retry 6
Branch `loop/board-2026-12-11-no-dot` (1959e35, H-1219: sweep e2e `no-space-comma-h1219.e2e.ts`; `.sr-zero` on the OWN-126 rows, the OWN-003 source line, deck tile, deck detail and Collection's unresolved list; /privacy text with no whitespace around it; filter button `.n` margin −2 px). Lessons applied: L-023 (full-tree sweep, CDP computed names, both themes), L-017 (forced wrap), L-022, L-002, L-007, L-020.

2026-12-11 · H-1219 · PASS · lint, unit 3332/3332, sweep e2e proven by two reintroduced stray spaces (both caught, reverted), filter button layout 1440 light and dark, forced wrap of the holds row at 390, e2e 35/35 · none
2026-12-11 · H-1212 · FAIL · lint, unit, own CDP getFullAXTree + ariaSnapshot sweep 1440/390 light and dark (every chip route, deck detail per deck with Missing, 10 card details each, editor, history, card dialogs 0 to 2 with details open, select bar, filter, /styleguide expanded), OWN-003 exact match, /privacy text vs privacy-notice.md, L-022 grep, live Move dialog, Chrome name test of every remaining hidden-comma shape · OWN-170 (c): Move dialog options read `option "Generated Binder , 1 copy"`, `"Jinx Aggro , 2 copies"` (expected "Generated Binder, 1 copy"); COLL-116 card dialog "Where your copies are" rows read "Card Inbox , SFD-049/221 1" (all four runs); 21 more hidden ", " spans the branch added are the same absolute `.visually-hidden` shape, which Chrome always reads with a space before the comma

### Checks run
- **The sweep is real.** (1) `deck-heading.ts` put back to a plain `.visually-hidden` ", ": the 1440 sweep fails on `/styleguide | ariaSnapshot | paragraph "1st, Riftbound Regional Championship: Europe , Nov 6, …"`. (2) The OWN-126 `.sr-zero` removed: the 390 sweep fails with 64 hits ("Kennen Tempo , holds 3", "Jinx Aggro , holds 1", …). Both reverted with `git checkout`; tree clean.
- **V-008:** lint clean. Unit: 215 files, 3332 tests pass; no `NG0`, nothing unhandled (L-002).
- **Fixed, all four runs (1440/390, light/dark):** OWN-126 holds links "Kennen Tempo, holds 3", "Jinx Aggro, holds 2", "Draven Midrange, holds 1" … on every deck (lowercase "holds"; visible "Holds 2" right-aligned, the `.sr-zero` 0 × 0 px). **OWN-003 exact:** the source line's computed name on /styleguide, on the tournament deck's detail page and on its /decks tile is exactly "1st, Riftbound Regional Championship: Europe, Nov 6, 2026 – Nov 8, 2026". Unresolved list: no hit, `.sr-zero` 0 px, "×2" at the right. Every computed name on /, /decks, /wishlist, /friends, /friends/trades, /styleguide (disclosures opened), /privacy, /changelog, /collection/import, deck detail, editor and history: no `/\s,/`. No `/\s\.\s/` either.
- **/privacy:** `privacy-notice.md` is unchanged by 1959e35; 58 of 59 blocks render character for character with the same spacing (the 59th differs only by my stripper leaving `*italic*` markers). No space before any punctuation, no joined words. "choose **Account Information**, then **Delete account and data**" matches [[Privacy Notice Draft]] 0.7.1 line 258.
- **Filter button (1440, both themes):** Type → Unit: height 36 (same as the others), label to chip 6.8 px, chip to icon 2 px, chip centred (+0.5 px), no overflow, width 100.4. Screenshot balanced.
- **L-017:** the holds row narrowed to 200 and 140 px at 390, with a long name: the name wraps at its own left edge (0 px), "Holds 2" stays right and centred, chevron 32 px from the right. Deck tile source line clips with an ellipsis as before.
- **e2e (`E2E_PORT=4384`):** `no-space-comma-h1219` 5/5, `idea-b-h1217`, `deck-detail-section-bar` (H-1218 test included), `card-search`, `collection-places`: 35 of 35 with my probe. No flake this run, so no L-020 rerun. The H-1106 PNGs were not rewritten. Probes deleted, no server left on 4384.
- **L-022:** `grep "·"` over `web/src/app` (all file types, outside `*.spec.ts`) finds the two HTML comments only.
- **L-007:** "SPEC-005 OWN-126 / OWN-003 (H-1219, 1440/390)" and "SPEC-005 OWN-170 (c) … (1440/390)" are titled and pass.

### Failures (H-1212)
- **Every absolute `.visually-hidden` ", " reads with a space before the comma in Chrome**, not only in flex rows. Injected into the live page and read with CDP `getPartialAXTree`: plain inline "Main binder<vh>, </vh>3 copies" gives "Main binder , 3 copies"; the same for the trades summary ("Give 2 cards , Get 3 cards"), trades row time ("Ana , 3h ago"), `.fact-row` ("OGN-012 , 4 of 5 can be sent"), Move option row, rule-check `attr-row`, fill rows, tray total, version `.fact-row`, trade review `li`, card dialog where-row. Live confirmations: Move dialog options (OWN-170 (c): an option is one accessible name) and the COLL-116 where-rows.
- **The sites the branch added with that shape** (`git diff origin/dev...HEAD`, no `.sr-zero` / `.sr-comma`): `account-menu.ts:198`; `trade-detail.html:14, 102, 183`; `trade-editor.html:144, 169`; `trade-review.ts:51, 61`; `trades-list.html:112, 115`; `bulk-tags-dialog.ts:162`; `card-dialog.ts:278`; `move-dialog.ts:59, 64, 68, 80, 85, 110`; `deck-dialogs.ts:266`; `editor-sheets.ts:54`; `version-dialog.ts:42`; `collection-add-dialog.ts:107` (and its `row-text` line); `import-confirm-dialog.ts` (line printing, has text); `import-dialog.ts` (fill rows, error count).
- **Why the sweep missed them:** it opens one Collection card (`[data-entry]` 1), whose dialog has no where-row with a printing, and never opens Move, Tags, rule check, editor tray, version, import or trades. At 1440 my card 0 and at 390 my card 1 hit.

### Notes (not failures)
- **Friend and trade pages (item 9).** Friend deck copies line: same markup and `.sr-zero` as deck detail (which passes in Chrome), and `friend-sections.scss` excludes `.sr-zero`; not blocking. The trade pages do **not** use the same classes: their hidden commas are the failing absolute shape above, so they block until fixed. A jsdom unit check can't show Chrome's space; a Chrome check on synthetic markup (as here) or the two-user emulator suite can.
- **Pre-existing on `dev`:** the Friends nav badge (`app.html:33`, account menu `:212`) and the Friends / Trades tabs (`friends-page.html:35, 39`) use the same shape; synthetic: "Friends , 3 waiting for you" (FRND-003 quotes "Friends, 3 waiting for you"). Not this branch's change; needs a row.
- The folder row in card details now speaks "Showcase, 1 copy, Not used for decks" (was "…, Not used for decks, 1 copy"). COPY-078 quotes no folder-row name.
- Home figure ". Example:" (pre-existing): no `/\s\.\s/` hit in this sweep.

## Retry 7
Branch `loop/board-2026-12-11-no-dot` (51a7235, H-1219: about 45 hidden separators moved to the in-flow `.sr-zero` form, the Friends badge, the `hidden-separators.spec.ts` guard and the dialog sweep). Lessons applied: L-023 (full-tree sweep, plus every dialog, sheet and select the diff touches, spec strings compared character for character), L-017 (forced wrap), L-022, L-002, L-007.

2026-12-11 · H-1219 · PASS · guard proven, lint, unit 3334/3334, forced wrap at 390 (0 px), test "OWN-170 (d)" passes, "Missing, n copies" in Chrome, e2e 44/44 (1 skipped) · none
2026-12-11 · H-1212 · FAIL · own CDP sweep at 1440/390 in light and dark (87 views, including the Move selects and To list, Tags remove, rule check, editor tray, version, account menu, import totals, review, removal confirm and fill step, Add cards), compiled trade and friend shapes, exact spec strings · COPY-021: the Move dialog's To rows read `radio "E2E Tournament Deck needs 2 more"` (expected "E2E Tournament Deck, needs 2 more"); COLL-027 AC 85: `radio "Staples, On 2 of 2 cards"` (expected "Staples, on 2 of 2 cards"); IMP-081 (b): the fill row reads "Affectionate Poro, 2, From Card Inbox" (expected "…, 2, from Card Inbox"); COLL-116: 51a7235 moved the hidden ", " into the where-row deck link, so the link is named `"Kennen Tempo,"` (regression; it was "Kennen Tempo"); SYNC-084: the account menu status reads "…Try again., 43 changes not synced yet" (a comma after the full stop, which `statusText` itself avoids)

### Checks run
- **The guard works.** I removed `sr-zero` from `move-dialog.ts:59` and the guard failed with `shared/collection/move-dialog.ts:59: <span class="visually-hidden">, </span>…`. I reverted it with `git checkout`, so the tree is clean. Run alone (`--include` of the guard only), the spec fails to compile ("Cannot find name 'node:fs'"): it has no `/// <reference types="node" />`, and the full suite compiles only because other specs bring in the Node types. Note, not blocking.
- **V-008:** lint is clean. Unit: 216 files, 3334 tests pass, with no `NG0` and nothing unhandled (L-002).
- **Sweep (L-023), CDP `getFullAXTree` names plus `ariaSnapshot`, `E2E_PORT=4386`, real-card seed:** 85 views at 1440 and 87 at 390, in light and dark. It covered every chip route, deck detail for each of the 4 decks (Missing, up to 8 card details, rule check, editor, history and the version dialog), the editor tray at 390, the decks filters sheet at 390, 8 Collection card dialogs with their details open, Move with its From select for 3 cards, the select bar, Tags, the Type filter, Add cards, import (totals with an error line, review, the Replace removal confirm, then the fill step) and the account menu. No computed name has whitespace before `,`, `;`, `:` or ` . `. The OWN-170 (c) options read "Generated Binder, 1 copy" and "Jinx Aggro, 2 copies"; COLL-117 reads "E2E Tournament Deck, needs 2 more"; OWN-126 reads "Kennen Tempo, holds 3"; OWN-003 is exact; the version dialog reads "Dec 11, 2026, 08:39 AM, Before version history, Current"; the tray reads "Main Deck, 12 / 40, 12 cards"; "Type, 1 selected"; the decks filter reads "Ready to build, 0 decks". Rule check showed only "What was not checked" items with no verdict suffix.
- **Shapes I couldn't reach in the app (need two users or a badge count):** I built them in the live page from the compiled `app-meta-chip` (lead and `.gap`) and the global `.sr-zero`, then read them in Chrome:
  - trades row: "Ana, Round 2, 3h ago Give 2 cards, Get 3 cards, One-sided"
  - trade meta: "Round 2, Bea countered, 3 hours ago, Waiting for you"
  - trade line: "OGN-012, 4 of 5 can be sent, 1 in locked decks" (TRADE quote exact)
  - review item: "2 × Ion Arc, OGN-012"
  - Friends tab: "Friends, 3 waiting"
  - menu item: "Friends, 3 waiting for you"
  - real sidebar Friends link with the hidden text injected into its `.nav-label`: "Friends, 3 waiting for you" (FRND-003 exact)
- **Exact spec strings that fail** (all four runs, and in a dedicated Tags probe at 1440 and 390):
  - COPY-021 To rows (`move-dialog.ts:146` `.dest-name` / `.dest-note`, no separator; on `dev` the CSS `·` sat there): "E2E Tournament Deck needs 2 more", "Generated Binder Here now", "Generated Box not used for decks".
  - COLL-027 AC 85: "Sell Excluded from decks, On 1 of 2 cards", "Staples, On 2 of 2 cards", "Trade bait, On 1 of 2 cards". `bulk-tags.e2e.ts:183` expects the capital form too.
  - IMP-081 (b): "Affectionate Poro, 2, From Card Inbox".
  - COLL-116 where-rows (`card-dialog.ts:274`): `link "Kennen Tempo,"` and `link "Draven Midrange,"`, with the printing outside the link.
  - SYNC-084 (`account-menu.ts` chip lead after `sp.line`): "Couldn't sync. Your changes are saved on this device. Try again., 43 changes not synced yet".
- **Layout, compared with 10af123 by checking out its `web/src` temporarily and measuring the same views at 1440 and 390, dark theme:**
  - Unchanged: the zone heading gaps (9.5 px; Missing 7.6 px) and baseline, forced wrap at 390 (every chip on every heading starts at 0 px at widths of 1, 60 and 120 px), the sidebar Friends item (the label box is unchanged with the hidden text injected, which is 0 px wide), the rule check rows, the card dialog where-rows, the editor tray, and the Move dialog and its options. The Move option names are 0.2 to 1 px wider; nothing else moves.
  - One visible change: in the version dialog the "Current" chip now sits 7 px closer ([lead]=false). Its gap now matches the row's other gaps (12 px). Screenshots are in the scratchpad.
- **Targeted e2e (`E2E_PORT=4386`):** `no-space-comma-h1219`, `idea-b-h1217`, `deck-detail-section-bar`, `card-search`, `collection-places` and `redesign-h788`: 44 passed, 1 skipped, no flake (H-1218 and H-1220 tests included). The H-1106 PNGs were not rewritten. I deleted the probe specs and left no server on 4386 or 4387.
- **L-022:** `grep "·"` over `web/src/app` (every file type, outside `*.spec.ts`) finds code comments only.

### Notes (not failures)
- The builder's dialog sweep didn't catch the COPY-021, COLL-027, IMP-081 and COLL-116 names: a `/\s,/` sweep can't see a missing comma, a capital letter or a trailing comma. Check those strings with exact assertions.
- At 390 the version dialog's date line starts at x = 0 with no side padding, the same on 10af123 (pre-existing).
- The Move To row "Kennen Tempo Locked, complete" (a disabled locked deck) has no comma either; COPY-021 quotes no name for it.

## Retry 8
Branch `loop/board-2026-12-11-no-dot` (9d53ad9: hidden lowercase twins for the visible capitals, the where-row comma moved outside the `<a>`, no chip lead after a full stop, `shared/spoken-text.ts`, exact-name tests). Lessons applied: L-023 (Chrome computed names, spec strings compared character for character, full sweep plus the dialogs the diff touches), L-017, L-022, L-002, L-007.

2026-12-11 · H-1219 · PASS · wrapped chip at 0 px (account menu error and paused at 1440 and 390, the `.gap` is 0 px wide when wrapped), test "OWN-170 (d)" passes, sweep 0 hits, lint, unit 3336/3336, e2e 37/37 · none
2026-12-11 · H-1212 · FAIL · own CDP probe at 1440/390 in light and dark (Move, card where-rows, Tags Remove, import fill step, account menu in 6 states), builder sweep e2e, lint, unit, e2e · OWN-170 (c): the Move dialog's disabled To row (the From place) is named `radio "Generated Binder Here now"`, with no hidden ", " between the name and its second line (`move-dialog.ts:146` adds the separator only `@if (d.note && !d.disabled)`); the same applies to "Locked, complete", "Read-only" and "Tagged Exclude from decks" rows. Retry 7 listed "Generated Binder Here now" among the failing To names; OWN-170 (c) and Brief B3 say a row of name plus attribute that becomes one accessible name puts a hidden ", " between its parts

### Checks run
- **Exact names (Chrome, CDP `getFullAXTree`; content names read through a probe `aria-labelledby` element), all four combinations of 1440 / 390 and dark / light, the same result each time:**
  - COPY-021: `radio "E2E Tournament Deck, needs 2 more"` (exact). Also `radio "Generated Box, not used for decks"`, `radio "Card Inbox"`. **Fails OWN-170 (c):** `radio "Generated Binder Here now"`.
  - COLL-027 AC 85: `radio "Staples, on 2 of 2 cards"` and `radio "Trade bait, on 1 of 2 cards"` (exact).
  - IMP-081 (b): the fill row reads "Affectionate Poro, 2, from Card Inbox" (exact; ariaSnapshot `listitem: Affectionate Poro, 2, from Card Inbox`). Reached in the real flow: Paste "2 Affectionate Poro", Continue, Add cards.
  - COLL-116: the where-row links read `link "Jinx Aggro"` (no trailing comma; the regression is fixed).
  - SYNC-084, real failed state (Firebase blocked, 43 and 47 pending): "Couldn't sync. Your changes are saved on this device. Try again. 43 changes not synced yet". Chrome inserts the space at the `.gap` block, so the name matches `statusText` and the spec's no-comma-after-a-full-stop form exactly (the unit text "Try again.43" is jsdom only).
  - SYNC-084, other states (the real `AccountMenu` template in the live page, `statusParts` replaced through `ng.getComponent`, since a blocked-Firebase session has no uid and so never shows Offline): Offline "Offline, 43 changes not synced yet, changes are saved on this device"; Synced "Synced, 2 changes not synced yet, 9:41 AM"; Paused "Sync paused. Your changes are saved on this device. 1 change not synced yet"; Offline with nothing pending "Offline, changes are saved on this device".
- **Sweep (L-023):** `no-space-comma-h1219.e2e.ts` at 1440 and 390: 0 hits on every route and every dialog it opens (12 and 13 views, including Move and its select, Tags, Add cards, import totals, rule check, the version, the tray and the account menu). My own probe added the import fill step and the account menu states: no name has a space before a comma.
- **Visible change from the hidden twins:** none. The twins are absolute `.visually-hidden` 1 × 1 px boxes (Tags, the fill row, the menu second line). The new `.sr-zero` in the Move name is 0.5 px wide. Screenshots of Move, Tags, the fill step and the menu in each state look as before (scratchpad only). The only measured change: after a full stop the chip now sits 8.9 px from the text (the `.gap`) instead of 7.1 px (the transparent lead), a 1.8 px difference seen only when the chip fits on the same line.
- **V-008:** lint clean. Unit: 216 files, 3336 tests pass, with no `NG0` and nothing unhandled (L-002).
- **e2e (`E2E_PORT=4389`):** `no-space-comma-h1219`, `idea-b-h1217`, `deck-detail-section-bar`, `card-search`, `collection-places` and `bulk-tags`: 37 passed, no flakes (the H-1218 and H-1220 tests included). The H-1106 PNGs were not rewritten. I deleted the probe spec and left no server running.
- **L-022:** a literal grep for `·` and `&middot;` over `web/src/app` (`ts`, `html`, `scss`, `md`, `json`, outside `*.spec.ts`) finds only two comment lines (`deck-editor.html:47`, `trades-list.html:107`).

### Notes (not failures)
- The account menu reads the chip before the second line ("Offline, 43 changes not synced yet, changes are saved on this device"), following the visual order. The plain-text `statusText` puts the second line first. SYNC-084 quotes only the plain-text form (title and notices), so this is not failed. But the unit test titled "…("Offline, changes are saved on this device, 2 changes not synced yet")" asserts the other order, so its title misquotes what it checks.
- The hidden twins put both forms in `innerText` and in copied text ("Changes are saved on this device" then "changes are saved on this device"). Text selection is acceptable, as the caller said.

## Retry 9
Branch `loop/board-2026-12-11-no-dot` (27a4c8e, H-1219: `.sr-zero` on every Move To row with a second line, disabled ones included) against `origin/dev` (fde0295). The final run before the PR, under the orchestrator's rule (*default, proposed*): a visible regression or a failing test blocks; screen-reader wording nits with no visible change and no failing test are NIT notes. Lessons applied: L-023 (Chrome computed names, exact; full sweep plus every touched dialog; every Move row variant), L-017, L-022, L-002, L-020.

2026-12-11 · H-1219 · FAIL · lint, unit 3337/3337 (rerun), full e2e, emulator trades e2e · `redesign-h789.e2e.ts:291` (CAT-080) fails 4 of 4: `.panel-caption` reads "Rift Builder / Tournaments, Example. Example: an event's Top 8 …", expected "Rift Builder / Tournaments, Example" (51a7235 moved the hidden alt text inside the caption); `trades-two-user.emu.ts:597` (TRADE-111) fails on HEAD, passes on fde0295: `.closed-status` reads ", Accepted", expected "Accepted"
2026-12-11 · H-1212 · FAIL · same, plus own CDP probe at 1440/390 light and dark (43 to 44 views each, every touched dialog), visual comparison with fde0295 (178 screenshots per tree plus the 29 emulator trade screenshots), measurements · the two failing tests above; Move dialog From select (OWN-170 (c) / COPY-021): the right-aligned "1 copy" ends at the arrow, gap **0 px** at 1440 and 390 (`move-dialog.ts:64`, `.opt-attr` right = `.mat-mdc-select-arrow` left); deck detail meta line (OWN-010 (e)): "Not legal in Standard today" sits **2.5 px** above "Imported", "E2E Pilot" and "Rule check" (text bottoms 187 vs 189.5 at 1440 and 390, `align-items: baseline` with the flex `.legality`), on fde0295 all four share one text bottom

### Checks run
- **V-008:** lint clean. Unit, first run: 3336/3337, `dialog-history.spec.ts` "AC 12" failed (6 vs 7) while the base worktree's `npm ci` ran; the full rerun passed 3337/3337 and the spec alone passed 3 of 3. The branch does not touch that file: a load flake (L-002), not a failure. No `NG0`, nothing unhandled.
- **Full e2e (`E2E_PORT=4391`, 20.0 min):** 318 passed, 1 skipped, **1 failed**: `redesign-h789.e2e.ts:291` (above). Isolated `--repeat-each=3`: 3 of 3 fail. It is not a flake (L-020): the caption's text content now includes the hidden ". Example: …". The H-1218 and H-1220 tests passed this run.
- **Emulator trades (`trades-two-user.emu.ts`, two users, head on 4394 then fde0295 on 4395, same emulators):** head **fails** at line 597 (`toHaveText('Accepted')`, received ", Accepted", the chip's transparent lead); base passes (49 s). The 29 screenshots the test takes match base except for the intended changes (chips for "1 card", "Round 2", "Waiting for you", "Accepted"; stacked lines; no `·`).
- **Move dialog names (L-023, exact, CDP `getFullAXTree`, 1440/390 × light/dark, 8 cards each):** every To row with a second line reads `<place>, <second line>`: "Generated Binder, Here now" (disabled), "Kennen Tempo, Locked, complete" (disabled), "Generated Box, not used for decks", "E2E Tournament Deck, needs 2 more", "Draven Midrange, needs 1 more"; rows without one read the name alone ("Card Inbox"). 152 rows, 0 mismatches. Fixed.
- **Sweep (L-023):** /, /decks, /wishlist, /friends, /friends/trades, /privacy, /styleguide (closed and opened), /changelog, deck detail for each of 4 decks with Missing and 2 card details, editor (and its tray at 390), history and a version, rule check, /collection, 3 card dialogs with details open, Move for every card that offers it, the select bar, Tags and Tags Remove, the Type filter (1440), Add cards, import totals, review and fill step, and the account menu: **0** names with `/\s,/` and **0** visible `·` in `innerText` on HEAD (fde0295: 9 to 18 hits and 284 to 310 dot lines).
- **Visual comparison with fde0295 (full-page screenshots, same seed, reduced motion):** the changes are the intended ones (chips, stacked event / dates, rarity on its own line, /privacy dates on two lines, Move rows on two lines). Two regressions, measured above: the Move From select and the deck detail meta line baseline. Nothing else moved: home, wishlist, friends, collection, select bar, Tags, import, account menu, editor and styleguide look as before apart from the chips.
- **L-022:** `grep "·"` over `web/src/app` (`ts`, `html`, `scss`, `md`, `json`, outside `*.spec.ts`) finds code comments only.
- **L-017:** not re-measured for wraps (27a4c8e changes no chip CSS); the Move row second line sits under the name at 0 px in every screenshot.
- The H-1106 PNGs rewritten by the e2e run were restored. Probes, the base worktree and the emulator outputs are removed; no server left on 4391 to 4395, 9099, 8080 or 5001.

### Notes (not failures)
- NIT: the Move To rows read the visible capital: "Generated Binder, Here now", "Kennen Tempo, Locked, complete"; other hidden twins are lowercase ("on 2 of 2 cards", "from Card Inbox"). No spec quotes these two names.
- NIT: Retry 8's account-menu note still stands (chip read before the second line).
- The board rows stay as they are: H-1212 and H-1219 failed, so nothing is set to `done`.

## Retry 10
Branch `loop/board-2026-12-11-no-dot` (be165e7, H-1219: the Home and Tournaments text alternative moved after `.panel-caption`, which is now `display: inline`; the trades row's hidden ", " moved before the chip, with `[lead]=false`; an 8 px end padding on the Move select value; `.legality` set to `align-items: baseline` with the icon centred) against `origin/dev` (fde0295). This is the final run, under the same rule as retry 9 (*default, proposed*). Lessons applied: L-024 (full e2e, emulator suite, screenshots against the base with measurements), L-023 (Chrome computed names, exact; sweep), L-017 (forced wraps), L-022, L-002, L-020 (no flake to rerun).

2026-12-11 · H-1219 · PASS · lint, unit 3337/3337, full e2e 319/319 (1 skipped), emulator suite 7/7, Chrome probe at 1440/390 light and dark · none
2026-12-11 · H-1212 · PASS · same, plus Chrome computed names (figcaptions, Move, trades rows), `/\s,/` sweep, screenshots and measurements against fde0295, forced wraps, L-022 grep · none (the notes below are not failures)

### Checks run
- **V-008:** lint is clean. Unit: 216 files and 3337 tests pass, with no `NG0` and nothing unhandled (L-002).
- **Full e2e (`E2E_PORT=4393`, 20.2 min):** 319 passed, 1 skipped, 0 failed. This includes `redesign-h789.e2e.ts:291` (CAT-080), `no-space-comma-h1219` and the H-1218 and H-1220 tests. No flake this run, so L-020 did not apply. I restored the four `brain/07-Loop/H-1106-*.png` files the run rewrote.
- **Emulator suite (`npm run e2e:emulators`, Java 21, `E2E_PORT=4393`):** 7 of 7 pass. This includes `trades-two-user.emu.ts`, which checks TRADE-111 `.closed-status` "Accepted" at line 597.
- **Blocker 1, CAT-080 (Chrome, 1440/390 × light/dark):**
  - `.panel-caption` reads exactly "Rift Builder / Tournaments, Example" on /tournaments and on Home, and the same "<place>, Example" form on the other four Home panels.
  - Figure names, ariaSnapshot (identical in all four runs): "Rift Builder / Decks, Example. Example: a deck tile showing 55 of 66 copies available, and its stats: 31 cards, average might 2.4." The other panels follow the same pattern.
  - Chrome's own computation (CDP name of a probe `aria-labelledby` the figcaption) is "RIFT BUILDER / DECKS, Example. Example: …". The capitals come from the `.panel-bar` `text-transform`, which is also on fde0295.
  - There is no space before the "." in any of the 5 + 1 captions in any run. The `display: inline` change added no space.
- **Blocker 2, TRADE-111 (emulators, a probe copy of the trades test, 1440/390):**
  - The history row's chip text is "Accepted", and its link is named "Beamxj952mt, Accepted, just now You get 1, You give 2".
  - The open row reads "Beamxj952mt, New trade". The full tree has no `/\s,/`.
  - The gap from the name to the chip is 9.4 px. The chip text sits 1 px above the name's bottom, on the inline baseline.
  - Forced wrap of the name group to 60 and 40 px: the chip starts at 0 px (L-017).
  - In the screenshots the rows look right at both widths.
- **Blocker 3, the Move From select (all four runs, 2 cards each):** the gap from "1 copy" to the arrow is **8 px** (it was 0). The trigger height is unchanged at 24 px.
- **Blocker 4, the deck detail meta line (4 decks, all four runs):**
  - Every text bottom is equal: "Imported", "Not legal in Standard today" and "Rule check" all sit at 187 px at 1440.
  - On the tournament deck, "1st, Riftbound …", "E2E Pilot", "Source" and the verdict also sit at 187 px, with the dates on their own line.
  - The icon box (169.5 to 185.5) and the `.legality` box match fde0295 exactly.
  - Forced wrap at 390 (200 and 150 px): every item that wraps starts at 0 px.
- **Visual comparison with fde0295 (the same real-card seed, reduced motion, 1440/390 × light/dark), for every screen the commit touches:**
  - Home captions: the bar is 34.5 px high (33.5 on base, because of the chip). The caption text bottom and the chip text bottom match (24 px). The body follows the bar flush. At 120 px wide the chip wraps whole to the left edge.
  - The other touched screens: /tournaments, deck detail (4 decks), Move (dialog and open select) and the trades rows.
  - Spot-checks from retry 9: /decks, /wishlist, /collection, /friends, /friends/trades, /styleguide, /privacy, /changelog. They differ from fde0295 only by the intended chips and stacked lines.
- **Sweep (L-023, CDP `getFullAXTree` names plus ariaSnapshot, `/\s,/` and a space before ". "):** Home, /tournaments, 4 deck details, the Move dialog and its select, and the 8 spot-check routes, in all four runs. **0** hits on HEAD, and **0** visible `·` in `innerText` (fde0295: 95 to 101 dot lines). The only snapshot matches are /privacy lines that start with "." after a bold run ("text: . Rift Builder is not…"). That is ariaSnapshot formatting: Chrome's StaticText has no space there (on fde0295 it did).
- **L-022:** a literal grep for `·` and `&middot;` over `web/src/app` (`ts`, `html`, `scss`, `md`, `json`, outside `*.spec.ts`) finds code comments only.
- **Cleanup:** I deleted the probe files and the base worktree. No server or emulator is left on 4393 to 4395, 9099, 8080 or 5001. The tree is clean.

### Notes (not failures)
- **Visible but within Brief B3:** at 390 the Move From trigger now ends the place name with an ellipsis, "Generated Bind…". The name needs 132 px and has 130 px, because the 8 px end padding takes the 5.6 px of slack it had on e1da80a, where the name showed in full.
  - fde0295 showed "Generated Binder · 1 copy" in full.
  - B3 says the name "keeps its existing ellipsis" when the name and the attribute don't fit, and the open options show full names.
  - On e1da80a the same name was already cut at 375 and 360.
  - I judged this the designed fallback for the gap that was asked for, not a regression. RJ may prefer a smaller name-to-copies gap (12 px) at phone width.
- The emulator rows I shot in "dark" rendered light (the signed-in account's own theme wins over `prefers-color-scheme`). The chip is the shared `app-meta-chip`, whose dark contrast was measured in try 1.
- NIT: Chrome reads the Home and Tournaments captions in capitals ("RIFT BUILDER / DECKS, Example. …") because of `text-transform` on `.panel-bar`. This is pre-existing on fde0295 and invisible.
- NIT: the trades row link reads "…, just now You get 1, You give 2", with no comma between the time and the summary. This is unchanged by be165e7 and is the same form retry 7 checked.
- NIT: retry 9's Move To row capitals ("Generated Binder, Here now") and retry 8's account-menu order still stand.
