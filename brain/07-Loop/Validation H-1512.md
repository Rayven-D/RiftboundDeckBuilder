---
tags: [loop, validation]
updated: 2026-12-14
---
# Validation H-1512

2026-12-14 · H-1512 (weekly TCGCSV price sync, SPEC-021 0.2 sync and linking; commit 3468c1b7 on `loop/board-2026-12-14-1656`) · **FAIL** · checks: functions build + `npm run test:functions` (emulators), AC 6 cache test on the real 2026-12-14 cache, offline full-flow run of `runPriceSync` on the cache, `npm run test:rules` (emulator, JDK 21), `ng lint`, web `tsc -p tsconfig.app.json`, tsc of the new rules test, L-007/L-003 scripted test-title trace, L-025, L-029, L-030, fixtures vs the real cache, no live calls, User-Agent and pacing, no deploy (`firebase functions:list`), V-008, V-011, V-012 · failures: 2 (rows H-1532, H-1533)

Run in a separate worktree at 3468c1b7 with its own `npm ci` (functions, web), removed afterwards; every emulator was started by `emulators:exec` and stopped with it (ports 8080, 9099, 5001 free after).

## Passed
- **Functions tests:** `npm run test:functions` 13 files, **144 passed** (with the cache copied in, so the AC 6 test ran too). The functions emulator loaded `syncTcgPrices` and ignored it ("pubsub emulator does not exist"), so no fetch.
- **Rules tests:** `npm run test:rules` 14 files, **122 passed**, including `web/rules-tests/prices.test.ts` (AC 8: signed-out get works; signed-in and signed-out set, update, delete denied; no list; no other doc under `prices/`).
- **AC 6:** `price-link-cache.test.ts` on the 2026-12-14 cache passes: 1,394 linked, 7 name mismatches (OGN-271..274, SFD-T01..T03), 14 no match (UNL-T01..T08, VEN-T01..T06), no product claimed twice, 412 unlinked products. Independently, an offline run of the compiled `runPriceSync` with the bundled `price-printings.json` (1,415 printings) and a fake `get` serving the cache files wrote one document with the same counts, `stats.requests` 34, document 57,933 bytes; the run log entry carries groups 16, productsRead 1,900, singlesRead 1,813 and the id lists.
- **User-Agent and pacing (PRICE-012):** every request in that run sent `RiftBuilder/1.0.0`; smallest gap between request starts 150 ms; requests only `last-updated.txt` and `/tcgplayer/89/...`; no archives.
- **No live calls in tests:** tests inject `get`; the emulator test spreads `liveDeps()` but replaces `get`, `sleep`, `now`, `printings`; no `fetch(` in test files.
- **No TCGplayer data committed (bulk):** nothing under `data/cache/` is tracked (`.gitignore` `data/cache/`); `functions/lib/` is ignored. Every fixture id and price checked against the cache is invented, except one (H-1533).
- **No deploy:** `firebase functions:list --project riftbound-deckbuilder` lists 14 callables and no `syncTcgPrices`.
- **Trace (L-007, L-003):** scripted grep of `it(`/`describe(` titles in the four test files: every sync-scope ID is named (PRICE-001, 002, 010 to 014, 020 to 025, 030, 041, 100, 110, 111) and ACs 1 to 8, 24, 25, 28. Unnamed in scope: none. The other PRICE IDs belong to H-1513 / H-1514.
- **Typecheck / lint:** functions `tsc` clean (build); web `ng lint` "All files pass linting"; web `tsc --noEmit -p tsconfig.app.json` clean; `prices.test.ts` typechecks alone. ESLint run directly on any `rules-tests/*.test.ts` reports the V-011 import rule (same on existing `trades.test.ts`; the folder is outside `ng lint`), not new.
- **L-029:** the scratch worktree was a clean checkout of the commit and built and tested with no untracked file. **L-030:** no PNG in the diff.
- **Deploy path:** `firebase.json` predeploy runs `npm --prefix functions run build`, which writes `lib/price-printings.json`; `bundledPrintings()` resolves it from the compiled path (checked: 1,415 entries).
- **V-012:** no `RGAPI` in the diff.

## Failures
1. **L-025, [[API Contracts]] version reused** (H-1532, builder). Expected: a new header version shared by the new section and the changelog line. Actual: header still `version: 1.80` (unchanged from the base); the new changelog line is "v1.80 (2026-12-14, H-1512)", and v1.80 is already H-1412's (line 192); the new section has no version label.
2. **"Test data" fixture is a live TCGplayer row** (H-1533, spec-writer). Expected: invented fixture values (public repo; SPEC-021 AC header says "test data, not live TCGplayer prices"; the fixture file says "Every product id, name and price here is invented"). Actual: product 652799 "Darius, Trifarian (Alternate Art)", `Number` 099a/298, Foil market 1.80 is the live row in the 2026-12-14 cache. The spec's AC 3 and AC 11 prescribe it, so the spec is fixed first; then a builder row for the fixtures, tests and the API Contracts example.

## Notes
- PRICE-012 says `RiftBuilder/<app version>`; the app's own `appVersion` is `web-<env>-<sha>`, so the function uses its own `PRICE_SYNC_VERSION = '1.0.0'` (TCGCSV asks for `App/X.Y.Z`, research 7.3). Reasonable; not a failure.
- PRICE-012's "about 33 requests" is 34 with `last-updated.txt` (spec says "about").

## Lessons used
L-003, L-007, L-025 (hit), L-029, L-030. Not in scope: L-001 and L-019 (no spec edited), L-002, L-011, L-014, L-020, L-023, L-024, L-027, L-028, L-031.
