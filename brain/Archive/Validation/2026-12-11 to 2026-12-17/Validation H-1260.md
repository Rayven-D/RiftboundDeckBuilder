---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
updated: 2026-12-11
---
# Validation H-1260

Branch `loop/H-1260-card-type-domain` (d19e03a) against `origin/dev`. Spec: [[Card Data Model]] 0.6.11. Lessons applied: L-001, L-002, L-003, L-007, L-011, L-014, L-016, L-019. Not in scope: L-017, L-018, L-020, L-023, L-024 (no UI change, no shared example data, nothing called flaky).

2026-12-11 · H-1260 · FAIL · AC 13, 18, 21, snapshot diff, re-derive, services and web suites, 23 e2e, browser deck probe, card images, pins, labels, docs · the code and data pass every Accept clause; the failures are text only: SPEC-014 and SPEC-002 still state the old sources, no Open question for the new defaults (H-1261); API Contracts uses v1.69 twice (H-1262); research L7 and `as_of` (H-1263)

## Checks
- **Accept, data:** field-by-field diff of `data/cards.json` against `origin/dev`: `sets`, `printings`, `source` and `catalogVersion` identical, same 1,108 `cardKey`s and names in the same order, 1,415 printings. 39 cards differ, only in `type` / `typeIds` / `category` (36), `domains` (16) and `isChampionUnit` (13).
- **Accept, AC 13 / 18 / 21:** tests named for each pass, every AC 13 clause has one. Re-deriving from the stored payload into a scratch folder gives a byte-identical `cards.json`; report: 52 `sourceOverrides` (36 type, 16 domain), 0 unmapped types, 0 null domains, 0 collector collisions.
- **L29:** recounted from the raw payload: 17 filled `domainIds` differ (12 SFD, 5 RAD), 23 RAD types and `VEN-058/166`. All 39 changed cards compared by eye with their official images: type and domain right on all 39.
- **V-008:** services lint, build, 11 files / 142 tests; web lint, build, 216 files / 3339 tests, no `NG0` or unhandled error (L-002).
- **V-003:** 8 decklists, 0 unresolved names. **V-010, V-011, V-012:** nothing new in the changed code; `data/raw` and the report stay ignored.
- **L-016 (real browser, bundled snapshot):** a 40-card Radiant Dawn deck with 3 each of Hush, Raucous Anthem and Hunker Down. The evaluator on the old snapshot gives `incomplete`, "Not fully checked." on LEGAL-002 and LEGAL-015 naming those cards; on the new one `legal`. Deck detail at 1440 and 390 reads "Legal in Standard as of Dec 11, 2026". The Domain and Type filters have no Unknown option. No page errors.
- **E2E:** `card-tag-search`, `keyword-explanations`, `add-menu-h1106`, `card-search`: 23 of 23.
- **L-001, L-019:** every live Depends-on line, `pins:` and [[Spec Index]] cell has SPEC-001 0.6.11; brackets balanced as on `dev`.

## Failures
- **spec-drift (L-001, L-014), H-1261:** [[Card Search and Filters]] SEARCH-020 says `domains` comes from `domainIds`, empty list = Unknown; SEARCH-023 says "13 RAD cards with no type are `unknown`". [[Deck Legality]] card-attribute table says `category` from `cardTypeIds[0]`, "empty → `unknown` (13 RAD cards)" and `domains` "from `domainIds`", "`[]` → `null` (11 RAD cards)". Expected: the CARD-024 / CARD-025 0.6.11 sources; none of those cards is unknown now.
- **spec-drift (L-011), H-1261:** CARD-024, CARD-025 and the 0.6.11 changelog mark the exact rules *default, proposed*, but no Open question lists them (item 4 is closed). Expected: one Open question for RJ.
- **docs, H-1262:** [[API Contracts]] labels the new note "v1.69", which is already H-1132's changelog entry; the header stays 1.70 and the changelog has no H-1260 entry, though `IngestionReport` gains `sourceOverrides`. Expected: 1.71 in all three places.
- **docs, H-1263:** [[Riot Content API Live Shape]] L7 still says "use `domainIds` for domains", against L29; its frontmatter `as_of` is 2026-12-10 and says every other fact is as of 2026-12-08, while L29 is 2026-12-11.

## Notes
- L-007: MUST IDs of SPEC-001 in no services test title: CARD-001, 003, 007, 023a, 038, 051, 057, 058, 072. None is touched here (some are web or display rules); older than this item.
- `--rederive --out <dir>` fails unless `<dir>` already holds a `cards.json`; not changed here.
- The e2e run rewrote four tracked `H-1106-*.png` files; restored. Probe file deleted, servers stopped.

## Retry 1
Commit 135fb94, checked as `git diff d19e03a..135fb94`: 9 files, all under `brain/`, no code or data, so suites and browser were not rerun. Covers H-1260 (try 2), H-1261, H-1262, H-1263. Lessons applied: L-001, L-011, L-019.

2026-12-11 · H-1260, H-1261, H-1262, H-1263 · PASS · diff of the four fixes, pin scan, brackets, labels, V-009 on the touched notes · failures: none

- **H-1261:** SEARCH-020, SEARCH-023 and the [[Deck Legality]] `category` and `domains` rows give the 0.6.11 sources and say no card is unknown today. [[Card Data Model]] Open question 28 (RJ) names the defaults, quotes only RJ's "Yes, fix it", and its count (Supernova and 25 others) matches the 26 wrong cards. SPEC-002 and SPEC-014 are not bumped: no rule changed.
- **H-1262:** [[API Contracts]] header, note and changelog all say v1.71; v1.69 is H-1132's only.
- **H-1263:** L7 points to L23 and L29 (16 RAD cards = 11 blank and 5 wrong, as counted in the first run); `as_of` is 2026-12-11 and names L29.
- **L-001, L-019:** SPEC-001 pins all 0.6.11, brackets balanced.

Note: [[Deck Legality]] line 19 and its Open questions entry at line 541 still name `cardTypeIds` / `domainIds`; both are dated v0.8.5 / SPEC-001 0.5 history, so not a failure.
