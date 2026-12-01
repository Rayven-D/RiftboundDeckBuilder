import type { StoredCollection, StoredDeckLocks, StoredFolders, StoredTags, UserDeck } from '../storage/records';
import { LocalSnapshot, MergeInput, deckFromDoc, deckToDoc, mergePulled } from './merge';
import { validDeck } from './validate';
import { emptySyncLog, hashCard } from './sync-log';
import type { CollectionDoc, DeckDoc, FoldersDoc, LocksDoc, StoredSyncLog, TagsDoc } from './sync-types';

const NOW = 1_000_000;
const coll = (cards: StoredCollection['cards']): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: '2026-11-23T00:00:00.000Z',
  catalogVersion: 'cv',
  cards,
});
const cdoc = (cards: CollectionDoc['cards']): CollectionDoc => ({
  schemaVersion: 1,
  updatedAt: 1,
  syncedAt: 1,
  catalogVersion: 'cv',
  cards,
});
const local = (over: Partial<LocalSnapshot> = {}): LocalSnapshot => ({
  collection: null,
  tags: null,
  locks: null,
  decks: [],
  unreadableDecks: [],
  ...over,
});
const withCards = (log: StoredSyncLog, cards: Record<string, [number, StoredCollection['cards'][string] | null]>) => {
  for (const [k, [t, v]] of Object.entries(cards)) log.cards[k] = { t, deleted: !v, h: v ? hashCard(v) : '' };
  return log;
};
const merge = (over: Partial<MergeInput>) =>
  mergePulled({
    local: local(),
    log: emptySyncLog(),
    pulled: { decks: {}, fullRead: false },
    absentMeansDeleted: true,
    now: NOW,
    ...over,
  });

const deck = (id: string, name: string, updatedAt: number, main = [{ cardKey: 'hextech ray', name: 'Hextech Ray', qty: 3 }]): UserDeck => ({
  schemaVersion: 1,
  id,
  name,
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  createdAt: new Date(1000).toISOString(),
  updatedAt: new Date(updatedAt).toISOString(),
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main,
  sideboard: [],
  runes: [],
  battlefields: [],
});
const D1 = '0b7c0000-0000-4000-8000-000000000001';

