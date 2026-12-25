---
tags: [validation]
item: H-1790, H-1791, H-1792, H-1793, H-1794
as_of: 2026-12-24
---
# Validation H-1790 to H-1794: keyword tags and card symbols

## Summary
**PASS for all five, as of 2026-12-24.** H-1790, H-1791, H-1793 and H-1794 passed on try 2 (`0b82cf2a`, "Retry 1"); H-1792 on try 3 (`baf572b0`, "Retry 2"), after RJ chose the smaller runes inside tags. Not merged yet. The rest of this Summary and the Verdicts are from try 1.

**FAIL** for all five on try 1, at `58f7550c` (was `563e7eef`, message reworded, same content). **No code defect found.** The failures are missing proof: no full unit run or lint at HEAD, the comma sweep last failed and its fix is unrun, and parts of the Accept columns were never measured in a browser.

Limits of this run: no ng, vitest, Playwright, lint or tsc (low memory, one heavy test slot). Read, git, grep and `node` scripts only.

## Verdicts (try 1)
| Item | Verdict | What is missing |
|---|---|---|
| H-1790 | FAIL | affected e2e and unit at HEAD; 1440 light and dark look |
| H-1791 | FAIL | comma sweep (2 of 9 failed, fix unrun); looks of the four named cards |
| H-1792 | FAIL | unit and lint at HEAD; RJ has not seen it (release gate) |
| H-1793 | FAIL | sizes, gaps and selected look never measured; no before picture |
| H-1794 | FAIL | unit and lint at HEAD; real copy to clipboard |

