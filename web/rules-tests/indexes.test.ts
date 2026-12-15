import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

interface Override {
  collectionGroup: string;
  fieldPath: string;
  indexes: unknown[];
}
const file = JSON.parse(readFileSync(fileURLToPath(new URL('../../firestore.indexes.json', import.meta.url)), 'utf8')) as {
  indexes: unknown[];
  fieldOverrides: Override[];
};
const exempt = (group: string) =>
  new Set(file.fieldOverrides.filter((o) => o.collectionGroup === group && o.indexes.length === 0).map((o) => o.fieldPath));

describe('firestore.indexes.json (SPEC-010 SYNC-115, SPEC-010 AC 23)', () => {
  it('SYNC-115 exempts every state field except syncedAt', () => {
    expect([...exempt('state')].sort()).toEqual(
      ['assignments', 'cards', 'catalogVersion', 'locks', 'folders', 'placements', 'copiesMigratedAt', 'entries', 'hiddenCards', 'hiddenDecks', 'hiddenFolders', 'schemaVersion', 'tags', 'updatedAt'].sort(),
    );
  });

  it('SYNC-115 0.36.3 (H-1282) exempts every deck field (UserDeck fields plus updatedAt, createdAt, schemaVersion) except syncedAt, and keeps one ascending index on deletedAt', () => {
    const userDeckFields = [
      'name', 'format', 'source', 'sourceFormat', 'notes', 'catalogVersion', 'duplicatedFrom', 'importRemovedLines',
      'cardsEditedAt', 'forkedFrom', 'history', 'copies', 'copyMarks', 'copiesUpdatedAt', 'legend', 'champion', 'main',
      'sideboard', 'runes', 'battlefields',
    ];
    expect([...exempt('decks')].sort()).toEqual([...userDeckFields, 'updatedAt', 'createdAt', 'schemaVersion'].sort());
    // decks.deletedAt keeps exactly one ascending collection index (hotfix c6fd9c7).
    const deletedAt = file.fieldOverrides.filter((o) => o.collectionGroup === 'decks' && o.fieldPath === 'deletedAt');
    expect(deletedAt).toHaveLength(1);
    expect(deletedAt[0].indexes).toEqual([{ order: 'ASCENDING', queryScope: 'COLLECTION' }]);
  });

  it('SYNC-115 SYNC-018 (c) AC 94 (H-712) exempts the deck history and forkedFrom from indexing', () => {
    expect(exempt('decks').has('history')).toBe(true);
    expect(exempt('decks').has('forkedFrom')).toBe(true);
  });

  it('SYNC-115 v0.22 (H-721) exempts the folders maps, copiesMigratedAt, and the deck copies and copiesUpdatedAt', () => {
    for (const f of ['folders', 'placements', 'copiesMigratedAt']) expect(exempt('state').has(f)).toBe(true);
    for (const f of ['copies', 'copiesUpdatedAt', 'cardsEditedAt', 'forkedFrom', 'history']) expect(exempt('decks').has(f)).toBe(true);
  });

  it('SYNC-115 / SYNC-018 (h) v0.40 (H-1521) exempts the deck copyMarks like copies', () => {
    expect(exempt('decks').has('copyMarks')).toBe(true);
    const o = file.fieldOverrides.filter((x) => x.collectionGroup === 'decks' && x.fieldPath === 'copyMarks');
    expect(o).toHaveLength(1);
    expect(o[0].indexes).toEqual([]);
  });

  it('SYNC-115 v0.23 (H-727) exempts the wishlist entries map', () => {
    expect(exempt('state').has('entries')).toBe(true);
  });

  it('SYNC-171 (d) / SYNC-115 (H-833) exempts the three sharing maps', () => {
    for (const f of ['hiddenDecks', 'hiddenFolders', 'hiddenCards']) expect(exempt('state').has(f)).toBe(true);
  });

  it('SYNC-115 keeps syncedAt indexed and needs no composite index on state or decks', () => {
    expect(file.fieldOverrides.some((o) => o.fieldPath === 'syncedAt')).toBe(false);
    const groups = (file.indexes as { collectionGroup: string }[]).map((i) => i.collectionGroup);
    expect(groups.filter((g) => g === 'state' || g === 'decks')).toEqual([]);
  });

  // ---- H-880 trades (SPEC-019 TRADE-161, TRADE-057) ----
  it('TRADE-161 has the two trades composite indexes (listener and History), plus H-1230 parties + status for the server open-trade queries', () => {
    const fields = (i: unknown) =>
      (i as { fields: { fieldPath: string; order?: string; arrayConfig?: string }[] }).fields.map(
        (f) => `${f.fieldPath}:${f.arrayConfig ?? f.order}`,
      );
    expect(file.indexes.map((i) => [(i as { collectionGroup: string }).collectionGroup, ...fields(i)])).toEqual([
      ['trades', 'parties:CONTAINS', 'status:ASCENDING'],
      ['trades', 'parties:CONTAINS', 'status:ASCENDING', 'updatedAt:DESCENDING'],
      ['trades', 'parties:CONTAINS', 'status:ASCENDING', 'closedAt:DESCENDING'],
    ]);
  });

  it('TRADE-161 exempts the trade history (and the receipt deltas) from indexing; TRADE-057 TTL on expireAt', () => {
    expect(exempt('trades').has('history')).toBe(true);
    expect(exempt('tradeReceipts').has('deltas')).toBe(true);
    const ttl = file.fieldOverrides.filter((o) => (o as Override & { ttl?: boolean }).ttl === true);
    expect(ttl.map((o) => `${o.collectionGroup}.${o.fieldPath}`).sort()).toEqual(['trades.expireAt', 'tradeReceipts.expireAt'].sort());
    expect(file.fieldOverrides.some((o) => o.collectionGroup === 'tradeReceipts' && o.fieldPath === 'syncedAt')).toBe(false);
  });
  // ---- end H-880 ----
});
