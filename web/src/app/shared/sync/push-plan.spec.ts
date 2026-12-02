import type { StoredCollection, StoredFolders, StoredTags, UserDeck } from '../storage/records';
import type { LocalSnapshot } from './merge';
import { LIVE_FOLDER_CAP, MAP_CAPS, applyPushSuccess, planAccountPush, planPush } from './push-plan';
import { stampFolders } from './stamp';
import { DAY_MS, emptySyncLog, hashCard } from './sync-log';

const NOW = Date.UTC(2026, 11, 2);
const D1 = '0b7c0000-0000-4000-8000-000000000001';
const snap = (over: Partial<LocalSnapshot> = {}): LocalSnapshot => ({
  collection: null,
  tags: null,
  locks: null,
  decks: [],
  unreadableDecks: [],
  ...over,
});
const coll = (cards: StoredCollection['cards']): StoredCollection => ({
  schemaVersion: 1,
  updatedAt: 'x',
  catalogVersion: 'cv',
  cards,
});
const deck = (id: string): UserDeck => ({
  schemaVersion: 1,
  id,
  name: 'Kennen Tempo',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  createdAt: new Date(1000).toISOString(),
  updatedAt: new Date(2000).toISOString(),
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [],
  sideboard: [],
  runes: [],
  battlefields: [],
});

