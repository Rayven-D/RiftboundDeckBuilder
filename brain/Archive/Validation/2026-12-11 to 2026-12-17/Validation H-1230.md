---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1230

2026-12-14 · H-1230 · PASS · functions `npm run test:indexes` 16/16; web/rules-tests/indexes.test.ts 9/9; functions `npm run build` clean; manual query audit; Accept checks · failures: none (1 follow-up row H-1498)

- Accept 1: test "fails with file and line when the decks.deletedAt override is back to indexes: []" passes (one problem, functions/src/friend-view.ts:N, "turns it off"); the real file passes.
- Accept 2: all 8 server and 8 client queries (grep of where/orderBy in functions/src and web/src) are covered; the new `trades (parties CONTAINS, status ASC)` composite covers trades.ts:135 and trade-hooks.ts:16. Deploy left to RJ.
- Accept 3: check runs in CI (functions-ci.yml `npm run test:indexes`, paths widened) and in `test:functions` (vitest run). Pure file check, no emulator.
- L-029: index-check.ts tracked. L-030: no PNG changes. L-025: API Contracts line changed but the version stays 1.80 with no changelog line (note, no new contract shape).
- NOTE: TRADE-161 lists two composites, the code has three: row H-1498 (spec-writer).
