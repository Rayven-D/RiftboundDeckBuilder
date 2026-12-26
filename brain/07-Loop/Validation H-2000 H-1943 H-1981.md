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

## Retry 1
Code at `fbf8541f` (merged with dev `2d81c06a`, run 13). The validator ran no build, server, browser, emulator or unit
test: every test result is **read from GitHub**. The merged `ci/*` commits differ from the branch only in workflow files,
helper scripts and, for the comparison, its own temporary test.

| Item | Verdict |
|---|---|
| H-2000 | **FAIL**: a new build warning, and two IDs missing from a changelog. The comparison of three shared parts is **PENDING**. No wrong app behaviour found. |
| H-1943 (2, 3, 5) | **PASS** |
| H-1981 | **PASS** (carried over) |

### The five points
| Point | Result |
|---|---|
| 1. HOME-040, AC 6 | **Settled.** The test looks for any script or data file with over 50 card pictures named in it, signed out and in, to the end of the page. Its control on Collection saw `/chunk-AHCK2WFX.js` (run 51908776054). |
| 2. Comparison, brief 4 and 6.9 | Size **settled**, Tournaments **settled but for 3 pixels**, scan strip, New deck steps and friend tile **PENDING**. See below. |
| 3. SPEC-010 0.50.1, SPEC-005 0.55.1 | **Settled.** No "example" Top 8 and no Home deck tile left in either; pins follow. |
| 4. SPEC-017 0.3.0 changelog | HOME-061 and AC 9 are in. **Still missing: HOME-004 (`/friends` gated) and HOME-051 (new button labels)**, both changed against dev. The first pass missed these two. |
| 5. Design Direction | **Settled**: wrapper name, "Real results" chip, always open. |

### The comparison (run 51908462231, dev `2d81c06a` against `3111fc3e`)
- **Scan strip, New deck steps, friend tile: PENDING.** All 20 tests stopped on the old build's first load, before any
  picture. The builder's cause: the dev servers started with CI on, so the test's block missed the renamed Firebase files.
  The workflow fits that (only the test step clears `CI`). A corrected run, `4289600c`, was not judged here.
- **Tournaments without the panel:** 0 differing pixels at 390 light, 390 dark and 1440 light. 1440 dark: 3 pixels at
  x 271, y 93 to 95, at most 6 of 255, on the sidebar's edge; not visible, cause not known. The old build twice gave 0
  and the changed style gave 1,559 to 2,077, so these zeros can be trusted. The panel itself is 85 px shorter.
- **Size:** Home's file 7.04 to 9.80 kB gzip (+2.76; 23.21 to 35.22 kB plain). All scripts together +8.77 kB gzip, so
  also with the new shared files the brief's 15 kB limit holds. Start files +0.07 kB.
- For the next run: the test asks for the control in only one state of a part. Read the control number of every state; a
  zero beside a control of 0 proves nothing.

### Checks
| Check | Result | Source |
|---|---|---|
| Unit tests (`npm test`) | 5348 passed, 1 todo; 2 passed in the second configuration | run 51908185157 (`3111fc3e`) |
| Types, types:e2e, lint, build | green, build with a new warning (below) | runs 51908185157, 51908776054 (`fbf8541f`) |
| `home-real-cards-h2000` | 31 passed | run 51908185157 |
| H-1943 at 320, ten times each with and without pictures | 20 passed | run 51907393655 (`d4d2b169`) |
| Buttons and phone text; motion and cold load; wishlist and tags; what's new, prices, commas | 32, 28, 20, 45 passed | run 51908185157 |
| Home and footer | 34 passed, 1 failed: the HOME-040 control, fixed in `fbf8541f` | run 51908185157 |
| `home-h787` | 15 passed | run 51908776054 |
| Emulators, `friends-two-user` | 10 passed | run 51908185157 |
| The cause of the old H-1943 failure | confirmed: 5 of 20 failed; page height first read as about 6,800 px, really 13,954 | run 51907187021 |
| Merge kept both sides | yes: run 13's app files are as on dev except one comment in `styles.scss`; `button-wrap` is dev's file plus the picture answers; in the six specs both sides changed, only versions, pins and the intended lines differ | validator |
| Pre-check | 1 FAIL (H-640, already outdated on dev), 3 WARN | validator |

`3111fc3e` to `fbf8541f` changes only `home-h787.e2e.ts`, which has its own green run, so all of these results hold.

**Not run on the merged code:** the camera, deck editor and guided deck files, `redesign-h788` and `h789` (last green at
`a8fa95f7`), `lift-still-h1898` and the other emulator files (`66d667e6`). Run 13 changed the search row, the floating
button, `deck-tile`, `app.scss` and `styles.scss` since. Of the app files the two sides share only `styles.scss`, so a
clash is unlikely, but that is a reading, not a run.

### Failures
| Category | Check | Expected | Actual |
|---|---|---|---|
| build | Build against dev, as for H-1679 | no new warning | `home-page.scss exceeded maximum budget`: 10.05 kB, 50 bytes over 10 kB. The source is 12,576 bytes, on dev 8,985. Already in run 51906171466; the first pass missed it. |
| docs | SPEC-017 0.3.0 changelog | names every changed requirement | leaves out HOME-004 and HOME-051 |

