---
tags: [loop, validation]
updated: 2026-12-26
---
# Validation H-2000, H-1943 (parts 2, 3, 5), H-1981

Branch `loop/home-real-cards`, app at `a0ccd3b1`, base `origin/dev`. `d4d2b169` on top changes only
`web/e2e/home-real-cards-h2000.e2e.ts`. No build, server, browser, emulator or unit run was started by the validator:
all test results are **read from GitHub** or from the saved emulator log of the builder's session.

## Verdicts
| Item | Verdict |
|---|---|
| H-2000 | **FAIL**: one untested requirement clause, missing brief evidence, stale live notes. No wrong app behaviour found. |
| H-1943 (2, 3, 5) | **PASS pending** a green round on `d4d2b169` |
| H-1981 | **PASS** |

## Checks
| Check | Result | Source |
|---|---|---|
| Types, types:e2e, lint, build at `a0ccd3b1` | green | GitHub run 51906171466 |
| Home page files at `a0ccd3b1` | 48 passed, 1 failed (H-1943 at 320, below) | same run |
| HOME-061 five times at `a0ccd3b1` | 5 passed | same run |
| Unit tests at `a8fa95f7` | 5348 passed, 1 todo (CAT-080 AC 28), plus 2 passed in the second configuration | GitHub run 51904009924 |
| Camera and deck browser files at `a8fa95f7` | 566 passed, 8 skipped | GitHub run 51904031619 |
| Other browser files at `66d667e6` | 184 passed (62, 29, 65, 28), 1 failed (width at 1024, fixed since), 1 skipped | GitHub run 51902381387 |
| Emulator files at `66d667e6` | 12 passed (10, 1, 1) | same run |
| Emulator files, app code of `2c7a4641` | 6 passed (5 + 1) | saved log on the builder's PC |
| Home files at `2c7a4641` | 44 passed, 1 failed (HOME-061 at 700; green at `a0ccd3b1`) | GitHub run 51904975612 |
| Example deck (own script over `data/cards.json`, `data/banlist.json`, the 5th place note) | legal: 40 main with champion, 10 sideboard, 12 runes, 3 battlefields, no banned card, no copy over 3, domains Fury and Mind; only change from the published list is 3 Brynhir Thundersong to 3 Void Seeker | validator |
| Example numbers (same script) | 40 counted, average might 1.8, energy bars and split 17/23, 5 missing, wishlist 3 and 2, fan 0/1/3 of 3, rail 4+61+40+10 = 115 | validator |
| Six pictures | default base printings, not banned, Riot addresses; no picture file in the diff | validator |
| Top 8 placings against [[Tournament Results]] | match | validator |
| RJ quotes: SPEC-017 against brief section 0 and question 1 | match (the two option labels quoted in SPEC-017 are not in the brief and could not be checked) | validator |
| Extracted guide chain, scan strip card, friend tile face (diff read) | markup, labels and style declarations carried over; a reading, not a run | validator |
| Every SPEC-017 MUST has a test title (31) | yes | validator |
| Pictures with Riot's art (1440, 390, 320 and 360 at 200 % text) | readable; no panel fault seen | builder's saved pictures |
| No secret, e-mail or PC path in added lines; no Firebase import in Home | clean | validator |

## The failed test on `a0ccd3b1`
The trace in the job log shows the helper scrolling 0 to 6,752 px in both passes at 320 px, then returning to the top.
The page at 200 % text is far longer (about 12,900 px in the saved picture at 390). The 11 places left are the 3 friend
pictures and 8 placings, which only load near the screen. So the height was read once, too early: a test fault, not an
app fault. `d4d2b169` waits for the font size and reads the height at every step. The same test at 320 passed at
`2c7a4641` with the same panel code. It stays **PENDING** until the new round; its pictures pass did not finish on
`a0ccd3b1`.

## What no green run covers
- Full unit run: last at `a8fa95f7`. Since then `home-page.scss` and `ownership-fan.scss` changed, and some unit specs
  read style files. Run `npm test` on the final code.