describe('planPush (SPEC-010 SYNC-043)', () => {
  it('SYNC-014 a change to some cards is an update carrying only those cards, replaced whole', () => {
    const hr = { quantity: 3, byPrinting: { 'OGN-001a': 1 } };
    const log = emptySyncLog();
    log.cloudDocs = ['collection'];
    log.cards['hextech ray'] = { t: NOW - 5, deleted: false, h: hashCard(hr) };
    log.cards['other'] = { t: 10, deleted: false, h: 'x' };
    log.pending.cards = ['hextech ray'];
    const plan = planPush(snap({ collection: coll({ 'hextech ray': hr, other: hr }) }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.collection).toMatchObject({
      replace: false,
      cards: { 'hextech ray': { q: 3, t: NOW - 5, p: { 'OGN-001a': 1 } } },
      updatedAt: NOW - 5,
    });
  });

  it('SYNC-014 a Replace import is a set() of every card plus tombstones (AC 9)', () => {
    const log = emptySyncLog();
    log.cloudDocs = ['collection'];
    log.cards['hextech ray'] = { t: NOW, deleted: false, h: 'x' };
    log.cards['lightning rush'] = { t: NOW, deleted: true, h: '' };
    log.pending.cards = ['hextech ray', 'lightning rush'];
    log.pending.collectionReplace = true;
    const plan = planPush(snap({ collection: coll({ 'hextech ray': { quantity: 3, byPrinting: {} } }) }), log, {
      now: NOW,
      readOnly: [],
    });
    expect(plan.changes.collection!.replace).toBe(true);
    expect(plan.changes.collection!.cards['lightning rush']).toEqual({ q: 0, t: NOW, p: {} });
  });

  it('SYNC-034 a tombstone older than 30 days is purged in the next write of its document (AC 8)', () => {
    const log = emptySyncLog();
    log.cloudDocs = ['collection'];
    log.cards['lightning rush'] = { t: NOW - 31 * DAY_MS, deleted: true, h: '' };
    log.cards['hextech ray'] = { t: NOW, deleted: false, h: 'x' };
    log.pending.cards = ['hextech ray'];
    const plan = planPush(snap({ collection: coll({ 'hextech ray': { quantity: 5, byPrinting: {} } }) }), log, {
      now: NOW,
      readOnly: [],
    });
    expect(plan.changes.collection!.purge).toEqual(['lightning rush']);
    const after = applyPushSuccess(log, plan, { collection: 'ok' });
    expect(after.cards['lightning rush']).toBeUndefined();
    expect(after.pending.cards).toEqual([]);
  });

  it('SYNC-119 at the cap, the oldest tombstone is dropped in the same update (AC 33)', () => {
    const log = emptySyncLog();
    log.cloudDocs = ['tags'];
    const tags: StoredTags = { schemaVersion: 3, updatedAt: 'x', tags: [], assignments: {} };
    for (let i = 0; i < 199; i++) {
      const id = `t_L${String(i).padStart(5, '0')}`;
      log.tags[id] = { t: NOW - DAY_MS, deleted: false, h: 'h' };
      tags.tags.push({ id, label: id, key: id, colour: null, excludeFromDecks: false, createdAt: new Date(1).toISOString() });
    }
    for (let i = 0; i < 201; i++) log.tags[`t_D${String(i).padStart(5, '0')}`] = { t: NOW - DAY_MS - (201 - i), deleted: true, h: '' };
    log.tags['t_New001'] = { t: NOW, deleted: false, h: 'n' };
    tags.tags.push({ id: 't_New001', label: 'Trade Binder', key: 'trade binder', colour: null, excludeFromDecks: false, createdAt: new Date(NOW).toISOString() });
    log.pending.tags = ['t_New001'];
    const plan = planPush(snap({ tags }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.tags!.purgeTags).toEqual(['t_D00000']);
    expect(Object.keys(plan.changes.tags!.tags)).toEqual(['t_New001']);
    expect(Object.keys(log.tags).length - plan.changes.tags!.purgeTags.length).toBe(MAP_CAPS.tags);
  });

  it('SYNC-119 / SYNC-124 live items above the cap are not sent', () => {
    const log = emptySyncLog();
    expect(MAP_CAPS.locks).toBe(6000); // SYNC-112, kept in v0.22 (SYNC-017)
    for (let i = 0; i <= MAP_CAPS.locks; i++) log.locks[`d|d${i}`] = { t: 1, unlocked: false, h: 'x' };
    log.pending.locks = ['d|d0'];
    log.cloudDocs = ['locks', 'deck:d0'];
    const plan = planPush(snap({ locks: { schemaVersion: 3, updatedAt: 'x', locks: [{ deckId: 'd0', lockedAt: 'x' }] } }), log, {
      now: NOW,
      readOnly: [],
    });
    expect(plan.tooLarge).toEqual(['locks']);
    expect(plan.changes.locks).toBeUndefined();
  });

  it('SYNC-035 a deck deletion inside the Undo window is held back, then sent as the tombstone only', () => {
    const log = emptySyncLog();
    log.deckTombstones[D1] = { deletedAt: NOW, pushAfter: NOW + 10_000, createdAt: 1000, wasPending: false };
    log.pending.decks = [D1];
    expect(planPush(snap(), log, { now: NOW + 4000, readOnly: [] }).changes.decks).toBeUndefined();
    const plan = planPush(snap(), log, { now: NOW + 10_000, readOnly: [] });
    expect(plan.changes.decks![D1]).toEqual({ schemaVersion: 1, createdAt: 1000, updatedAt: NOW, deletedAt: NOW, syncedAt: 0 });
  });

  it('SYNC-076 a lock is pushed only with or after its deck', () => {
    const log = emptySyncLog();
    const K1 = `d|${D1}`;
    log.cloudDocs = ['locks'];
    log.locks[K1] = { t: 5, unlocked: false, h: new Date(5).toISOString() };
    log.pending.locks = [K1];
    const locks = { schemaVersion: 3 as const, updatedAt: 'x', locks: [{ deckId: D1, lockedAt: new Date(5).toISOString() }] };
    expect(planPush(snap({ locks, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] }).changes.locks).toBeUndefined();
    log.pending.decks = [D1];
    log.knownDecks[D1] = 2000;
    const plan = planPush(snap({ locks, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.decks![D1]).toBeDefined();
    expect(plan.changes.locks!.locks[K1]).toEqual({ lockedAt: 5, updatedAt: 5 });
  });

  it('SPEC-010 AC 96 / SYNC-017 v0.22 / COPY-093 the migration write: one update() with `d|<deckId>` and deleteField() for both old keys', () => {
    const log = emptySyncLog();
    const K1 = `d|${D1}`;
    log.cloudDocs = ['locks', `deck:${D1}`];
    log.locks[`${D1}|hextech ray`] = { t: 6, unlocked: true, h: '' };
    log.locks[`${D1}|gust`] = { t: 6, unlocked: true, h: '' };
    log.locks[K1] = { t: 6, unlocked: false, h: new Date(5).toISOString() };
    log.pending.locks = [`${D1}|hextech ray`, `${D1}|gust`, K1];
    const locks = { schemaVersion: 3 as const, updatedAt: 'x', locks: [{ deckId: D1, lockedAt: new Date(5).toISOString() }] };
    const plan = planPush(snap({ locks, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.locks).toMatchObject({ replace: false, locks: { [K1]: { lockedAt: 5, updatedAt: 6 } } });
    expect(plan.changes.locks!.purge.sort()).toEqual([`${D1}|gust`, `${D1}|hextech ray`]);
    expect(Object.keys(plan.changes.locks!.locks)).toEqual([K1]);
    const after = applyPushSuccess(log, plan, { locks: 'ok' });
    expect(Object.keys(after.locks)).toEqual([K1]);
    expect(after.pending.locks).toEqual([]);
  });

  it('SYNC-017 v0.22 a stale old-shape tombstone (not pending) is removed at the next lock write only', () => {
    const log = emptySyncLog();
    const K1 = `d|${D1}`;
    log.cloudDocs = ['locks', `deck:${D1}`];
    log.locks[D1] = { t: 3, unlocked: true, h: '' };
    const locks = { schemaVersion: 3 as const, updatedAt: 'x', locks: [{ deckId: D1, lockedAt: new Date(5).toISOString() }] };
    expect(planPush(snap({ locks, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] }).changes.locks).toBeUndefined();
    log.locks[K1] = { t: 6, unlocked: false, h: new Date(5).toISOString() };
    log.pending.locks = [K1];
    expect(planPush(snap({ locks, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] }).changes.locks!.purge).toEqual([D1]);
  });

  it('COPY-093 a v1 / v2 lock record (migration input) is never pushed', () => {
    const log = emptySyncLog();
    log.cloudDocs = ['locks', `deck:${D1}`];
    log.locks[`${D1}|gust`] = { t: 6, unlocked: false, h: 'x' };
    log.pending.locks = [`${D1}|gust`];
    const v2 = { schemaVersion: 2 as const, updatedAt: 'x', locks: [{ deckId: D1, cardKey: 'gust', lockedAt: 'x' }] };
    expect(planPush(snap({ locks: v2, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] }).changes.locks).toBeUndefined();
  });

  describe('state/folders (SYNC-020 v0.22)', () => {
    const iso = new Date(NOW).toISOString();
    const F1 = 'f_AAAAAA';
    const F2 = 'f_BBBBBB';
    const rec = (over: Partial<StoredFolders> = {}): StoredFolders => ({
      schemaVersion: 1,
      updatedAt: iso,
      folders: [
        { id: F1, name: 'Binder', icon: 'binder', useForDecks: true, createdAt: iso, updatedAt: iso },
        { id: F2, name: 'Box', icon: 'box', useForDecks: false, createdAt: iso, updatedAt: iso },
      ],
      placements: { [F1]: { 'ion arc': { 'OGN-012': 1 } }, [F2]: { 'ion arc': { 'OGN-012': 1 } } },
      copiesMigratedAt: null,
      ...over,
    });
    const synced = (r: StoredFolders) => {
      const log = stampFolders(emptySyncLog(), r, NOW - 1000);
      log.cloudDocs = ['folders'];
      log.pending.folders = [];
      log.pending.placements = [];
      return log;
    };

    it('SPEC-010 AC 97 folder -> folder: one update() with the two placement FieldPaths (and updatedAt)', () => {
      const before = rec();
      const after = rec({ placements: { [F2]: { 'ion arc': { 'OGN-012': 2 } } } });
      const log = stampFolders(synced(before), after, NOW);
      const plan = planPush(snap({ folders: after }), log, { now: NOW, readOnly: [] });
      expect(Object.keys(plan.changes)).toEqual(['folders']);
      expect(plan.changes.folders).toMatchObject({
        replace: false,
        folders: {},
        placements: { [`${F1}|ion arc`]: { c: {}, t: NOW }, [`${F2}|ion arc`]: { c: { 'OGN-012': 2 }, t: NOW } },
        purgeFolders: [],
        purgePlacements: [],
        updatedAt: NOW,
      });
      expect(plan.changes.folders!.copiesMigratedAt).toBeUndefined();
    });

    it('SPEC-010 AC 97 / COPY-017 a folder delete: one update() tombstoning the folder and its placements', () => {
      const before = rec();
      const after = rec({ folders: rec().folders.slice(1), placements: { [F2]: { 'ion arc': { 'OGN-012': 1 } } } });
      const plan = planPush(snap({ folders: after }), stampFolders(synced(before), after, NOW), { now: NOW, readOnly: [] });
      expect(plan.changes.folders!.folders).toEqual({ [F1]: { deleted: true, updatedAt: NOW } });
      expect(plan.changes.folders!.placements).toEqual({ [`${F1}|ion arc`]: { c: {}, t: NOW } });
    });

    it('SYNC-020 / COPY-090 a pending copiesMigratedAt is sent even with no folder change; never unset', () => {
      const r = rec({ folders: [], placements: {}, copiesMigratedAt: iso });
      const log = stampFolders(emptySyncLog(), r, NOW);
      const plan = planPush(snap({ folders: r }), log, { now: NOW, readOnly: [] });
      expect(plan.changes.folders).toMatchObject({ replace: true, copiesMigratedAt: NOW });
      const after = applyPushSuccess(log, plan, { folders: 'ok' });
      expect(after.copiesMigratedSynced).toBe(true);
      expect(after.pending.copiesMigrated).toBeUndefined();
      expect(after.cloudDocs).toContain('folders');
    });

    it('SPEC-010 AC 97 / SYNC-119 6,001 live placements, or 101 live folders: the write is not sent (too large)', () => {
      const placements: StoredFolders['placements'] = { [F1]: {} };
      for (let i = 0; i <= MAP_CAPS.placements; i++) placements[F1][`card ${i}`] = { u: 1 };
      const big = rec({ folders: rec().folders.slice(0, 1), placements });
      const plan = planPush(snap({ folders: big }), stampFolders(emptySyncLog(), big, NOW), { now: NOW, readOnly: [] });
      expect(plan.tooLarge).toEqual(['folders']);
      expect(plan.changes.folders).toBeUndefined();
      expect(plan.items['folders']).toBeUndefined();

      const many = rec({
        folders: Array.from({ length: LIVE_FOLDER_CAP + 1 }, (_, i) => ({
          id: `f_${String(i).padStart(6, '0')}`,
          name: `F${i}`,
          icon: 'binder' as const,
          useForDecks: true,
          createdAt: iso,
          updatedAt: iso,
        })),
        placements: {},
      });
      const plan2 = planPush(snap({ folders: many }), stampFolders(emptySyncLog(), many, NOW), { now: NOW, readOnly: [] });
      expect(plan2.tooLarge).toEqual(['folders']);
      expect(MAP_CAPS.folders).toBe(200);
    });

    it('SYNC-119 the folders map drops the oldest tombstones early to stay within 200 entries', () => {
      const log = synced(rec());
      for (let i = 0; i < MAP_CAPS.folders; i++) log.folders![`f_T${String(i).padStart(5, '0')}`] = { t: NOW - 100_000 + i, deleted: true, h: '' };
      const after = rec({ folders: [...rec().folders, { id: 'f_NEW001', name: 'New', icon: 'box', useForDecks: true, createdAt: iso, updatedAt: iso }] });
      const plan = planPush(snap({ folders: after }), stampFolders(log, after, NOW), { now: NOW, readOnly: [] });
      expect(plan.changes.folders!.purgeFolders).toEqual(['f_T00000', 'f_T00001', 'f_T00002']);
    });

    it('SYNC-033 / SYNC-046 an unreadable or read-only folders record is not pushed', () => {
      const r = rec();
      const log = stampFolders(emptySyncLog(), r, NOW);
      expect(planPush(snap({ folders: 'unreadable' }), log, { now: NOW, readOnly: [] }).changes.folders).toBeUndefined();
      expect(planPush(snap({ folders: r }), log, { now: NOW, readOnly: ['folders'] }).changes.folders).toBeUndefined();
    });
  });

  it('SYNC-018 (a) / (d) v0.22 a deck carries copies and copiesUpdatedAt; the planned stamp is the change time', () => {
    const log = emptySyncLog();
    const d = { ...deck(D1), copies: { gust: { u: 2 } }, copiesUpdatedAt: new Date(3000).toISOString() };
    log.pending.decks = [D1];
    log.knownDecks[D1] = 3000;
    const plan = planPush(snap({ decks: [d] }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.decks![D1]).toMatchObject({ updatedAt: 2000, copies: { gust: { u: 2 } }, copiesUpdatedAt: 3000 });
    expect(plan.items[`deck:${D1}`]).toEqual([{ list: 'decks', key: D1, t: 3000 }]);
    expect(applyPushSuccess(log, plan, { [`deck:${D1}`]: 'ok' }).pending.decks).toEqual([]);
  });

  it('SYNC-118 / SYNC-033 / SYNC-046 rejected items, unreadable and read-only areas are not pushed', () => {
    const log = emptySyncLog();
    log.cards['a'] = { t: 1, deleted: false, h: 'x' };
    log.pending.cards = ['a'];
    log.pending.decks = [D1];
    log.knownDecks[D1] = 2000;
    log.rejected = [`decks:${D1}`];
    const c = coll({ a: { quantity: 1, byPrinting: {} } });
    expect(planPush(snap({ collection: c, decks: [deck(D1)] }), log, { now: NOW, readOnly: [] }).changes.decks).toBeUndefined();
    expect(planPush(snap({ collection: 'unreadable' }), log, { now: NOW, readOnly: [] }).changes.collection).toBeUndefined();
    expect(planPush(snap({ collection: c }), log, { now: NOW, readOnly: ['collection'] }).changes.collection).toBeUndefined();
  });

  it('SYNC-043 an item changed during the push stays pending after success', () => {
    const log = emptySyncLog();
    log.cards['a'] = { t: 1, deleted: false, h: 'x' };
    log.pending.cards = ['a'];
    const plan = planPush(snap({ collection: coll({ a: { quantity: 1, byPrinting: {} } }) }), log, { now: NOW, readOnly: [] });
    const changed = structuredClone(log);
    changed.cards['a'].t = 2;
    expect(applyPushSuccess(changed, plan, { collection: 'ok' }).pending.cards).toEqual(['a']);
    expect(applyPushSuccess(log, plan, { collection: 'ok' }).pending.cards).toEqual([]);
    expect(applyPushSuccess(log, plan, { collection: 'permission-denied' }).pending.cards).toEqual(['a']);
  });
  it('SYNC-050 planAccountPush sends the account only; on success the account is no longer pending and nothing else changes', () => {
    const account = { create: false, createdAt: 1, updatedAt: NOW, lastClientVersion: 'web-0.2.0' };
    const plan = planAccountPush(account);
    expect(plan.changes).toEqual({ account });
    expect(plan.empty).toBe(false);
    const log = emptySyncLog();
    log.pending.account = true;
    log.cards['a'] = { t: 1, deleted: false, h: 'x' };
    log.pending.cards = ['a'];
    const after = applyPushSuccess(log, plan, { account: 'ok' });
    expect(after.pending.account).toBe(false);
    expect(after.pending.cards).toEqual(['a']);
    expect(after.cloudDocs).toEqual([]);
  });

  it('SYNC-050 / SYNC-013 planPush sends pending items only: known but settled cards are not re-sent', () => {
    const log = emptySyncLog();
    log.cloudDocs = ['collection'];
    log.cards['a'] = { t: 1, deleted: false, h: 'x' };
    log.cards['b'] = { t: 2, deleted: false, h: 'y' };
    log.pending.cards = ['b'];
    const c = coll({ a: { quantity: 1, byPrinting: {} }, b: { quantity: 2, byPrinting: {} } });
    const plan = planPush(snap({ collection: c }), log, { now: NOW, readOnly: [] });
    expect(Object.keys(plan.changes)).toEqual(['collection']);
    expect(Object.keys(plan.changes.collection?.cards ?? {})).toEqual(['b']);
    expect(planPush(snap({ collection: c }), { ...log, pending: { ...log.pending, cards: [] } }, { now: NOW, readOnly: [] }).empty).toBe(true);
  });
});
