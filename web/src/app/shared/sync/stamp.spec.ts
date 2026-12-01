import type { StoredCollection, StoredDeckLocks, StoredFolders, UserDeck } from '../storage/records';
import {
  cancelDeckDelete,
  deckChangeTime,
  isCopiesOnlyChange,
  nextStamp,
  reconcileCollection,
  reconcileDecks,
  reconcileLocks,
  stampCollection,
  stampDeckDelete,
  stampDeckSave,
  stampFolders,
  stampLocks,
} from './stamp';
import { canonicalJson, emptySyncLog, fnv1a } from './sync-log';

const coll = (updatedAt: string, cards: StoredCollection['cards']): StoredCollection => ({
  schemaVersion: 1,
  updatedAt,
  catalogVersion: 'cv',
  cards,
});
const deck = (updatedAt: string): UserDeck => ({
  schemaVersion: 1,
  id: '0b7c0000-0000-4000-8000-000000000001',
  name: 'Kennen Tempo',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  createdAt: '2026-11-23T09:00:00.000Z',
  updatedAt,
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [],
  sideboard: [],
  runes: [],
  battlefields: [],
});

describe('stamping (SPEC-010 SYNC-031, SYNC-032, SYNC-035, SYNC-062)', () => {
  it('SYNC-062 stamps are max(now, previous + 1)', () => {
    expect(nextStamp(900, 1000)).toBe(1001);
    expect(nextStamp(2000, 1000)).toBe(2000);
    expect(nextStamp(5, undefined)).toBe(5);
  });

  it('SYNC-031 only items that changed, appeared or disappeared are stamped and pending', () => {
    let log = stampCollection(emptySyncLog(), coll('a', { x: { quantity: 1, byPrinting: {} }, y: { quantity: 2, byPrinting: {} } }), 100);
    log.pending.cards = [];
    log = stampCollection(log, coll('b', { x: { quantity: 1, byPrinting: {} }, y: { quantity: 2, byPrinting: { p1: 1 } } }), 200);
    expect(log.cards['x'].t).toBe(100);
    expect(log.cards['y'].t).toBe(200);
    expect(log.pending.cards).toEqual(['y']);
    log = stampCollection(log, coll('c', { y: { quantity: 2, byPrinting: { p1: 1 } } }), 300);
    expect(log.cards['x']).toEqual({ t: 300, deleted: true, h: '' });
    expect(log.recordUpdatedAt.collection).toBe('c');
  });

  it('SYNC-031 / SYNC-017 v0.22 a deck lock (key "d|<deckId>") changes when added, removed or its lockedAt differs', () => {
    const l = (locks: StoredDeckLocks['locks']): StoredDeckLocks => ({ schemaVersion: 3, updatedAt: 'u', locks });
    let log = stampLocks(emptySyncLog(), l([{ deckId: 'd', lockedAt: 'A' }]), 10);
    expect(log.pending.locks).toEqual(['d|d']);
    log.pending.locks = [];
    log = stampLocks(log, l([{ deckId: 'd', lockedAt: 'A' }]), 20);
    expect(log.pending.locks).toEqual([]);
    log = stampLocks(log, l([{ deckId: 'd', lockedAt: 'B' }]), 30);
    expect(log.locks['d|d']).toEqual({ t: 30, unlocked: false, h: 'B' });
    log = stampLocks(log, l([]), 25);
    expect(log.locks['d|d']).toEqual({ t: 31, unlocked: true, h: '' });
  });

  it('SYNC-017 v0.22 / COPY-093 migration: live v0.18 and pre-v0.18 log entries are never current, so they become pending tombstones', () => {
    const log = emptySyncLog();
    log.locks['d'] = { t: 5, unlocked: false, h: 'A' };
    log.locks['d|gust'] = { t: 5, unlocked: false, h: 'A' };
    const next = stampLocks(log, { schemaVersion: 3, updatedAt: 'u', locks: [{ deckId: 'd', lockedAt: 'A' }] }, 10);
    expect(next.locks['d']).toEqual({ t: 10, unlocked: true, h: '' });
    expect(next.locks['d|gust']).toEqual({ t: 10, unlocked: true, h: '' });
    expect(next.locks['d|d']).toEqual({ t: 10, unlocked: false, h: 'A' });
    expect(next.pending.locks.sort()).toEqual(['d', 'd|d', 'd|gust']);
  });

  it('SYNC-017 v0.22 / COPY-093 reconcile never stamps a v1 or v2 record (migration input)', () => {
    const log = emptySyncLog();
    const v2 = { schemaVersion: 2 as const, updatedAt: 'u2', locks: [{ deckId: 'd', cardKey: 'gust', lockedAt: 'A' }] };
    expect(reconcileLocks(log, v2)).toBe(log);
    expect(reconcileLocks(log, { schemaVersion: 1, updatedAt: 'u1', locks: [{ deckId: 'd', lockedAt: 'A' }] })).toBe(log);
  });

  it('SYNC-020 a folders save stamps each folder and each placement `<folderId>|<cardKey>`; a folder delete tombstones both', () => {
    const iso = '2026-11-30T12:00:00.000Z';
    const rec = (withFolder: boolean): StoredFolders => ({
      schemaVersion: 1,
      updatedAt: iso,
      folders: withFolder ? [{ id: 'f_AAAAAA', name: 'Binder', icon: 'binder', useForDecks: true, createdAt: iso, updatedAt: iso }] : [],
      placements: withFolder ? { f_AAAAAA: { 'ion arc': { 'OGN-012': 2 } } } : {},
      copiesMigratedAt: null,
    });
    let log = stampFolders(emptySyncLog(), rec(true), 10);
    expect(log.pending.folders).toEqual(['f_AAAAAA']);
    expect(log.pending.placements).toEqual(['f_AAAAAA|ion arc']);
    log = { ...log, pending: { ...log.pending, folders: [], placements: [] } };
    expect(stampFolders(log, rec(true), 20).pending.folders).toEqual([]);
    log = stampFolders(log, rec(false), 30);
    expect(log.folders!['f_AAAAAA']).toEqual({ t: 30, deleted: true, h: '' });
    expect(log.placements!['f_AAAAAA|ion arc']).toEqual({ t: 30, deleted: true, h: '' });
    expect(log.pending.copiesMigrated).toBeUndefined();
  });

  it('SYNC-020 / COPY-090 a local copiesMigratedAt the cloud does not have is pending', () => {
    const iso = '2026-11-30T12:00:00.000Z';
    const rec: StoredFolders = { schemaVersion: 1, updatedAt: iso, folders: [], placements: {}, copiesMigratedAt: iso };
    expect(stampFolders(emptySyncLog(), rec, 10).pending.copiesMigrated).toBe(true);
    expect(stampFolders({ ...emptySyncLog(), copiesMigratedSynced: true }, rec, 10).pending.copiesMigrated).toBeUndefined();
  });

  it('SYNC-018 (d) v0.22 a copies-only save sets copiesUpdatedAt (monotonic) and keeps updatedAt; the change time is the max', () => {
    const d = deck('2026-11-23T10:00:00.000Z');
    const t0 = Date.parse('2026-11-23T10:00:00.000Z');
    const moved = { ...d, copies: { gust: { u: 1 } } };
    const s = stampDeckSave(emptySyncLog(), moved, d, t0 - 5000);
    expect(s.deck.updatedAt).toBe(d.updatedAt);
    expect(s.deck.copiesUpdatedAt).toBe(new Date(t0 + 1).toISOString());
    expect(s.log.knownDecks[d.id]).toBe(t0 + 1);
    expect(s.log.pending.decks).toEqual([d.id]);
    expect(isCopiesOnlyChange(moved, d)).toBe(true);
    expect(deckChangeTime(s.deck)).toBe(t0 + 1);
    // A change of anything else is a normal save: updatedAt moves past the copies change.
    const renamed = stampDeckSave(s.log, { ...s.deck, name: 'Other' }, s.deck, t0);
    expect(renamed.deck.updatedAt).toBe(new Date(t0 + 2).toISOString());
  });

  it('SYNC-032 reconcile stamps only what differs from the hashes, with the record’s updatedAt; unchanged record → no-op', () => {
    const t1 = '2026-11-23T10:00:00.000Z';
    const t2 = '2026-11-23T11:00:00.000Z';
    const log = stampCollection(emptySyncLog(), coll(t1, { x: { quantity: 1, byPrinting: {} }, y: { quantity: 1, byPrinting: {} } }), 100);
    expect(reconcileCollection(log, coll(t1, {}))).toBe(log);
    const after = reconcileCollection(log, coll(t2, { x: { quantity: 1, byPrinting: {} }, y: { quantity: 4, byPrinting: {} } }));
    expect(after.cards['x'].t).toBe(100);
    expect(after.cards['y'].t).toBe(Date.parse(t2));
    expect(reconcileCollection(emptySyncLog(), null).cards).toEqual({}); // SYNC-033: missing → no tombstones
  });

  it('SYNC-032 a record saved before the sync log has every item stamped once with its updatedAt', () => {
    const t = '2026-11-01T00:00:00.000Z';
    const log = reconcileCollection(emptySyncLog(), coll(t, { a: { quantity: 1, byPrinting: {} }, b: { quantity: 2, byPrinting: {} } }));
    expect(Object.values(log.cards).map((e) => e.t)).toEqual([Date.parse(t), Date.parse(t)]);
    expect(log.pending.cards).toEqual(['a', 'b']);
  });

  it('SYNC-031 deck saves and deletes are monotonic on a lagging clock (AC 24)', () => {
    const noon = Date.parse('2026-11-23T12:00:00.000Z');
    const pulled = deck('2026-11-23T12:00:00.000Z');
    const log = emptySyncLog();
    log.knownDecks[pulled.id] = noon;
    const saved = stampDeckSave(log, { ...pulled, name: 'Renamed' }, pulled, Date.parse('2026-11-23T11:52:00.000Z'));
    expect(saved.deck.updatedAt).toBe('2026-11-23T12:00:00.001Z');
    const del = stampDeckDelete(saved.log, saved.deck, Date.parse('2026-11-23T11:53:00.000Z'));
    expect(del.deckTombstones[pulled.id].deletedAt).toBe(noon + 2);
    expect(del.pending.decks).toEqual([pulled.id]);
  });

  it('SYNC-035 Undo inside the window cancels the tombstone; after the window it does not', () => {
    const d = deck('2026-11-23T12:00:00.000Z');
    const log = emptySyncLog();
    log.knownDecks[d.id] = Date.parse(d.updatedAt);
    const del = stampDeckDelete(log, d, 1_000);
    const undone = cancelDeckDelete(del, d, 5_000)!;
    expect(undone.deckTombstones).toEqual({});
    expect(undone.pending.decks).toEqual([]);
    expect(undone.knownDecks[d.id]).toBe(Date.parse(d.updatedAt));
    expect(cancelDeckDelete(del, d, 11_000)).toBeNull();
  });

  it('SYNC-032 a known deck missing from the store is tombstoned; an unreadable one never is', () => {
    const log = emptySyncLog();
    log.knownDecks['a'] = 10;
    log.knownDecks['b'] = 10;
    const r = reconcileDecks(log, [], ['b'], 50);
    expect(Object.keys(r.deckTombstones)).toEqual(['a']);
    expect(r.pending.decks).toEqual(['a']);
  });

  it('SYNC-018 a reconciled deck tombstone carries the deck createdAt, not its last updatedAt', () => {
    const d = deck('2026-11-23T12:00:00.000Z');
    let log = reconcileDecks(emptySyncLog(), [d], [], 100);
    expect(log.deckCreated![d.id]).toBe(Date.parse(d.createdAt));
    log = reconcileDecks(log, [], [], 200);
    expect(log.deckTombstones[d.id].createdAt).toBe(Date.parse('2026-11-23T09:00:00.000Z'));
  });

  it('SYNC-032 value hash: FNV-1a of canonical JSON is key-order independent', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
    expect(fnv1a('')).toBe('811c9dc5');
    expect(fnv1a('a')).toBe('e40c292c');
  });
});