### Rows
Settled: H-2001, H-2004, H-2006 (`phone-text-h1943` reads every word of the Decks tiles at 320, 360 and 390). Stay: H-2002
(only the three pending parts and a second look at Tournaments 1440 dark), H-2003 (only HOME-004 and HOME-051 in the
changelog), H-2005, H-2007. New:

| ID | P | Owner | Item | Accept |
|---|---|---|---|---|
| H-2010 | P1 | builder | H-2000: `home-page.scss` is 50 bytes over the style budget | `npm run build` gives no budget warning for it; the budget is not raised |

## Retry 2
H-2000 only, at `6280c985` (runs 14 and 12 merged in). Again no test or build was run by the validator: results are
**read from GitHub**, the rest is reading.

**Verdict: PASS.** H-1943 and H-1981 stay PASS.

| Point | Result |
|---|---|
| 1. Style budget | **Settled.** No budget warning in runs 51911921275 and 51912175273; `angular.json` is as on dev. Both removed paddings were repeats: from 40.01rem up `.hero` already has space-6 top and bottom, below that space-5 and space-6, and no other rule sets them. |
| 2. SPEC-017 changelog | **Settled.** Every changed HOME ID and AC is named, checked against the diff with dev. |
| 3. Comparison, brief 4 and 6.9 | **Settled**, with one accepted difference. Below. |
| 4. `6c603135` | **Right cause, right fix.** Below. |
| 5. Home's own steps bar | Breaks no requirement. Below. |
| 6. Merges | **Nothing lost.** Every added line of either side is in the result, apart from version and pin lines; files changed on one side only are as on that side, except Home Page's SPEC-020 pin (0.11.0 to 0.12.0, right). All Spec Index versions match the specs. |

### The comparison (run 51911115763, dev `2d81c06a` against `7022398a`): 21 passed, 3 failed
- All 68 states are drawn, each with its own control seen (631 pixels or more), so every zero counts.
- Scan strip, friend tile, New deck steps: 0 differing pixels in every state.
- **New deck, Champion, 390, both themes, red:** the old build differs from itself by 42 and 43 pixels. The new build was
  taken twice: once the same as the old one, once off by exactly those 42 and 43. So the picture has two forms in both
  builds; the author's explanation holds.
- **Tournaments 1440 dark, red:** 3 pixels, at most 6 of 255, on the sidebar's edge. The same 3 in both takes and in the
  first run, so it is a real, repeatable difference and not noise. It can't be seen; accepted by the orchestrator, cause
  unknown.
- Size: Home 9.79 kB gzip, was 7.04 (+2.75; the brief allows 15).
- `7022398a` has the same templates and styles for the four parts as `6280c985`. Since then only scan reading, prices,
  import, collection and the refused Back changed.

### The cause of the New deck difference
On dev `.chain li` (`flex: 1 1 auto`) was stronger than `.at` (`flex-grow: 3`, then `1`), so those two lines never
worked. In `guide-chain.scss` the rule is a plain `li`, weaker than `.at`, so the open tag grew three times as fast.
Without the two lines every tag grows by 1 at every width, as on dev. The new `shares` check would fail on the old
fault; it passed at 320, 390, 768, 1024 and 1440.

Other rules that moved, read one by one against dev, hover, focus, forced colors and all widths included:
- `guide-chain.scss`: only `ol` and `li` lost strength. Nothing else sets their other values, no app-wide rule names them.
- `scan-strip-card.scss`: the frame moved to `:host`. The scan screen sets only the entrance on `.strip`, and
  `.strip .strip-price` still reaches the price.
- `friend-tile-face.scss`, `_tile.scss`: same selectors, same order.

No second case found. New deck at 320, 768 and 1024 was not compared by picture.

### Home's steps bar (run 51911483465)
After the fix the open tag at 1440 is 180.5 px and the others 96.5; at 1024 156.1 and 72.1; at 430 138.7 and 54.7. The
name is whole, nothing sticks out, at all seven widths; 320 shows marks only. HOME-020, 041, 063 and 064 and the brief
give no share or width for the tags. HOME-020's test passed after the fix. The two failures at 320 are the control: it
changes the names, which are not shown there. The "before" numbers were not used. The look is a design choice.

### Checks
| Check | Result | Source |
|---|---|---|
| Unit tests, types, types:e2e, lint, build | 5422 + 2 passed, 1 todo; green | run 51912175273 (`6280c985`) |
| Unit tests, types, lint, build | 5391 + 2 passed, 1 todo; green | run 51911921275 (`57bf17ea`) |
| `home-real-cards-h2000`; `home-h787` with `home-hero-spacing`; `guided-deck-h1829` | 31; 19; 35 passed | run 51911921275 |
| Run 12 adds only scanner code Home does not load | **true**: `57bf17ea` to `6280c985` changes four scan files and tests. By their imports Home, Tournaments, New deck's guide and the friend tile load none of the four | validator |
| Pre-check | 1 FAIL (H-640, bookkeeper), 3 WARN, as before | validator |

**Not run on the merged code:** the camera, `deck-editor`, `redesign-h788` and `h789`, `lift-still-h1898` and emulator
files other than `friends-two-user` (that one at `3111fc3e`).

Rows settled: H-2002, H-2003, H-2010. H-2005 and H-2007 stay. No new row.