## Checks run
| Check | Result |
|---|---|
| Unit, full | reused from the builder (`1adc55f6`): 4307 of 4308; WISH-095 alone 3 of 3 (H-1735). No `NG0` or unhandled error in the log (L-002) |
| Unit, trade specs | reused from the builder (`7031d182`): 265 of 265 |
| Lint | reused from the builder (`1adc55f6` only). The H-1771 merge changed code after it |
| Type check, build | reused from the builder (`7031d182`): first download 580.00 kB |
| Browser tests | reused from the builder (`7031d182`): 37 of 39 in six files; `card-symbols-h1792` 8 of 8. Not the full suite |
| A15 / SYM-030 (own, on the builder's build output) | main chunk holds no tag, symbol, color or energy circle code; initial total is main plus styles |
| Tokens (own, `data/cards.json`) | 9 two-domain cards with `[C]`, none without a domain; token types match SYM-022 |
| White on the four tag fills (own) | 4.69, 4.66, 4.63, 4.66 to 1; 3.04 to 3.08 on the dark dialog |
| Real art viewBoxes (own) | 16 names; 13 boxes are tight; the Fury, Body and Order plain-rune boxes have equal margins above and below (3%, 9%, 12%), so they stay centered. The browser test measures made-up shapes, not these |
| Image files in the diff (V-012) | none |
| Titles (L-007) | 30 MUST: only SYM-034 (procedure, can't be tested) and SYM-035 (footer unchanged, covered by the `app.spec.ts` footer tests) have no title. SYM-042 is covered by an `it.each` title, as claimed. ACs without a title: A15 (measured above), A18 |
| Spec meaning (CHECK lines) | SPEC-011, SPEC-014, SPEC-005, Design Direction and ADR-0018 agree with SPEC-022 on the changed requirements |

## The comma test change (`58f7550c`)
**Sound by reading; not proven.** The two hits were "Empowered , deal" where the page has a tag followed by ", deal". The change makes `app-keyword-tag` inline only while Playwright takes its snapshot, then removes the style. A real space in the text is still a text node and would still show. `card-text.spec.ts` (SYM-011) also asserts "Empowered, deal 2" with the switch on and off. Chrome's tree lists text pieces one by one, so its "no hit" says nothing here: the snapshot is the only browser guard. The negative check (a real space after a tag, and one at the end inside a tag, must fail the test) is written and **not run**.

## Failures
| Category | Check | Expected | Actual |
|---|---|---|---|
| not-verified | V-008 at HEAD | lint and full unit pass | last full unit at `1adc55f6`, lint at `1adc55f6` |
| test-fail | `no-space-comma-h1219`, 1440 and 390 | pass | 2 of 9 failed at `7031d182`; the fix is unrun |
| not-verified | H-1790 "affected e2e pass" | all affected files | 6 of the e2e files run |
| not-verified | H-1793 sizes, gaps, selected look, 1440 and 390, both themes | measured or pictured | neither |

## Not verified
- `cd web; npm run lint` and `npm test -- --watch=false`
- `cd web; npx playwright test no-space-comma-h1219`, then the negative check
- `cd web; npx playwright test` (full), and `npm run e2e:emulators` (`friends-two-user.emu.ts` opens Card facts)
- Switch off "as before": no before and after pictures (the builder's script failed). A10 and A14 rest on DOM assertions.
- Filters and chips: 20 and 18 px, 8 and 4 px gaps, 44 px rows and pills, disc and selected look (no test measures them).
- H-1790: tags at 1440, light and dark, by eye; the longest tag at 390 and 200% text.
- A17: inside a tag only the number 1 is measured (0 to 12 in card text; in Card facts only energies in the data).
- A18: Tab order, card tiles, deck rows, Deck stats unchanged.
- Copy to clipboard and a screen reader: only `textContent` is asserted.
- Blighted Battleaxe and Akali, Brash have no card text test; the parsing code puts their costs where the brief says.
- A person looking at all 16 drawings for a logo (SYM-033).

## Notes (not failures)
- Brief H-1790 section 2 says a long name wraps inside its tag; the build keeps every tag on one line (`white-space: nowrap`), as Brief H-1791 section 6 says ("one unbroken piece").
- Brief H-1791 section 6 wants punctuation to stay with a tag. Nothing in the code holds a comma to the tag before it; check whether it can start a line.
- The fills and disc colors live in the card text code, not in `styles.scss` as both briefs say.

## Proposed board rows
- P1, builder: **Finish the proof for H-1790 to H-1794.** Accept: at HEAD, lint, full unit and the full e2e suite pass; the comma sweep passes and its negative check fails it; filter and chip sizes and gaps measured at 1440 and 390, light and dark; before and after pictures with the switch off match.
- P3, ui-engineer: **Tag wrapping and punctuation.** Accept: the two briefs agree on wrapping, and a comma or period after a tag is shown to stay on its line or the rule is dropped.

## After try 1 (author, 2026-12-24)
Tests added for the gaps above, **not run yet**: filter and chip sizes, gaps and selected look at 1440 and 390 in both themes; numbers 0 to 12 inside a tag; a comma stays on its tag's line at 111 widths; no control in the card text; Blighted Battleaxe and Akali, Brash. Still open for try 2: lint, unit, the comma sweep and its negative check, before and after pictures, the other browser test files, and a person looking at the 16 drawings.

## Review after try 1 (author, 2026-12-24)
Four fresh reviewers read the branch: code, accessibility, older browser tests, new tests. No serious fault. Fixed, **not run yet**: a mark touching a tag or symbol ("+", a comma, a bracket) stays on its line; a filter chip grows with its symbol at 200% text; a tag prints with its fill. The tests now also check names lining up, selected options, tag height, joined tags in forced colors, copied text, all 23 grouped keywords and every number's drawing.

- **Known, stays (SYM-025):** in card text the Order (2.05) and Body (2.99) runes and parts of the rainbow (yellow 1.79, green 2.99 on white) are under 3:1. White on the four tags is 4.63 or more.
- **Wrong, corrected after Retry 1:** this said the shorter Fury, Body and Order runes inside a tag were on purpose. It was the author's own choice; no spec, brief or word of RJ's allowed it.
- **No test:** a friend's Wishlist reminder drawing `[C]` by the open card; forced colors in filters and chips; dark theme symbols on paper; a real screen reader.

## Proof for try 2 (author, 2026-12-24)
Everything marked "not run yet" above has now run. The numbers were checked against the raw reports.

| What | Result | Where |
|---|---|---|
| Lint, build, full unit at `cfc87f5b` | clean; first download 580.00 kB; 4,321 of 4,321 | GitHub run 51724730794 |
| Emulator tests at `cfc87f5b` | 42 of 42 | same run |
| Browser tests at `cfc87f5b` | 418 passed, 1 skipped, 4 failed: two A17 tests (test fault, fixed in `bd076d12`); `cold-load:30` and `bulk-tags:144` act too early, not from these items (H-1750) | same run |
| Changed browser tests at `bfe1e0b8` | `card-symbols-h1792` 70 of 70 (14 tests, 5 times); `collection-price-h1733` 8 of 8 | GitHub run 51729365056 |
| Comma test, negative check | a real space after a tag, and one inside a tag, each fail it | laptop, `cfc87f5b` |
| Switch off against `88864612` | 110 of 110 pictures identical, no pixel difference allowed: page, menus or sheet, chips and the Card facts lines of 7 cards, 1440 and 390, both themes | laptop, development builds |
| Switch on | 50 pictures; the author looked at 11 | laptop |

- Outside `brain/`, `bfe1e0b8` differs from `cfc87f5b` only in those two browser test files.
- The A17 test measured joined tags across two lines, because the hidden space between them may break the line on purpose. In the close-up they sit side by side, 3 to 4 pixels between the full colors (2 px plus a blended edge pixel on each side).
- No logo in the 16 drawings on the styleguide picture (author's look, SYM-033).
- The 14 camera test files and `prices-h1513` last ran at `dcff82f3` (GitHub run 51722383451): 396 passed, 1 skipped, 1 failed. The failure is `camera-scan-low-confidence-h1710:58` (390): the picker opened after 0.86 s instead of 2.5 s. These items don't touch the scanner's files. Since that run, the only app change outside tests is 4 lines in `collection-page.ts` (H-1733).

## Retry 1
Validator, 2026-12-24, at `0b82cf2a` (code as `bfe1e0b8`). **H-1790, H-1791, H-1793, H-1794: PASS. H-1792: FAIL**, one failure. Reading only: no test was run by the validator; runs are reused from their raw reports.

| Check | Result |
|---|---|
| Runs belong to the commits named | yes: each GitHub commit adds only workflow and script files to `cfc87f5b`, `bfe1e0b8` or `dcff82f3` |
| Lint, build, unit | reused from GitHub (`cfc87f5b`): clean; 580.00 kB; 4,321 of 4,321. `NG0912` (Shell) and `NG0955` (move-dialog) in the log are from files not changed here |
| Emulator tests | reused from GitHub (`cfc87f5b`): 42 of 42 |
| Browser tests | reused from GitHub (`cfc87f5b`): 418 passed, 4 failed, 1 skipped, 59 files; `no-space-comma-h1219` 9 of 9 |
| Two changed test files | reused from GitHub (`bfe1e0b8`): `card-symbols-h1792` 70 of 70, `collection-price-h1733` 8 of 8 |
| Camera files and `prices-h1513` | reused from GitHub (`dcff82f3`): 396 passed, 1 skipped, 1 failed. Since then only a change detection call in `collection-page.ts` changed in the app |
| Comma negative check | reused from the laptop: both fail with "Empowered , deal", as they should |
| Switch off against `88864612` | reused from the laptop: 110 pictures, zero tolerance, 4 of 4 tests pass. The base build has no tag code and the off build has the switch at false, so the comparison is real |
| Pictures (own look, 390 first) | 13 with the switch on, 1 base: tags, joined tags, costs, chips, menu, sheet and Token as in the briefs; no logo among the 16 drawings (SYM-033) |
| `.keep` wrappers (own reading) | no text lost or doubled (tested over all cards); the widest unbroken piece is about 300 of 358 px at 390 and 200% text (estimate) |

**The failures in those runs**
- A17 (2): a test fault. The gap was measured across two lines (2,520 and 5,037 px). The fix keeps the 2 px check, so a wrong gap still fails.
- `cold-load:30`: not from this branch. The same error on Test draw (run 51723127072), which has no icon code; the test reads the page before it is there. H-1750.
- `bulk-tags:144`: not from this branch. 15 of 15 on `cfc87f5b` (run 51727047880). H-1750.
- `camera-scan-low-confidence-h1710:58`: not from this branch. The same failure on Test draw, cut from dev without icon code (0.92 s, run 51723127072), and on the scanner branch (0.90 s).

### Failure
| Item | Category | Check | Expected | Actual |
|---|---|---|---|---|
| H-1792 | spec-drift | SYM-026, A17, Brief H-1791 section 6: plain runes inside a tag | the symbol is as high as the circle beside it, within 0.5 px, also at 200% text; its box fits the visible edges | `markBox` in `symbol-art.ts` is square for three runes, with empty space above and below. At 14 px text the box is 15.2 px; Order is 11.5 px (3.7 short), Body 12.4 (2.8), Fury 14.3 (0.9). Double at 200% |

- Seen on real cards: Order on Noxian Emissary and Shady Spectacles, Body on Boneshiver, Fury on Blighted Battleaxe. Calm, Mind, Chaos and the other 10 drawings are tight.
- The author calls it "on purpose", but no spec or brief says so; the type's own comment asks for a tight box. RJ asked for level symbols.
- **The tests can't see it:** the made-up runes fill their box, and the browser test compares boxes. Try 1 saw these margins and only checked the centering.
- Not affected: the middle line, the gaps, and runes outside tags (round discs).

### Notes (not failures)
- Runes and rainbow under 3:1: SYM-025 allows it in words.
- Card facts can't be measured at 11: no card has that energy. The circle drawing is checked for 0 to 99 without a browser.
- The four untested points don't block: forced colors in filters and chips use the same component as the tested card text; the others are not in an Accept cell.
- RJ has not answered on the pictures. That holds the release (H-1792), not this check.
- `574caee2` is not in this branch; its files are to be rerun after the merge.
- Not verified, doesn't block: `cd web; npx playwright test cold-load --repeat-each=4` on this branch.

### Proposed board row
- P1, from validator, owner builder: **Runes inside a tag as high as the circle beside them (SYM-026).** Accept: a test on the real art file fails if any of the 16 drawings has more than 1% of its box height empty above or below; Order, Body and Fury pass it; tags with them still fit at 390 and 200% text. If RJ prefers the smaller runes, `spec-writer` adds that exception to SYM-026, A17 and Brief H-1791 section 6 instead, and the test names the three.

## After Retry 1 (author, 2026-12-24)
The boxes of Fury, Body and Order in `symbol-art.ts` now fit their visible edges, so inside a tag they are as high as the circle beside them. The drawings themselves are unchanged. New `symbol-art.spec.ts` checks all 16 real drawings; by the same calculation outside the test, only those three failed before and all pass now. At `7b5e348d` on GitHub (run 51731694246): lint and build clean, 580.00 kB; unit 4,337 of 4,337, the 16 new ones included; `card-symbols-h1792` 14 of 14.

- At 14 px text a Fury rune inside a tag is 1.0 px wider than before, Body 3.4, Order 4.9; double at 200%. No tag has more than two of them (Ambessa, Respected and Feared; Gangplank, Naval).
- The page RJ approved ("Looks great! Let's get it started") showed only Fury inside a tag, 0.9 px short. RJ hasn't seen Body or Order in one, in either size.

Drawn heights with the real icons inside a tag, measured in the browser at 390 wide (laptop, development build of `7b5e348d`; before = `cfc87f5b`):

| | 100%: before | 100%: now | 200%: before | 200%: now |
|---|---|---|---|---|
| Energy circle | 15.16 px | 15.16 | 30.31 | 30.31 |
| Order | 11.45 | 15.15 | 22.90 | 30.31 |
| Body | 12.40 | 15.15 | 24.80 | 30.31 |
| Fury | 14.26 | 15.14 | 28.52 | 30.30 |

All share the circle's middle line. The longest tag (Ambessa, Respected and Feared) is 295.6 px wide at 200% text in a dialog of 380; nothing scrolls sideways. RJ then chose the smaller size, see the next section.

## RJ chose the smaller runes (author, 2026-12-24)
Shown before and after pictures, RJ first wrote "keep the after version for the runes", then "Actually no, let's keep it at it current size", and on being asked which was meant: "The way it is now, smaller than the number. If I remember correctly, it's that way on official cards". So the smaller size stays.

- **Code:** `symbol-art.ts` is byte for byte the file Retry 1 looked at (`0b82cf2a`); the change of `7b5e348d` is taken back. A try 3 on `7b5e348d` was stopped without a result.
- **Spec:** SYM-026 and A17 (SPEC-022 0.2.0) have the exception for Fury, Body and Order inside a tag. Fury is the orchestrator's reading, not RJ's words.
- **Test:** `symbol-art.spec.ts` now fixes the drawn height of those three (0.941, 0.818, 0.756 of the circle) and still wants the other 13 to fill their boxes. By a separate calculation the tall boxes of `7b5e348d` would fail it. Run on GitHub at `baf572b0`: 16 of 16.
- **Browser measurement with the real icons:** the "before" columns above are this size.
- **Official cards:** Order and Body are lower than the circle on the Vendetta cards measured, Body almost as high on Boneshiver, Fury about as high ([[Riot Card Design Elements 2026-12-24]]).

## Retry 2 (H-1792)
Validator, 2026-12-24, at `baf572b0`. **H-1792: PASS.** No failures. Reading and short `node` scripts only: no test was run by the validator; runs are reused from their raw reports.

| Check | Result |
|---|---|
| Code | `symbol-art.ts` is the same file (git blob `3c05e30d`) at `cfc87f5b`, `0b82cf2a` and `baf572b0`. In `web/` since `0b82cf2a`: only the new `symbol-art.spec.ts` and a comment in `symbol-art.types.ts` |
| Real art (own calculation, exact curve edges) | Fury 0.9410, Body 0.8181, Order 0.7556 of the box: 14.27, 12.40, 11.45 px of 15.16. Centered and as wide as the box within 0.01 px. The other 13 fill theirs within 0.01 px, also at 200% |
| Would the new test fail? | yes: the tall boxes of `7b5e348d` fail for Fury, Body and Order (height). For each of the 16, a box that cuts off 5% of the height or width, moves the drawing by 2%, or changes the ratio by 2% fails too |
| Its path reader | the file uses M, L, H, V, C, Z and m, q, c, v, h, z, all handled; its edges match the own calculation within 0.0005 units |
| Spec, both brief sentences, Spec Index, pins | agree with each other and the code. The three specs that pin SPEC-022 say 0.2.0. RJ's words are exact; Fury, ratios, sizes, width and gaps are *default, proposed* in SYM-026, Open question 3 and the changelog. Nothing says Riot allows the icons |
| Research section | the parts match its pixels; the 9 cards, numbers, domains, costs and image host match `data/cards.json`; date and method given; the sentences stay within the table. The pixel heights were not measured again |
| Lint, build, unit | reused from GitHub (`baf572b0`, run 51733497541; its branch adds only 3 workflow and script files): clean; 580.00 kB; 4,337 of 4,337, `symbol-art.spec.ts` 16 of 16. Only `NG0912` and `NG0955`, as in Retry 1 |
| `card-symbols-h1792` | reused from GitHub (`baf572b0`, same run): 14 of 14 |
| Heights in the browser, real icons, 390 wide | reused from the laptop (`cfc87f5b`, same art file): circle 15.16, Fury 14.26, Body 12.40, Order 11.45; double at 200%; same middle line and width; nothing scrolls sideways |
| Full browser and emulator runs | still reusable from GitHub (`cfc87f5b`): outside `brain/`, only two browser test files, the new unit test and that comment changed since. `card-symbols-h1792` ran again here, `collection-price-h1733` at `bfe1e0b8` |
| Pre-check | 8 FAIL lines, all outdated pins in Camera Card Scan and board row H-640, not from this item |

### Notes (not failures)
- The comment above `LOWER` in `symbol-art.spec.ts` puts RJ's "smaller than the number" over all three runes; RJ's words cover Order and Body. The spec has it right.
- "Not run yet" in the section above is out of date: the test ran in run 51733497541.
- RJ sees the icons before the release: still a release gate.
