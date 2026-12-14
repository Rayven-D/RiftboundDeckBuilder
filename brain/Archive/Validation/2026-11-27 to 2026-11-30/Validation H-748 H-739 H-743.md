---
archived: true
archived_on: 2026-12-13
---
# Validation H-748 H-739 H-743

2026-11-30 · H-748 · PASS · lint, build, npm test (121 files, 1848 tests), traceability (OWN-004/149/150/006 named in tile-legality.spec.ts and decks-list.spec.ts); memo read: WeakMap per LegalityData and per catalog, key = day + deck id/format/zones, bounded at 2000, so a rebuild with unchanged decks does not re-run the engine · no failures
2026-11-30 · H-739 · FAIL · lint, build, npm test, traceability (AC 25 / KW-038 (b) at keywords.spec.ts:244 and :256, AC 26 / KW-038 (c) at :261, header 0.2.3, "SPEC-006 AC 61" at local-stores.spec.ts:134); local-stores.ts `withFormat` is correct and minimal (get and newerDecks, writes nothing) · FAIL: sync `validDeck` (web/src/app/shared/sync/validate.ts:73) rejects a cloud deck with no `format`; merge.ts:174-177 sets `result.invalid = true` and skips the deck, so sync-engine.ts:1022 raises the "invalid" problem and the deck is never pulled. firestore.rules:118-125 also require `format` in the exact key set and in ['standard','2v2'], so such a deck can't be written back either. A pre-v0.22 account deck is therefore not read as `standard` (SPEC-006 AC 61, DECK-075 "no migration is needed" applies only to local storage).
2026-11-30 · H-743 · PASS · lint, build, npm test, `npm run e2e -- e2e/motion-p3.e2e.ts` (12/12: S12, S13, S15 x 375/1440 x motion/reduced); dialog-history.spec.ts waits via `historyQuiet()` (100 ms quiet, 3 s cap) · no failures

## Re-check (coordinator, 2026-11-30)

The cloud-path finding can't occur on real data: the Firestore rules have required `d.format in ['standard']` on every deck write since H-062 (`dcea76f`, 2026-11-23, before sign-in shipped), so no Firestore deck document exists without `format`. The `validate.ts:73` / `merge.ts:174-177` rejection only applies to documents the rules never allowed. SPEC-006 AC 61's "stored before v0.22" case is the local store, which `withFormat` in `local-stores.ts` now covers (tested). **H-739 PASS.** Defensive defaulting in `validDeck` stays optional (not filed).