- `motion`, `cold-load`, `footer-riot-h1187`, `wishlist`, `whats-new-h1507`, `tag-editor`, `prices-h1513`,
  `no-space-comma-h1219`, `button-wrap-h1842` last ran at `66d667e6`; `shell-home-h1420` and `redesign` at `a8fa95f7`.
  Those that open Home have not seen the later two style changes.

## Failures
| Category | Check | Expected | Actual |
|---|---|---|---|
| traceability | HOME-040, AC 6 "downloads no card data file" | a test that fails if Home fetches card data | unit test checks only Home's direct imports and `fetch` (card data loads by dynamic `import()`); the browser test filters Firestore and Google requests only. Behaviour looks right: the builder's first visit measured 1.49 MB besides pictures, less than `cards.json` (3.5 MB) on the dev server. |
| over-claim | Brief sections 4 and 6.9 ("look as before", bundle compare) | before and after pictures of scan strip, New deck chain, friend tile, `/tournaments`; Home chunk size compared | neither is saved; only after pictures of Home and Tournaments |
| spec-drift | [[Accounts and Sync]] lines on Tournaments and Home's last band | the real Top 8 panel | "the example Top 8 panel or the list" (its AC) and "keeps its heading, text and example panel"; SPEC-017 "Impacts" does not list them |
| docs | SPEC-017 0.3.0 changelog | names every changed requirement and AC | leaves out HOME-061 and AC 9, both with a new v0.3.0 clause |
| docs | [[Design Direction]] | current wrapper and panel behaviour | `figure[app-top-eight-example]`, caption "... example", and "Top 8 events open and close smoothly" |

## Notes
- H-1981: nothing opens any more, so the row's purpose (no motion with reduced motion) is met and its "still eases"
  clause no longer applies. Its test passed at `a0ccd3b1`; no test or spec claims an opening animation.
- H-1943 part 2: the Home tile is gone. Nothing shows the Decks list tile, which the row also named, was looked at.
- CAT-080 AC 28 is only an `it.todo`: no event loading is built yet.
- New deck passes the reason id to the step chain, but no test on that page asserts it (L-043).
- HOME-064's "composed" test measures Collection, Wishlist and Add cards only.
- [[Tournament Results]] (`unverified`, as of 2026-11-24) and the ban list (checked 2026-11-24) are older than 14 days
  (V-006); not changed by this branch.
- Unit output has NG0912, NG0955 and NG0956 warnings; none comes under a test of a changed file. Not compared with base.

## Proposed rows (for the bookkeeper)
| ID | P | Owner | Item | Accept |
|---|---|---|---|---|
| H-2001 | P1 | builder | HOME-040 / AC 6: no test fails when Home downloads card data | A named test, signed in and out, scrolled to the end, fails when card data is requested |
| H-2002 | P1 | builder | H-2000: brief 4 and 6.9 have no evidence | Before and after pictures of the four surfaces show no difference (Tournaments: the intended one); Home chunk sizes before and after noted |
| H-2003 | P1 | spec-writer | SPEC-010 still says "example Top 8 panel"; SPEC-017 changelog misses HOME-061 and AC 9 | Both say what is built |
| H-2004 | P1 | ui-engineer | Design Direction still describes the old Top 8 panel | Wrapper name, chip and "always open" match the build |
| H-2005 | P3 | builder | New deck: locked step tags' reason has no test | A test fails if `aria-describedby` is not passed |
| H-2006 | P3 | builder | Decks list tile at 200 % text on phones not checked (H-1943 part 2) | Readable at 320, 360, 390 with a picture |
| H-2007 | P3 | researcher | Tournament and ban notes older than 14 days; RC North America was Dec 11 to 13 | Notes refreshed; rows filed if Home or CAT-080 must change |

Proposed ledger line: 2026-12-26, H-2000 FAIL (traceability, over-claim, spec-drift, docs), H-1943 PASS pending the
`d4d2b169` round, H-1981 PASS.
