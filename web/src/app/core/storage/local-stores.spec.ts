import { EMPTY_SNAPSHOT_AT, type StoredCollection, type StoredViewState, type UserDeck } from '../../shared/storage/records';
import { SHORT_TAG_ID, newTagId } from '../../shared/storage/tag-id';
import { STAND_IN_CACHE_KEY } from '../../shared/prices/stand-in-cache';
import { MemoryBackend } from './kv-backend';
import {
  DeckStoreError,
  LocalCollectionStore,
  LocalDeckLockStore,
  LocalFolderStore,
  LocalDeckStore,
  LocalTagStore,
  LocalViewStateStore,
  STORAGE_KEYS,
  UnreadableRecordError,
  clearLocalData,
} from './local-stores';

const deck = (id: string, over: Partial<UserDeck> = {}): UserDeck => ({
  schemaVersion: 1,
  id,
  name: 'Kennen Tempo',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  createdAt: '2026-11-23T09:00:00.000Z',
  updatedAt: '2026-11-23T09:00:00.000Z',
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [],
  sideboard: [],
  runes: [],
  battlefields: [],
  ...over,
});

describe('browser stores (SPEC-003/006/007/008 as mapped by SPEC-010)', () => {
  let backend: MemoryBackend;
  beforeEach(() => (backend = new MemoryBackend()));

  it('IMP-053 / IMP-052 the collection store saves, loads and keeps the Undo snapshot only when asked', async () => {
    const s = new LocalCollectionStore(backend);
    expect(await s.load()).toBeNull();
    const a = { schemaVersion: 1 as const, updatedAt: 'a', catalogVersion: 'cv', cards: { x: { quantity: 1, byPrinting: {} } } };
    await s.save(a);
    await s.save({ ...a, updatedAt: 'b' });
    expect(await s.loadPrevious()).toBeNull();
    await s.save({ ...a, updatedAt: 'c' }, { snapshotPrevious: true });
    expect((await s.loadPrevious())!.updatedAt).toBe('b');
    expect((await s.load())!.updatedAt).toBe('c');
  });

  it('IMP-052 / IMP-075 (H-158): the first import keeps an empty snapshot; clearPrevious spends it', async () => {
    const s = new LocalCollectionStore(backend);
    const a = { schemaVersion: 1 as const, updatedAt: 'a', catalogVersion: 'cv', cards: { x: { quantity: 1, byPrinting: {} } } };
    await s.save(a, { snapshotPrevious: true });
    expect(await s.loadPrevious()).toEqual({ schemaVersion: 1, updatedAt: EMPTY_SNAPSHOT_AT, catalogVersion: 'cv', cards: {} });
    await s.clearPrevious();
    expect(await s.loadPrevious()).toBeNull();
    expect((await s.load())!.updatedAt).toBe('a');
  });

  it('SYNC-033 / COLL-071 a newer or corrupt record is unreadable and never overwritten', async () => {
    backend.set(STORAGE_KEYS.tags, JSON.stringify({ schemaVersion: 9, updatedAt: 'x', tags: [], assignments: {} }));
    const tags = new LocalTagStore(backend, new LocalViewStateStore(backend));
    await expect(tags.load()).rejects.toBeInstanceOf(UnreadableRecordError);
    await expect(tags.save({ schemaVersion: 3, updatedAt: 'y', tags: [], assignments: {} })).rejects.toBeInstanceOf(
      UnreadableRecordError,
    );
    expect(JSON.parse(backend.get(STORAGE_KEYS.tags)!).schemaVersion).toBe(9);
    backend.set(STORAGE_KEYS.collection, '{not json');
    await expect(new LocalCollectionStore(backend).load()).rejects.toMatchObject({ reason: 'corrupt' });
  });

  it('SYNC-016 short tag ids: a v2 record with long ids is migrated to t_ + 6 base-62 everywhere (AC 15)', async () => {
    const longId = 't_01HX3K9ABCDEFGHJKMNPQRSTVW';
    backend.set(
      STORAGE_KEYS.tags,
      JSON.stringify({
        schemaVersion: 2,
        updatedAt: '2026-11-01T00:00:00.000Z',
        tags: [{ id: longId, label: 'Trade Binder', key: 'trade binder', colour: null, excludeFromDecks: false, createdAt: '2026-11-01T00:00:00.000Z' }],
        assignments: { 'p:a': [longId], 'p:b': [longId], 'u:c': [longId] },
      }),
    );
    const view: StoredViewState = {
      schemaVersion: 2,
      updatedAt: 'x',
      query: { view: 'entries', tags: { ids: [longId], mode: 'any' } },
      savedViews: [{ id: 'v', name: 'Binder', query: { view: 'entries', tags: { ids: [longId, '_untagged'], mode: 'any' } } }],
    };
    const viewStore = new LocalViewStateStore(backend);
    await viewStore.save(view);
    const store = new LocalTagStore(backend, viewStore, () => Date.parse('2026-11-23T00:00:00.000Z'));
    const t = (await store.load())!;
    const id = t.tags[0].id;
    expect(id).toMatch(SHORT_TAG_ID);
    expect(t.schemaVersion).toBe(3);
    expect(Object.values(t.assignments)).toEqual([[id], [id], [id]]);
    const v = (await viewStore.load())!;
    expect(v.query.tags.ids).toEqual([id]);
    expect(v.savedViews![0].query.tags.ids).toEqual([id, '_untagged']);
    expect(JSON.parse(backend.get(STORAGE_KEYS.tags)!).schemaVersion).toBe(3);
  });

  it('SYNC-016 a colliding new tag id is drawn again', () => {
    const seq = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];
    const id = newTagId(new Set(['t_000000']), () => seq.shift()!);
    expect(id).toBe('t_111111');
  });

  it('DECK-092 / DECK-094 the deck store enforces limits and detects conflicts', async () => {
    const s = new LocalDeckStore(backend);
    const id = '0b7c0000-0000-4000-8000-000000000001';
    await s.create(deck(id));
    await expect(s.create(deck(id))).rejects.toMatchObject({ code: 'EXISTS' });
    expect(await s.update(deck(id, { name: 'x' }), 'stale')).toBe('conflict');
    expect(await s.update(deck(id, { name: 'x', updatedAt: 'n' }), '2026-11-23T09:00:00.000Z')).toBe('ok');
    const huge = deck('0b7c0000-0000-4000-8000-000000000002', {
      main: Array.from({ length: 151 }, (_, i) => ({ cardKey: `c${i}`, name: `c${i}`, qty: 1 })),
    });
    await expect(s.create(huge)).rejects.toBeInstanceOf(DeckStoreError);
    expect((await s.delete(id))!.name).toBe('x');
    expect(await s.list()).toEqual([]);
  });

  it('DECK-091 a newer deck record is listed as unreadable, not returned, and not overwritten', async () => {
    const s = new LocalDeckStore(backend);
    backend.set(`${STORAGE_KEYS.deckPrefix}abc`, JSON.stringify({ ...deck('abc'), schemaVersion: 2 }));
    expect(await s.list()).toEqual([]);
    expect(await s.unreadableIds()).toEqual(['abc']);
    await expect(s.update(deck('abc'), 'x')).rejects.toBeInstanceOf(UnreadableRecordError);
  });

  it('SPEC-006 AC 61 (DECK-075, v0.22): a deck stored before v0.22 (no format) reads as standard with no migration; a stored 2v2 stays 2v2', async () => {
    const s = new LocalDeckStore(backend);
    const old: Partial<UserDeck> = deck('old');
    delete old.format;
    backend.set(`${STORAGE_KEYS.deckPrefix}old`, JSON.stringify(old));
    backend.set(`${STORAGE_KEYS.deckPrefix}two`, JSON.stringify(deck('two', { format: '2v2' })));
    expect((await s.get('old'))!.format).toBe('standard');
    expect((await s.list()).map((d) => [d.id, d.format]).sort()).toEqual([['old', 'standard'], ['two', '2v2']]);
    expect(JSON.parse(backend.get(`${STORAGE_KEYS.deckPrefix}old`)!)).not.toHaveProperty('format'); // read only, nothing written
    backend.set(`${STORAGE_KEYS.deckPrefix}new`, JSON.stringify({ ...old, id: 'new', schemaVersion: 2 }));
    expect((await s.newerDecks()).map((d) => d.format)).toEqual(['standard']);
  });

  it('COPY-057 / COPY-102 the lock store writes v3, one lock per deck, and drops locks whose deck does not exist', async () => {
    const s = new LocalDeckLockStore(backend, async () => new Map([['d1', new Set(['gust', 'hextech ray'])]]));
    await s.save({
      schemaVersion: 3,
      updatedAt: 'x',
      locks: [
        { deckId: 'd1', lockedAt: 'a' },
        { deckId: 'd1', lockedAt: 'c' },
        { deckId: 'gone', lockedAt: 'b' },
      ],
    });
    expect(await s.load()).toEqual({ schemaVersion: 3, updatedAt: 'x', locks: [{ deckId: 'd1', lockedAt: 'a' }] });
  });

  it('COPY-093 / COPY-102 a v1 or v2 record is read as deck locks (never written by a read) and handed raw to the migration', async () => {
    const s = new LocalDeckLockStore(backend, async () => new Map([['d1', new Set(['gust', 'hextech ray'])], ['d2', new Set(['gust'])]]));
    const v2 = {
      schemaVersion: 2,
      updatedAt: 'x',
      locks: [
        { deckId: 'd1', cardKey: 'gust', lockedAt: 'T1' },
        { deckId: 'd1', cardKey: 'hextech ray', lockedAt: 'T2' }, // d1 fully locked
        { deckId: 'd2', cardKey: 'other', lockedAt: 'T3' }, // d2 partly locked: not a deck lock
      ],
    };
    backend.set(STORAGE_KEYS.locks, JSON.stringify(v2));
    expect(await s.load()).toEqual({ schemaVersion: 3, updatedAt: 'x', locks: [{ deckId: 'd1', lockedAt: 'T2' }] });
    expect(JSON.parse(backend.get(STORAGE_KEYS.locks)!)).toEqual(v2);
    expect(await s.loadRaw()).toEqual(v2);
    backend.set(STORAGE_KEYS.locks, JSON.stringify({ schemaVersion: 1, updatedAt: 'x', locks: [{ deckId: 'd2', lockedAt: 'T' }] }));
    expect((await s.load())!.locks).toEqual([{ deckId: 'd2', lockedAt: 'T' }]);
  });

  it('COPY-102 a lock record newer than v3 is unreadable and never overwritten', async () => {
    const s = new LocalDeckLockStore(backend, async () => new Map());
    backend.set(STORAGE_KEYS.locks, JSON.stringify({ schemaVersion: 4, updatedAt: 'x', locks: [] }));
    await expect(s.load()).rejects.toBeInstanceOf(UnreadableRecordError);
    await expect(s.save({ schemaVersion: 3, updatedAt: 'y', locks: [] })).rejects.toBeInstanceOf(UnreadableRecordError);
    expect(JSON.parse(backend.get(STORAGE_KEYS.locks)!).schemaVersion).toBe(4);
  });

  it('COPY-100 / COPY-104 the folders record: saved and read back; a newer one is unreadable and never overwritten', async () => {
    const s = new LocalFolderStore(backend);
    expect(await s.load()).toBeNull();
    const rec = {
      schemaVersion: 1 as const,
      updatedAt: 'x',
      folders: [{ id: 'f_abc123', name: 'Main binder', icon: 'binder' as const, useForDecks: true, createdAt: 'x', updatedAt: 'x' }],
      placements: { f_abc123: { gust: { u: 2 } } },
      copiesMigratedAt: null,
    };
    await s.save(rec);
    expect(await s.load()).toEqual(rec);
    backend.set(STORAGE_KEYS.folders, JSON.stringify({ ...rec, schemaVersion: 2 }));
    await expect(s.load()).rejects.toBeInstanceOf(UnreadableRecordError);
    await expect(s.save(rec)).rejects.toBeInstanceOf(UnreadableRecordError);
  });

  it('H-1821 / COPY-104 the folders record says at once whether it can be read: a newer or damaged one cannot, a missing or good one can', async () => {
    const s = new LocalFolderStore(backend);
    expect(s.unreadable()).toBe(false);
    await s.save({ schemaVersion: 1, updatedAt: 'x', folders: [], placements: {}, copiesMigratedAt: null });
    expect(s.unreadable()).toBe(false);
    for (const bad of ['{not json', JSON.stringify({ schemaVersion: 1 }), JSON.stringify({ schemaVersion: 2, updatedAt: 'x', folders: [], placements: {}, copiesMigratedAt: null })]) {
      backend.set(STORAGE_KEYS.folders, bad);
      expect(s.unreadable(), bad).toBe(true);
      await expect(s.load()).rejects.toBeInstanceOf(UnreadableRecordError);
    }
  });

  it('H-1749 / TEST-010 holdsTestCards answers at once: test data with cards only, not a real, an emptied, a missing or an unreadable collection', async () => {
    const s = new LocalCollectionStore(backend);
    const rec = (catalogVersion: string, cards: StoredCollection['cards']): StoredCollection => ({ schemaVersion: 1, updatedAt: 'x', catalogVersion, cards });
    const cards = { a: { p: { u: 1 } } } as unknown as StoredCollection['cards'];
    expect(s.holdsTestCards()).toBe(false);
    await s.save(rec('test-data-5000', cards));
    expect(s.holdsTestCards()).toBe(true);
    await s.save(rec('test-data-5000', {}));
    expect(s.holdsTestCards()).toBe(false);
    await s.save(rec('1.5.23', cards));
    expect(s.holdsTestCards()).toBe(false);
    backend.set(STORAGE_KEYS.collection, '{not json');
    expect(s.holdsTestCards()).toBe(false);
  });

  it('SYNC-091 clearLocalData removes every Rift Builder record and nothing else', () => {
    backend.set(STORAGE_KEYS.collection, '{}');
    backend.set(STORAGE_KEYS.syncLog, '{}');
    backend.set(`${STORAGE_KEYS.deckPrefix}x`, '{}');
    backend.set('other-app', '1');
    clearLocalData(backend);
    expect(backend.keys()).toEqual(['other-app']);
  });

  it('SYNC-091 / SYNC-096 clearLocalData keeps the public stand-in list without its retry list', () => {
    const list = { readAt: 5, doc: { schemaVersion: 1 } };
    backend.set(STAND_IN_CACHE_KEY, JSON.stringify({ ...list, tried: { 'SFD-R77': 4 } }));
    clearLocalData(backend);
    expect(JSON.parse(backend.get(STAND_IN_CACHE_KEY)!)).toEqual(list);
    backend.set(STAND_IN_CACHE_KEY, '{not json');
    clearLocalData(backend);
    expect(backend.keys()).toEqual([]);
  });
});
