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

describe('firestore.indexes.json (SPEC-010 SYNC-115, AC 23)', () => {
  it('SYNC-115 exempts every state field except syncedAt', () => {
    expect([...exempt('state')].sort()).toEqual(
      ['assignments', 'cards', 'catalogVersion', 'locks', 'folders', 'placements', 'copiesMigratedAt', 'entries', 'hiddenCards', 'hiddenDecks', 'hiddenFolders', 'schemaVersion', 'tags', 'updatedAt'].sort(),
    );
  });

  it('SYNC-115 exempts every deck field (UserDeck fields plus deletedAt, updatedAt, createdAt, schemaVersion) except syncedAt', () => {
    const userDeckFields = [
      'name', 'format', 'source', 'sourceFormat', 'notes', 'catalogVersion', 'duplicatedFrom', 'importRemovedLines',
      'cardsEditedAt', 'forkedFrom', 'history', 'copies', 'copiesUpdatedAt', 'legend', 'champion', 'main', 'sideboard',
      'runes', 'battlefields',
    ];
    expect([...exempt('decks')].sort()).toEqual([...userDeckFields, 'deletedAt', 'updatedAt', 'createdAt', 'schemaVersion'].sort());
  });

  it('SYNC-115 SYNC-018 (c) AC 94 (H-712) exempts the deck history and forkedFrom from indexing', () => {
    expect(exempt('decks').has('history')).toBe(true);
    expect(exempt('decks').has('forkedFrom')).toBe(true);
  });

  it('SYNC-115 v0.22 (H-721) exempts the folders maps, copiesMigratedAt, and the deck copies and copiesUpdatedAt', () => {
    for (const f of ['folders', 'placements', 'copiesMigratedAt']) expect(exempt('state').has(f)).toBe(true);
    for (const f of ['copies', 'copiesUpdatedAt', 'cardsEditedAt', 'forkedFrom', 'history']) expect(exempt('decks').has(f)).toBe(true);
  });

  it('SYNC-115 v0.23 (H-727) exempts the wishlist entries map', () => {
    expect(exempt('state').has('entries')).toBe(true);
  });

  it('SYNC-171 (d) / SYNC-115 (H-833) exempts the three sharing maps', () => {
    for (const f of ['hiddenDecks', 'hiddenFolders', 'hiddenCards']) expect(exempt('state').has(f)).toBe(true);
  });

  it('SYNC-115 keeps syncedAt indexed and needs no composite index', () => {
    expect(file.fieldOverrides.some((o) => o.fieldPath === 'syncedAt')).toBe(false);
    expect(file.indexes).toEqual([]);
  });
});
