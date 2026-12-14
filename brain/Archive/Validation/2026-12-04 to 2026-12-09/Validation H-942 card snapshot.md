---
tags: [loop, validation]
date: 2026-12-08
archived: true
archived_on: 2026-12-13
---
# Validation H-942 card snapshot

Branch `loop/H-942-card-snapshot` (worktree `card-snapshot`), against local `dev` (`git diff dev...HEAD`, 89 files). Items: H-020, H-021, H-941, H-942, H-943, H-944, H-945. Lessons applied: L-001, L-002, L-003, L-004, L-007, L-008 (others are out of scope: no dialog, nav or handler changes).

2026-12-08 · H-020 H-021 H-941 H-942 H-943 H-944 H-945 · FAIL (H-943 traceability; the other six PASS) · checks: V-003, V-006, V-008 (web + services), V-009, V-010, V-011, V-012, live re-ingest, fixture ingest, e2e, browser probe, L-001/L-004 pins, L-007 scripted ID grep · failures: H-943 SPEC-001 AC 18 has no named test; CARD-013/CARD-016 test-title IDs lost against dev; CARD-006/CARD-043 not named (row H-949)

## Checks run
| Check | Result | Evidence |
|---|---|---|
| Live re-ingest (H-942, H-943) | PASS | `npm run ingest:cards -- --from <live payload> --data-dir <scratch> --out <scratch>`: catalogVersion `0.3+2026-12-07T17:46:38.192749+00:00`, sets 6, cards 1108, printings 1415, collector collisions 0, public-code and set-id mismatches 0, variants base 1124 / alt-art 126 / overnumbered 154 / special-alt 11 (= CARD-045 expected; 0 ultimate, 0 unknown), unmapped types 13, field conflicts 229. The output differs from the committed `data/cards.json` **only** in `fetchedAt` (1 line of 107,617), so the committed file was left untouched. Per set: OGN 352, OGS 24, RAD 219, SFD 290, UNL 288, VEN 242; 6 rune cards / 30 rune printings (CARD-047). |
| V-003 `npm run check:decklists` (H-020, H-942, H-943) | PASS | 8 decklists, 0 unresolved names, exit 0; 91 distinct names (CARD-035's "88 of 91" count matches). The 3 Legends (`Kai'Sa, Daughter of the Void`, `Kennen, Heart of the Tempest`, `Riven, The Exile`) resolve through the CARD-039 alias; no duplicate `name` in the snapshot. |
| H-020 file exists, valid JSON | PASS | `data/cards.json` parses, `schemaVersion` `0.3`. |
| Fixture ingest `npm run ingest:fixture` | PASS | 6 sets, 26 cards, 36 printings, 0 collisions (output in the git-ignored `data/samples/fixture/out/`). |
| V-008 services | PASS | lint 0, build 0, vitest 10 files / 109 tests passed. |
| V-008 web | PASS | lint "All files pass linting", build exit 0 (lazy chunk `cards-json` 1.95 MB raw / 131 kB transfer), unit 172 files / 2,687 tests passed. L-002: 0 `NG0` codes, no unhandled errors (only jsdom's usual "scrollTo not implemented"). |
| e2e `npx playwright test` (port 4331) | PASS | 176 passed, 1 skipped (they use the generated test catalog, not the snapshot). |
| "The app shows live cards" (H-942) | PASS | Temporary Playwright probe (deleted after the run): sign-in log seeded, Firebase and `/api` blocked, `/decks/new`, search "Kai'Sa" shows "Showing 3 of 1,091 cards": `Kai'Sa, Evolutionary`, `Kai'Sa, Rebel`, `Kai'Sa, Survivor` (live names), image placeholders (H-948), 0 `/api` requests, 0 page errors. A prod build served statically: guest `/collection` makes 0 `/api` requests. |
| V-012 secrets & branding | PASS | `git grep RGAPI-` matches only the prefix in brain notes (no key pattern `RGAPI-xxxx`), 0 in the web bundle; `.env` ignored; no Riot/Riftbound logo files. |
| V-011 host-neutral | PASS | no Firebase/AWS imports outside the adapter folders; new `RIOT_MEDIA_BASE_URL` is in `.env.example`. |
| V-010 no metagame stats | PASS | added lines (outside card text) have no flagged terms. |
| V-006 freshness | PASS | [[Card Data & Images]], [[Riot Content API Live Shape]], [[Riot Developer Rules]]: `as_of` 2026-12-08, status and sourced tiers present. |
| V-009 docs (H-941, H-944, H-945, H-021) | PASS | every wikilink in the changed brain notes resolves (one pre-existing `[[Your Decks` link broken across a line in [[Accounts and Sync]] line 55, unchanged by this diff). SPEC-001 0.5 has numbered requirements and Given/When/Then ACs 1-18. |
| L-001 / L-004 pins | PASS | Spec Index lists SPEC-001 0.5, SPEC-002 0.8.5, SPEC-003 0.20.1, SPEC-007 0.24.1, SPEC-009 0.3.1, SPEC-011 0.2.4, SPEC-014 0.4.11; Depends-on pins in the citing specs moved. Remaining old numbers are history lines. NOTE: Spec Index SPEC-019 cell still pins SPEC-007 0.23.1 (from before this run). |
| H-944 citations | PASS | SPEC-002 0.8.5, SPEC-003 0.20.1, SPEC-014 0.4.11, SPEC-011 0.2.4, SPEC-009 0.3.1 each cite SPEC-001 0.5 with the change and its evidence level (*default, proposed* / `unverified` / L-fact with as-of date). |
| H-945 | PASS | Findings L23-L27 and the image-host table are in [[Riot Content API Live Shape]] with sources and dates; SPEC-001 Open questions 11 (L27), 18 (L20, not found, `unverified`), 21 (L24, inference marked), 22 (L25) are answered or marked. |
| H-021 | PASS | [[Card Data & Images]] updated 2026-12-08; BLOCKED items listed in SPEC-001 Summary and Open questions (CARD-055, 006, 008, 023/023a, 044, 050) and SPEC-002 BLOCKED list. |
| L-007 scripted MUST-ID grep (SPEC-001 0.5, 59 MUST IDs, shorthand `CARD-a/b/c` expanded) | **FAIL** | Not named in any test title: CARD-001, 003, 004, 006, 007, 013, 016, 017, 023a, 035, 043, 051, 067. On `dev`, CARD-013 and CARD-016 were named (`CARD-012/013 AC1`, `CARD-016/070`). |
| L-003 ACs 1-18 named (H-943 Accept) | **FAIL** | ACs 1-17 named (`AC1`…`AC17` in `normalize.test.ts`, `lookup.test.ts`, `ingest-pipeline.test.ts`); **AC 18** (live run) has no test. Its outcome was verified by hand above. |
| `npm run test:rules` | SKIPPED | no change to `firestore.rules` or `rules-tests/`. |

## Failures
1. **traceability** · L-003 / L-007 · Input: H-943 Accept "Tests named by requirement ID for SPEC-001 0.5 ACs 1-18". Expected: a test title for each AC and each testable MUST. Actual: no AC 18 test; CARD-013 and CARD-016 dropped from test titles (named on dev); CARD-006 and CARD-043 unnamed. Row **H-949** (builder, P1).

## Notes (not failures)
- `fetchedAt` is the run time even with `--from`, so a re-ingest of the same payload is never byte-identical to the committed file (only that line differs).
- Deck search for "Kai'Sa" does not show the Legend `Daughter of the Void` (Riot names Legends by title); Legend naming is RJ's SPEC-001 Open question 20 and H-947 (8).
- Images show placeholders: H-948 (image host). COLL-124 "Card data as of" not built: H-946 (1). Both already filed, as are H-947's spec gaps.
- `web/proxy.conf.json` still proxies `/api` to :3000; the app no longer calls it.
- The research source comment in [[Riot Content API Live Shape]] writes `lastUpdated 2026-12-07T17:46:38Z`; the payload has `…38.192749+00:00` (H-947 (1) covers the format).
- No servers left running (static server, two `ng serve` runs stopped).

## Retry 1
Fix commit `db773ea` (H-949), diffed against `0657de4`: 7 files (API Contracts 1.59, services/README, `lookup` / `normalize` / new `snapshot` tests, `web/angular.json`, `web/proxy.conf.json` deleted). Lessons applied: L-002, L-003, L-007; L-001/L-004 (only API Contracts bumped, 1.58 to 1.59, nothing pins it); L-016 not in scope (no data-loading change), `ng serve` checked instead.

2026-12-08 · H-943 H-949 · FAIL (H-943 traceability; H-949 PASS) · checks: V-008 services + web, V-003, L-002, L-003 AC grep, L-007 scripted MUST grep (59 IDs), `ng serve` without proxy, V-009, V-012 · failures: H-943 testable MUSTs CARD-008, CARD-019, CARD-031 not named in any test title (row H-950)

| Check | Result | Evidence |
|---|---|---|
| V-008 services | PASS | lint 0, build 0, vitest 11 files / 117 tests passed (was 10 / 109). |
| V-008 web | PASS | lint "All files pass linting", build exit 0, unit 172 files / 2,687 tests passed. L-002: 0 `NG0`, 0 unhandled (only jsdom "scrollTo not implemented"). |
| V-003 `npm run check:decklists` | PASS | 8 decklists, 0 unresolved, against `0.3+2026-12-07T17:46:38.192749+00:00`. |
| H-949 (1) AC 18 test | PASS | `services/test/snapshot.test.ts` "SPEC-001 0.5 AC18": 6 sets, 1,415 printings, 1,108 cards, 0 collector collisions, variants base 1124 / alt-art 126 / overnumbered 154 / special-alt 11, decklist names resolve, all on the committed `data/cards.json` (no network). |
| H-949 (2)(3) CARD-006/013/016/043 named | PASS | `normalize.test.ts` AC3 (`013/016`), AC4 (`016`), `CARD-006/029`, `CARD-013`, `CARD-016`, `CARD-043`; `lookup.test.ts` `CARD-036/043`. |
| H-949 proxy removed; `ng serve` starts | PASS | `ng serve --port 4337`: bundle built, no proxy error; `/` and `/decks/new` 200; `/api/health` returns the SPA `index.html` (not proxied). Server stopped. `git grep proxy.conf` hits only brain notes that record the removal. |
| L-003 ACs 1-18 named (H-943 Accept) | PASS | AC1 to AC18 each in a test title (`normalize`, `lookup`, `ingest-pipeline`, `snapshot`). |
| L-007 scripted MUST grep, all 59 SPEC-001 0.5 MUST IDs (test-title lines in `services/test`, `web/src`, `web/e2e`; `CARD-a/b/c` expanded) | **FAIL** | Unnamed: CARD-001, 003, 004, 007, 017, 023a, 051, 067 (process-only, out of scope per H-949) and **CARD-008, CARD-019, CARD-031** (testable; never named on `dev` either; try 1's grep missed them). |
| V-009 / V-012 | PASS | the API Contracts edit adds no new wikilink; no `RGAPI-` key in the diff. |

### Failures
1. **traceability** · L-007 · Input: SPEC-001 0.5 MUST IDs vs test titles. Expected: every testable MUST named by a test. Actual: CARD-008, CARD-019, CARD-031 named by none (CARD-008 and CARD-019 are asserted inside other tests). Row **H-950** (builder, P1).

### Notes
- Tests keep 0.4 AC numbers that now collide with 0.5 numbers (`lookup.test.ts` "AC6" article step and "AC21", `ingest-pipeline.test.ts` "CARD-002 AC13", `printing-sort.test.ts` "AC20", `name-key.test.ts` "AC5"). SPEC-001 0.5 AC 17 says unchanged rules "keep their 0.4 tests", so not a failure, but a grep for `AC6` finds two different behaviours.
- H-949 set to `done`; H-943 stays `verify` until H-950 passes.

## Retry 2
Fix commit `a518eed` (H-950), diffed against `46322a5`: 8 test files only (`services/test/{ingest-pipeline,lookup,name-key,normalize,printing-sort}.test.ts`, `web/src/app/core/cards/name-key.spec.ts`, `web/src/app/shared/collection/{export-csv,printing-sort}.spec.ts`). Lessons applied: L-002, L-003, L-007 (sharpened form); L-001/L-004 not in scope (no spec change); L-016 not in scope (no data-loading change).

2026-12-09 · H-943 H-950 · PASS · checks: V-008 services + web, V-003, L-002, L-003 AC 1-18 grep, L-007 scripted MUST grep (59 IDs), rename review · failures: none

| Check | Result | Evidence |
|---|---|---|
| V-008 services | PASS | lint 0 (eslint + tsc), build 0, vitest 11 files / 120 tests passed (was 117). |
| V-008 web | PASS | lint "All files pass linting", build exit 0, unit 172 files / 2,687 tests passed. L-002: 0 `NG0`, 0 unhandled (only jsdom "scrollTo not implemented"). |
| V-003 `npm run check:decklists` | PASS | 8 decklists, 0 unresolved, against `0.3+2026-12-07T17:46:38.192749+00:00`. |
| L-007 scripted MUST grep (all 59 `\| CARD-xxx \| MUST \|` rows of SPEC-001 0.5; title lines `it(` / `test(` / `describe(` in `services/test`, `services/src`, `web/src`, `web/e2e`; `CARD-a/b` expanded) | PASS | Unnamed: CARD-001, 003, 004, 007, 017, 023a, 051, 067 only, the accepted process-only list. CARD-035 is now named too. |
| H-950 CARD-008 | PASS | `normalize.test.ts` "CARD-008/029": 6 sets, every `releaseStatus` null, `nullCounts.releaseStatus` 6. |
| H-950 CARD-019 incl. `""` to `null` | PASS | `normalize.test.ts` "CARD-019": `riotName` / `subtitle` verbatim for Kai'Sa Survivor, Icathian Rain, Dark Child; loops over the 24 fixture cards with `subtitle: ""` and asserts `subtitle: null` (not vacuous); no card has `subtitle ""`. |
| H-950 CARD-031 | PASS | `lookup.test.ts` "CARD-031": lookup of `KAI'SA,   survivor` finds the card with display name `Kai'Sa, Survivor`; no card's name equals its key. `export-csv.spec.ts` "CARD-031": collection keyed `chaos rune` exports `11,Chaos Rune` (canonical name, not key). |
| Renamed tests still assert their names | PASS | `AC17` titles (article step, ambiguity, determinism, secrets) match SPEC-001 0.5 AC 17 "unchanged rules keep their 0.4 tests"; `CARD-070` and `CARD-030/032` renames drop stale 0.4 AC numbers; bodies unchanged. |
| L-003 ACs 1-18 named (H-943 Accept) | PASS | AC1 to AC18 each in a `services/test` title (`normalize`, `lookup`, `ingest-pipeline`, `printing-sort`, `snapshot`). Live-run counts were verified in try 1 and by the AC18 test in retry 1. |

### Notes
- Process-only list: CARD-004 (text kept verbatim) and CARD-017 (printing keeps its own `setCode`) are testable on the fixture, and CARD-067 "one request; retry waits and gives up" is testable with a stub source; `services/src` has no retry code at all (the retry clause is *default, proposed*). Accepted out of scope by H-949 / H-950; worth a follow-up row if RJ wants them traced.
- H-943 and H-950 set to `done`.

## H-948
Commit `435d4bd` diffed against `0bd6cf4` (27 files: brain 13, `.env.example`, `data/cards.json`, services config / normalize / types / ingest CLI / README / 3 tests, web `card-art` (+spec), `decks/types.ts`, `card-data.spec.ts`). Lessons applied: L-001, L-002, L-003, L-004, L-007, L-011, L-016 (L-014: SPEC-001 has no Impacts list).

2026-12-09 · H-948 · FAIL · checks: V-008 services + web, V-003, V-006, V-009, V-011, V-012, CARD-005 grep, snapshot URL script, L-016 real-browser probe, 2 image GETs, L-001 / L-004 pins, L-007 scripted MUST grep (59 IDs), L-003 AC 15 / AC 18, L-011 quote · failures: L-001 SPEC-015, SPEC-016, SPEC-019 Depends-on still pin SPEC-001 v0.5 (H-952)

| Check | Result | Evidence |
|---|---|---|
| V-008 services | PASS | lint 0 (eslint + tsc), build 0, vitest 11 files / 124 tests passed. |
| V-008 web | PASS | lint "All files pass linting"; prod build exit 0; unit run 1: 1 failed / 2,688 (`dialog-history.spec.ts` "H-699 closeOnBack AC 12", `history.length`; file untouched by H-948); run 2: 172 files / 2,689 passed. L-002: 0 `NG0`, 0 unhandled in both runs. Flake filed H-957. |
| Snapshot URLs (node script on `data/cards.json`) | PASS | 1,415 printings; `source.mediaBaseUrl` = `https://map.rgpub.io/public/riftbound/latest/`; 0 without `art.fullUrl`; 1,415 `fullUrl` end `card_image_mockup.png` and equal `thumbnailUrl`; 1,166 `illustrationUrl`; 0 double slashes in any URL. |
| CARD-005 | PASS | no image file under `data/` (disk or git); no `rgpub` fetch, canvas, `drawImage` or `createImageBitmap` in `web/src`, `services/src`; `card-art` is a plain lazy `<img>`. |
| L-016 real browser on the real snapshot | PASS | Temporary Playwright probe (deleted after) on `ng serve` port 4377: collection seeded with `sampleOverCatalog(catalogFromSnapshot(data/cards.json))` (catalog `0.3+2026-12-07…`, 950 cards), Firebase blocked. /collection 1440x900: 40 `img.card-image`, 40 with `naturalWidth > 0` (744x1039), 0 broken; 52 `rgpub.io` requests, 0 failed, 0 `/api` requests. Search "Hallowed Tomb" (OGN-281/298): 1038x744 image in a 163x227 slot, `object-fit: contain` (letterboxed, not stretched); screenshots checked. Console errors were only the blocked Firebase requests. |
| CARD-055 fallback | PASS | `card-art.spec.ts` "CARD-055: an image that fails to load falls back to the missing-image placeholder; a new URL tries again". |
| Image GETs (2 of 3 allowed) | PASS | `…/media/en/ogn205a298card_image_mockup.png` 200 `image/png` 1,171,167 B; `…/media/en/ogn281298illustration.png` 200 `image/png` 1,394,085 B. |
| L-003 named tests | PASS | `config.test.ts` "CARD-055: RIOT_MEDIA_BASE_URL defaults…"; `normalize.test.ts` "AC15 CARD-005/055/056…", "CARD-055: … exactly one slash", "CARD-056: the shown image is card_image_mockup…"; `snapshot.test.ts` "AC18 CARD-055/056…". AC 15 test covers default, mockup vs illustration, RAD-063 null illustration, override with and without slash, empty = off. |
| L-007 scripted MUST grep (all 59 `\| CARD-xxx \| MUST \|` rows of SPEC-001 0.6) | PASS | Unnamed: CARD-001, 003, 004, 007, 017, 023a, 051, 067, the accepted process-only list (004 / 017 / 067 in H-951). |
| L-011 RJ quote | PASS | CARD-056 quotes RJ verbatim ("use the card_image_mockups for it as well sinec those are the full card arts"); host attributed to RJ; committed default + override, one-slash join, `illustrationUrl`, landscape framing each marked *default, proposed*; Summary, OQ 22 and changelog give the same sources. |
| L-001 Spec Index | PASS | SPEC-001 row reads 0.6. |
| L-001 Depends-on pins | **FAIL** | Moved to v0.6: SPEC-002, SPEC-003, SPEC-006, SPEC-007. Still `SPEC-001 v0.5`: [[Physical Copies and Folders]] SPEC-015 (line 37), [[Wishlist]] SPEC-016 (line 34), [[Trades]] SPEC-019 (line 36). SPEC-008 (superseded) keeps 0.4.2 (old). Board rows H-947 / H-951 cite 0.5 for 0.5 content (unchanged in 0.6): note only. |
| L-004 | PASS | SPEC-001 cites no other spec version. |
| V-003 | PASS | 8 decklists, 0 unresolved. |
| V-006 / V-009 | PASS | [[Riot Content API Live Shape]] `as_of` 2026-12-09, L28 source with tier; [[Card Data & Images]] status updated; every wikilink added in the diff resolves. |
| V-011 / V-012 | PASS | `RIOT_MEDIA_BASE_URL` documented in `.env.example`; no real `RGAPI-` key in tracked files or `data/`; `.env` ignored. |

### Failures
1. **spec-drift** · L-001 · Input: SPEC-001 bumped 0.5 → 0.6. Expected (Accept "pins … current"): every spec Depends-on pin to SPEC-001 reads v0.6. Actual: SPEC-015, SPEC-016, SPEC-019 pin v0.5. Row **H-952** (spec-writer, P1).

### Known gaps (builder list) filed
- [[API Contracts]] example printing (~line 132) still `"art": { thumbnailUrl: null, fullUrl: null, artist: null }`, no `illustrationUrl`: **H-953** (builder).
- Image alt text: Riot `altText` vs the card name: **H-954** (spec-writer).
- SPEC-001 Open question 24: the build letterboxes battlefields in the portrait slot, CARD-056's *default, proposed* says a landscape frame: **H-955** (RJ, ui-engineer advice).
- Open question 25: versioned paths next to `latest`, CORS / cache headers: **H-956** (researcher). Hotlink vs cache is already asked in H-011.
- Flaky `dialog-history.spec.ts` AC 12: **H-957** (builder).

### Notes
- H-948 left `done` (RJ row); the build passes its Accept apart from the three pins (H-952).

### Fix (orchestrator, 2026-12-09)

H-952: the Depends-on pins of SPEC-015 (line 37), SPEC-016 (line 34) and SPEC-019 (line 36) now read `SPEC-001 v0.6`. A full grep of live `brain/02-Specs/` for `SPEC-001 v0.5 (pin` also found SPEC-005 [[Your Decks Ownership View]] line 76, which the validator's list missed; moved too. Re-grep: 0 hits.

### Retry 1 (validator, 2026-12-09) · H-948 / H-952 · PASS

Checks run: L-001 (grep of every live spec's `**Depends on:**` line and frontmatter `pins:` for SPEC-001 and `[[Card Data Model]]`), Spec Index row, word-diff of the working tree, V-009 doc hygiene, CRLF check. Lint, build, tests and browser checks not rerun (diff touches only brain/ markdown).

| Check | Result | Evidence |
| --- | --- | --- |
| L-001 Depends-on pins | PASS | Every live pin reads v0.6: SPEC-002, 003, 006, 007 (try 1), SPEC-015 line 37, SPEC-016 line 34, SPEC-019 line 36, SPEC-005 line 76. No `pins:` frontmatter names SPEC-001. Remaining v0.5 text is history (Spec Index row prose, status notes, a code-comment in SPEC-005 line 432); SPEC-008 (superseded) keeps 0.4.2. |
| L-001 Spec Index | PASS | SPEC-001 row reads 0.6. |
| H-952 "no other content change" | PASS | Word-diff of the 4 specs: only `v0.5` to `v0.6` and the inserted `H-952; was v0.5,`; 1 line changed per file. |
| V-009 / CRLF | PASS | The 4 specs, the board and this note have 0 CR in HEAD and now (LF files), so line endings are kept; no new wikilinks. |

NOTE: SPEC-008 [[Shared Cards and Lock-in]] (superseded) still pins Card Data Model v0.4.2; history only, no row.