describe('mergePulled (SPEC-010 sections E and F)', () => {
  it('SYNC-061 a tie goes to the cloud copy and nothing is pending (AC 7)', () => {
    const lr = { quantity: 2, byPrinting: {} };
    const log = withCards(emptySyncLog(), { 'lightning rush': [5000, lr] });
    log.pending.cards = ['lightning rush'];
    const r = merge({
      local: local({ collection: coll({ 'lightning rush': lr }) }),
      log,
      pulled: { collection: cdoc({ 'lightning rush': { q: 3, t: 5000, p: {} } }), decks: {}, fullRead: false },
    });
    expect(r.collection!.cards['lightning rush'].quantity).toBe(3);
    expect(r.log.pending.cards).toEqual([]);
  });

  it('SYNC-060 / SYNC-042 different cards both survive; a newer local card wins and stays pending', () => {
    const hr = { quantity: 4, byPrinting: {} };
    const log = withCards(emptySyncLog(), { 'hextech ray': [9000, hr] });
    const r = merge({
      local: local({ collection: coll({ 'hextech ray': hr }) }),
      log,
      pulled: {
        collection: cdoc({ 'hextech ray': { q: 2, t: 8000, p: {} }, 'lightning rush': { q: 3, t: 8500, p: {} } }),
        decks: {},
        fullRead: false,
      },
    });
    expect(r.collection!.cards).toEqual({ 'hextech ray': hr, 'lightning rush': { quantity: 3, byPrinting: {} } });
    expect(r.log.pending.cards).toEqual(['hextech ray']);
    expect(r.log.cards['lightning rush'].t).toBe(8500);
  });

  it('SYNC-060 a card is one item: quantity and byPrinting win together (Σ p ≤ q holds)', () => {
    const mine = { quantity: 5, byPrinting: { 'OGN-001a': 5 } };
    const log = withCards(emptySyncLog(), { 'hextech ray': [1000, mine] });
    const r = merge({
      local: local({ collection: coll({ 'hextech ray': mine }) }),
      log,
      pulled: { collection: cdoc({ 'hextech ray': { q: 2, t: 2000, p: { 'OGN-001b': 1 } } }), decks: {}, fullRead: false },
    });
    expect(r.collection!.cards['hextech ray']).toEqual({ quantity: 2, byPrinting: { 'OGN-001b': 1 } });
  });

  it('SYNC-044 absent means deleted only after a first sync; pending items are kept', () => {
    const a = { quantity: 1, byPrinting: {} };
    const log = withCards(emptySyncLog(), { gone: [100, a], mine: [200, a] });
    log.pending.cards = ['mine'];
    const input = {
      local: local({ collection: coll({ gone: a, mine: a }) }),
      log,
      pulled: { collection: cdoc({}), decks: {}, fullRead: false },
    };
    expect(Object.keys(merge(input).collection!.cards)).toEqual(['mine']);
    expect(merge({ ...input, absentMeansDeleted: false }).collection).toBeUndefined();
  });

  it('SYNC-047 an invalid item is skipped and flagged; a valid one beside it is merged (AC 30)', () => {
    const r = merge({
      local: local({ collection: coll({ 'hextech ray': { quantity: 3, byPrinting: {} } }) }),
      log: withCards(emptySyncLog(), { 'hextech ray': [10, { quantity: 3, byPrinting: {} }] }),
      pulled: {
        collection: cdoc({
          'hextech ray': { q: 2, t: 5000, p: { 'OGN-001a': 3 } },
          'lightning rush': { q: 1, t: 5000, p: {} },
        }),
        decks: {},
        fullRead: false,
      },
    });
    expect(r.invalid).toBe(true);
    expect(r.collection!.cards['hextech ray'].quantity).toBe(3);
    expect(r.collection!.cards['lightning rush'].quantity).toBe(1);
    expect(r.log.pending.cards).toEqual([]);
  });

  it('SYNC-046 a newer collection schema is not merged and is reported read-only', () => {
    const r = merge({ pulled: { collection: { ...cdoc({ x: { q: 1, t: 1, p: {} } }), schemaVersion: 2 }, decks: {}, fullRead: false } });
    expect(r.collection).toBeUndefined();
    expect(r.newerSchema).toEqual(['collection']);
  });

  it('SYNC-033 an unreadable local area is not merged', () => {
    const r = merge({
      local: local({ collection: 'unreadable' }),
      pulled: { collection: cdoc({ x: { q: 1, t: 1, p: {} } }), decks: {}, fullRead: false },
    });
    expect(r.collection).toBeUndefined();
    expect(r.log.cards).toEqual({});
  });

  describe('tags', () => {
    const tags = (list: StoredTags['tags'], assignments: StoredTags['assignments'] = {}): StoredTags => ({
      schemaVersion: 3,
      updatedAt: 'x',
      tags: list,
      assignments,
    });
    const tag = (id: string, label: string, createdAt: number) => ({
      id,
      label,
      key: label.toLowerCase(),
      colour: null,
      excludeFromDecks: false,
      createdAt: new Date(createdAt).toISOString(),
    });
    const tdoc = (t: TagsDoc['tags'], a: TagsDoc['assignments']): TagsDoc => ({
      schemaVersion: 1,
      updatedAt: 1,
      syncedAt: 1,
      tags: t,
      assignments: a,
    });

    it('SYNC-065 same key: the earlier tag is kept, assignments move, the other becomes a pending tombstone (AC 14)', () => {
      const r = merge({
        local: local({ tags: tags([tag('t_Z9y8x7', 'trade binder', 2000)], { 'p:OGN-002a': ['t_Z9y8x7'] }) }),
        log: (() => {
          const l = emptySyncLog();
          l.tags['t_Z9y8x7'] = { t: 2000, deleted: false, h: 'x' };
          l.assignments['p:OGN-002a'] = { t: 2000, deleted: false, h: 'y' };
          l.pending.tags = ['t_Z9y8x7'];
          l.pending.assignments = ['p:OGN-002a'];
          return l;
        })(),
        pulled: {
          tags: tdoc(
            { t_a1B2c3: { label: 'Trade Binder', key: 'trade binder', colour: null, excludeFromDecks: false, createdAt: 1000, updatedAt: 1000 } },
            { 'p:OGN-001a': { a: ['t_a1B2c3'], t: 1000 } },
          ),
          decks: {},
          fullRead: false,
        },
      });
      expect(r.tags!.tags.map((t) => t.id)).toEqual(['t_a1B2c3']);
      expect(r.tags!.assignments['p:OGN-002a']).toEqual(['t_a1B2c3']);
      expect(r.log.tags['t_Z9y8x7'].deleted).toBe(true);
      expect(r.log.pending.tags).toContain('t_Z9y8x7');
      expect(r.log.pending.assignments).toContain('p:OGN-002a');
      expect(r.log.assignments['p:OGN-002a'].t).toBeGreaterThan(2000);
    });

    it('SYNC-066 ids of deleted or unknown tags are removed from every list', () => {
      const r = merge({
        local: local({ tags: tags([tag('t_Keep01', 'Keep', 1)], { 'u:x': ['t_Keep01', 't_Gone01'] }) }),
        log: (() => {
          const l = emptySyncLog();
          l.tags['t_Keep01'] = { t: 1, deleted: false, h: 'h' };
          l.tags['t_Gone01'] = { t: 1, deleted: false, h: 'h' };
          return l;
        })(),
        pulled: { tags: tdoc({ t_Gone01: { deleted: true, updatedAt: 5 }, t_Keep01: { label: 'Keep', key: 'keep', colour: null, excludeFromDecks: false, createdAt: 1, updatedAt: 1 } }, {}), decks: {}, fullRead: false },
        absentMeansDeleted: false,
      });
      expect(r.tags!.assignments['u:x']).toEqual(['t_Keep01']);
      expect(r.log.pending.assignments).toEqual(['u:x']);
    });
  });

  describe('decks and locks (SYNC-017 v0.22: one entry per deck, key `d|<deckId>`)', () => {
    const ldoc = (locks: LocksDoc['locks']): LocksDoc => ({ schemaVersion: 1, updatedAt: 1, syncedAt: 1, locks });
    const K1 = `d|${D1}`;
    const locks = (ids: [string, number][]): StoredDeckLocks => ({
      schemaVersion: 3,
      updatedAt: 'x',
      locks: ids.map(([deckId, t]) => ({ deckId, lockedAt: new Date(t).toISOString() })),
    });
    const iso = (t: number) => new Date(t).toISOString();
    const migratedFolders = (): StoredFolders => ({
      schemaVersion: 1,
      updatedAt: 'x',
      folders: [],
      placements: {},
      copiesMigratedAt: iso(500),
    });

    it('SYNC-071 a lock on a deck deleted elsewhere is dropped and becomes a pending unlock tombstone (AC 11)', () => {
      const log = emptySyncLog();
      log.knownDecks[D1] = 500;
      log.locks[K1] = { t: 600, unlocked: false, h: iso(600) };
      const tomb: DeckDoc = { schemaVersion: 1, createdAt: 100, updatedAt: 900, deletedAt: 900, syncedAt: 2 };
      const r = merge({
        local: local({ decks: [deck(D1, 'Kennen Tempo', 500)], locks: locks([[D1, 600]]) }),
        log,
        pulled: { decks: { [D1]: tomb }, fullRead: false },
      });
      expect(r.decksDelete).toEqual([D1]);
      expect(r.locks).toEqual({ schemaVersion: 3, updatedAt: iso(NOW), locks: [] });
      expect(r.log.locks[K1]).toMatchObject({ unlocked: true });
      expect(r.log.pending.locks).toEqual([K1]);
    });

    it('SYNC-072 v0.22: a locked deck whose cards changed elsewhere keeps its lock; the notice stays', () => {
      const log = emptySyncLog();
      log.locks[K1] = { t: 600, unlocked: false, h: iso(600) };
      const changed = deckToDoc(deck(D1, 'Kennen Tempo', 700, [{ cardKey: 'hextech ray', name: 'Hextech Ray', qty: 4 }]));
      const r = merge({
        local: local({ decks: [deck(D1, 'Kennen Tempo', 500)], locks: locks([[D1, 600]]) }),
        log,
        pulled: { decks: { [D1]: changed }, fullRead: false },
      });
      expect(r.decksPut[0].main[0].qty).toBe(4);
      expect(r.locks).toBeUndefined();
      expect(r.log.pending.locks).toEqual([]);
      expect(r.notices).toEqual(["'Kennen Tempo' changed on another device while it was locked."]);
    });

    it('SYNC-073 / SPEC-010 AC 96: the later of lock and unlock wins, per deck', () => {
      const log = emptySyncLog();
      log.locks[K1] = { t: 1000, unlocked: false, h: iso(1000) };
      const r = merge({
        local: local({ decks: [deck(D1, 'K', 1)], locks: locks([[D1, 1000]]) }),
        log,
        pulled: { locks: ldoc({ [K1]: { lockedAt: null, updatedAt: 1500 } }), decks: {}, fullRead: false },
      });
      expect(r.locks!.locks).toEqual([]);
      const r2 = merge({
        local: local({ decks: [deck(D1, 'K', 1)], locks: locks([[D1, 1000]]) }),
        log,
        pulled: { locks: ldoc({ [K1]: { lockedAt: null, updatedAt: 900 } }), decks: {}, fullRead: false },
      });
      expect(r2.locks).toBeUndefined();
      expect(r2.log.pending.locks).toEqual([K1]);
    });

    it('SYNC-075 a merge never creates a lock the cloud does not hold', () => {
      const r = merge({
        local: local({ decks: [deck(D1, 'K', 1)] }),
        pulled: { decks: { [D1]: deckToDoc(deck(D1, 'K', 2)) }, fullRead: true },
      });
      expect(r.locks).toBeUndefined();
    });

    it('SPEC-010 AC 96 a v3 key `d|<id>` and a pre-v0.18 key `<id>` for the same deck: only the v3 key is a lock; the old one is removed at the next lock write', () => {
      const r = merge({
        local: local({ decks: [deck(D1, 'Kennen Tempo', 1)], locks: locks([]) }),
        pulled: {
          locks: ldoc({ [D1]: { lockedAt: 300, updatedAt: 300 }, [K1]: { lockedAt: null, updatedAt: 400 } }),
          decks: {},
          fullRead: false,
        },
        absentMeansDeleted: false,
      });
      expect(r.locks).toBeUndefined(); // still no lock: the pre-v0.18 key is never read as a v3 lock
      expect(r.log.locks[D1]).toEqual({ t: 300, unlocked: true, h: '' });
      expect(r.log.pending.locks).toEqual([]); // removed with the next lock write, not on its own
    });

    it('SYNC-017 v0.22 a stale v0.18 key after the migration is ignored (a non-pending tombstone)', () => {
      const log = emptySyncLog();
      log.locks[K1] = { t: 600, unlocked: false, h: iso(600) };
      const r = merge({
        local: local({ decks: [deck(D1, 'K', 1)], locks: locks([[D1, 600]]), folders: migratedFolders() }),
        log,
        pulled: { locks: ldoc({ [K1]: { lockedAt: 600, updatedAt: 600 }, [`${D1}|gust`]: { lockedAt: 900, updatedAt: 900 } }), decks: {}, fullRead: false },
        absentMeansDeleted: false,
      });
      expect(r.locks).toBeUndefined();
      expect(r.log.locks[`${D1}|gust`]).toEqual({ t: 900, unlocked: true, h: '' });
      expect(r.log.pending.locks).toEqual([]);
    });

    it('COPY-093 / SYNC-017 before the migration the record stays v2: v0.18 keys merge into it, a `d|` key is only remembered in the log', () => {
      const tempo = deck(D1, 'Kennen Tempo', 1, [
        { cardKey: 'hextech ray', name: 'Hextech Ray', qty: 3 },
        { cardKey: 'gust', name: 'Gust', qty: 2 },
      ]);
      const r = merge({
        local: local({ decks: [tempo] }),
        pulled: {
          locks: ldoc({
            [`${D1}|hextech ray`]: { lockedAt: 600, updatedAt: 600 },
            [`${D1}|gust`]: { lockedAt: 610, updatedAt: 610 },
            [`d|${D1}`]: { lockedAt: 700, updatedAt: 700 },
          }),
          decks: {},
          fullRead: false,
        },
        absentMeansDeleted: false,
      });
      expect(r.locks).toEqual({
        schemaVersion: 2,
        updatedAt: iso(NOW),
        locks: [
          { deckId: D1, cardKey: 'hextech ray', lockedAt: iso(600) },
          { deckId: D1, cardKey: 'gust', lockedAt: iso(610) },
        ],
      });
      expect(r.log.locks[K1]).toEqual({ t: 700, unlocked: false, h: iso(700) });
      expect(r.log.pending.locks).toEqual([]);
    });

    it('COPY-093 before the migration a pre-v0.18 key with v0.18 keys becomes a name lock on every counted name of its deck', () => {
      const D2 = '0b7c0000-0000-4000-8000-000000000002';
      const r = merge({
        local: local({ decks: [deck(D1, 'Kennen Tempo', 1), deck(D2, 'Other', 1, [{ cardKey: 'gust', name: 'Gust', qty: 1 }])] }),
        pulled: {
          locks: ldoc({ [D1]: { lockedAt: 300, updatedAt: 300 }, [`${D2}|gust`]: { lockedAt: 400, updatedAt: 400 } }),
          decks: {},
          fullRead: false,
        },
        absentMeansDeleted: false,
      });
      expect(r.locks!.schemaVersion).toBe(2);
      expect((r.locks as { locks: unknown[] }).locks).toEqual([
        { deckId: D1, cardKey: 'hextech ray', lockedAt: iso(300) },
        { deckId: D2, cardKey: 'gust', lockedAt: iso(400) },
      ]);
    });

    it('SPEC-010 AC 96 / COPY-090: a device whose v2 record is still stored pulls copiesMigratedAt: its record becomes the cloud v3 locks', () => {
      const log = emptySyncLog();
      log.locks[`${D1}|hextech ray`] = { t: 600, unlocked: false, h: iso(600) };
      const r = merge({
        local: local({
          decks: [deck(D1, 'Kennen Tempo', 1)],
          locks: { schemaVersion: 2, updatedAt: 'x', locks: [{ deckId: D1, cardKey: 'hextech ray', lockedAt: iso(600) }] },
        }),
        log,
        pulled: {
          folders: { schemaVersion: 1, updatedAt: 900, syncedAt: 900, folders: {}, placements: {}, copiesMigratedAt: 900 },
          locks: ldoc({ [K1]: { lockedAt: 600, updatedAt: 900 } }),
          decks: {},
          fullRead: false,
        },
        absentMeansDeleted: false,
      });
      expect(r.folders!.copiesMigratedAt).toBe(iso(900));
      expect(r.locks).toEqual({ schemaVersion: 3, updatedAt: iso(NOW), locks: [{ deckId: D1, lockedAt: iso(600) }] });
      expect(r.log.locks[`${D1}|hextech ray`]).toEqual({ t: 600, unlocked: true, h: '' });
      expect(r.log.pending.locks).toEqual([]);
    });

    it('SYNC-018 (d) / SYNC-060 v0.22 the deck change time is max(updatedAt, copiesUpdatedAt): a newer copies-only change wins over an older card edit', () => {
      const mine = { ...deck(D1, 'Kennen Tempo', 1000), copies: { 'hextech ray': { u: 1 } }, copiesUpdatedAt: iso(2000) };
      const log = emptySyncLog();
      log.knownDecks[D1] = 2000;
      const theirs = deckToDoc(deck(D1, 'Kennen Tempo', 1500, [{ cardKey: 'hextech ray', name: 'Hextech Ray', qty: 2 }]));
      const r = merge({ local: local({ decks: [mine] }), log, pulled: { decks: { [D1]: theirs }, fullRead: false } });
      expect(r.decksPut).toEqual([]);
      expect(r.log.pending.decks).toEqual([D1]);
      // A pulled copies-only change newer than the local card edit wins, with its copies.
      const pulledCopies = deckToDoc({ ...deck(D1, 'Kennen Tempo', 1000), copies: { 'hextech ray': { 'OGN-001': 2 } }, copiesUpdatedAt: iso(2500) });
      const r2 = merge({ local: local({ decks: [mine] }), log, pulled: { decks: { [D1]: pulledCopies }, fullRead: false } });
      expect(r2.decksPut[0].copies).toEqual({ 'hextech ray': { 'OGN-001': 2 } });
      expect(r2.decksPut[0].updatedAt).toBe(iso(1000));
      expect(r2.log.knownDecks[D1]).toBe(2500);
      expect(r2.notices).toEqual([]);
    });

    it('SYNC-018 (a) v0.22 copies and copiesUpdatedAt round-trip through the deck document; a tombstone carries none', () => {
      const d = { ...deck(D1, 'K', 1000), copies: { gust: { u: 1, 'OGN-002': 2 } }, copiesUpdatedAt: iso(1500) };
      const doc = deckToDoc(d);
      expect(doc.copies).toEqual(d.copies);
      expect(doc.copiesUpdatedAt).toBe(1500);
      expect(deckFromDoc(D1, doc)).toEqual(d);
      expect(validDeck(D1, doc)).toBe(true);
      expect(validDeck(D1, { ...doc, copies: { gust: { u: 0 } } })).toBe(false);
      expect(validDeck(D1, { ...doc, copiesUpdatedAt: 'x' })).toBe(false);
    });

    it('SYNC-044 a full read removes a local deck missing from the cloud unless it is pending', () => {
      const log = emptySyncLog();
      log.knownDecks[D1] = 1;
      const r = merge({ local: local({ decks: [deck(D1, 'K', 1)] }), log, pulled: { decks: {}, fullRead: true } });
      expect(r.decksDelete).toEqual([D1]);
      log.pending.decks = [D1];
      expect(merge({ local: local({ decks: [deck(D1, 'K', 1)] }), log, pulled: { decks: {}, fullRead: true } }).decksDelete).toEqual([]);
    });

    it('SYNC-041 merge writes keep the pulled times and leave nothing pending (AC 34)', () => {
      const r = merge({
        pulled: {
          collection: cdoc({ 'hextech ray': { q: 4, t: 1205, p: {} } }),
          decks: { [D1]: deckToDoc(deck(D1, 'Kennen Tempo', 1206)) },
          fullRead: false,
        },
      });
      expect(r.log.cards['hextech ray'].t).toBe(1205);
      expect(r.log.knownDecks[D1]).toBe(1206);
      expect(r.decksPut[0].updatedAt).toBe(new Date(1206).toISOString());
      expect(r.log.pending).toMatchObject({ cards: [], decks: [], tags: [], assignments: [], locks: [] });
      expect(r.log.recordUpdatedAt.collection).toBe(r.collection!.updatedAt);
    });
  });

  describe('folders (SYNC-020 v0.22)', () => {
    const F1 = 'f_AAAAAA';
    const F2 = 'f_BBBBBB';
    const iso = (t: number) => new Date(t).toISOString();
    const fdoc = (over: Partial<FoldersDoc> = {}): FoldersDoc => ({
      schemaVersion: 1,
      updatedAt: 1,
      syncedAt: 1,
      folders: {},
      placements: {},
      copiesMigratedAt: null,
      ...over,
    });
    const liveFolder = (name: string, t: number) => ({ name, icon: 'binder' as const, useForDecks: true, createdAt: 100, updatedAt: t });
    const localFolders = (over: Partial<StoredFolders> = {}): StoredFolders => ({
      schemaVersion: 1,
      updatedAt: 'x',
      folders: [{ id: F1, name: 'Binder', icon: 'binder', useForDecks: true, createdAt: iso(100), updatedAt: iso(200) }],
      placements: { [F1]: { 'ion arc': { 'OGN-012': 2 } } },
      copiesMigratedAt: null,
      ...over,
    });

    it('SYNC-020 / SYNC-060 a pulled folders document merges per folder and per placement; the newer wins', () => {
      const log = emptySyncLog();
      log.folders = { [F1]: { t: 200, deleted: false, h: 'h' } };
      log.placements = { [`${F1}|ion arc`]: { t: 500, deleted: false, h: 'h' } };
      const r = merge({
        local: local({ folders: localFolders() }),
        log,
        pulled: {
          folders: fdoc({
            folders: { [F1]: liveFolder('Trade binder', 300), [F2]: liveFolder('Box', 300) },
            placements: { [`${F1}|ion arc`]: { c: { 'OGN-012': 1 }, t: 400 }, [`${F2}|gust`]: { c: { u: 2 }, t: 400 } },
          }),
          decks: {},
          fullRead: false,
        },
        absentMeansDeleted: false,
      });
      expect(r.folders!.folders.map((f) => f.name)).toEqual(['Trade binder', 'Box']);
      expect(r.folders!.placements).toEqual({ [F1]: { 'ion arc': { 'OGN-012': 2 } }, [F2]: { gust: { u: 2 } } });
      expect(r.log.pending.placements).toEqual([`${F1}|ion arc`]); // the local placement was newer (SYNC-042)
      expect(r.log.pending.folders).toEqual([]);
    });

    it('SYNC-020 a pulled folder tombstone deletes the folder; its placements left on this device become pending tombstones', () => {
      const r = merge({
        local: local({ folders: localFolders() }),
        pulled: { folders: fdoc({ folders: { [F1]: { deleted: true, updatedAt: 900 } } }), decks: {}, fullRead: false },
        absentMeansDeleted: false,
      });
      expect(r.folders!.folders).toEqual([]);
      expect(r.folders!.placements).toEqual({});
      expect(r.log.placements![`${F1}|ion arc`]).toMatchObject({ deleted: true });
      expect(r.log.pending.placements).toEqual([`${F1}|ion arc`]);
    });

    it('SYNC-047 an invalid folder or placement is skipped', () => {
      const r = merge({
        pulled: {
          folders: fdoc({
            folders: { bad: liveFolder('X', 1), [F1]: { ...liveFolder('', 1) } },
            placements: { [`${F2}|gust`]: { c: { u: 0 }, t: 1 }, 'nope|gust': { c: { u: 1 }, t: 1 } },
          }),
          decks: {},
          fullRead: false,
        },
      });
      expect(r.invalid).toBe(true);
      expect(r.folders).toEqual({ schemaVersion: 1, updatedAt: iso(NOW), folders: [], placements: {}, copiesMigratedAt: null });
    });

    it('SYNC-020 / COPY-090 copiesMigratedAt: once set anywhere it stays set, and the pull marks it synced', () => {
      const r = merge({
        local: local({ folders: localFolders() }),
        pulled: { folders: fdoc({ copiesMigratedAt: 700 }), decks: {}, fullRead: false },
        absentMeansDeleted: false,
      });
      expect(r.folders!.copiesMigratedAt).toBe(iso(700));
      expect(r.log.copiesMigratedSynced).toBe(true);
      const kept = merge({
        local: local({ folders: localFolders({ copiesMigratedAt: iso(600) }) }),
        pulled: { folders: fdoc({ copiesMigratedAt: null }), decks: {}, fullRead: false },
        absentMeansDeleted: false,
      });
      expect(kept.folders?.copiesMigratedAt ?? iso(600)).toBe(iso(600));
    });

    it('SYNC-046 a newer folders document makes the area read-only; an unreadable local record is never merged', () => {
      expect(merge({ pulled: { folders: fdoc({ schemaVersion: 2 }), decks: {}, fullRead: false } }).newerSchema).toEqual(['folders']);
      const r = merge({ local: local({ folders: 'unreadable' }), pulled: { folders: fdoc(), decks: {}, fullRead: false } });
      expect(r.folders).toBeUndefined();
    });
  });
});
