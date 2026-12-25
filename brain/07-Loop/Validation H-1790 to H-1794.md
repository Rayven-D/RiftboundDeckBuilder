---
tags: [validation]
item: H-1790, H-1791, H-1792, H-1793, H-1794
as_of: 2026-12-24
---
# Validation H-1790 to H-1794: keyword tags and card symbols

## Summary
**FAIL** for all five at `58f7550c` (was `563e7eef`, message reworded, same content). **No code defect found.** The failures are missing proof: no full unit run or lint at HEAD, the comma sweep last failed and its fix is unrun, and parts of the Accept columns were never measured in a browser.

Limits of this run: no ng, vitest, Playwright, lint or tsc (low memory, one heavy test slot). Read, git, grep and `node` scripts only.

## Verdicts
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
- **On purpose:** inside a tag, wide runes (Fury, Body, Order) are shorter than the circle beside them, so they don't look bigger than the others.
- **No test:** a friend's Wishlist reminder drawing `[C]` by the open card; forced colors in filters and chips; dark theme symbols on paper; a real screen reader.
