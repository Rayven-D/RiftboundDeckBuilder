---
tags: [loop, validation]
date: 2026-12-08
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
