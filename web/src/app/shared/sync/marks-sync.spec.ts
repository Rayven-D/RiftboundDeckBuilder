/**
 * SPEC-010 Accounts and Sync 0.31 AC 115 (SYNC-013, SYNC-014, SYNC-047, SYNC-060; H-1168): the foil and promo marks
 * (SPEC-003 IMP-083 `marks`) sync as `cards[k].m` and win with the rest of the card. RJ 2026-12-10: foil and promo
 * tracked, "Not display for it yet"; the shape and the checks *default, proposed*. Own example data on the live
 * printing `OGN-007a/298` (Fury Rune alt art). The emulator rules test is in `web/rules-tests/firestore.rules.test.ts`.
 */
import type { StoredCollection } from '../storage/records';
import { type LocalSnapshot, type MergeInput, mergePulled } from './merge';
import { planPush } from './push-plan';
import { stampCollection } from './stamp';
import { emptySyncLog, hashCard, isRelabel } from './sync-log';
import type { CollectionDoc } from './sync-types';
import { validCard } from './validate';

const P = 'OGN-007a/298';
const NOW = Date.UTC(2026, 11, 10);
const coll = (cards: StoredCollection['cards'], updatedAt = '2026-12-10T00:00:00.000Z'): StoredCollection => ({
  schemaVersion: 1,
  updatedAt,
  catalogVersion: 'cv',
  cards,
});
const snap = (over: Partial<LocalSnapshot> = {}): LocalSnapshot => ({ collection: null, tags: null, locks: null, decks: [], unreadableDecks: [], ...over });
const cdoc = (cards: CollectionDoc['cards']): CollectionDoc => ({ schemaVersion: 1, updatedAt: 1, syncedAt: 1, catalogVersion: 'cv', cards });
const merge = (over: Partial<MergeInput>) =>
  mergePulled({ local: snap(), log: emptySyncLog(), pulled: { decks: {}, fullRead: false }, absentMeansDeleted: true, now: NOW, ...over });

const A_CARDS = {
  'fury rune': { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } },
  gust: { quantity: 1, byPrinting: {}, marks: { u: { p: 1 } } },
};

describe('SPEC-010 AC 115: foil and promo marks sync with the card (SYNC-013, SYNC-014, SYNC-047, SYNC-060)', () => {
  it('AC 115: device A pushes fury rune { q 3, p, m: { OGN-007a/298: { f: 1 } } } and gust { q 1, p {}, m: { u: { p: 1 } } }, one card per FieldPath', () => {
    const c = coll(A_CARDS);
    const log = stampCollection(emptySyncLog(), c, NOW - 10);
    log.cloudDocs = ['collection'];
    const plan = planPush(snap({ collection: c }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.collection).toMatchObject({
      replace: false,
      cards: {
        'fury rune': { q: 3, t: NOW - 10, p: { [P]: 3 }, m: { [P]: { f: 1 } } },
        gust: { q: 1, t: NOW - 10, p: {}, m: { u: { p: 1 } } },
      },
    });
  });

  it('SYNC-013: a card with no marks is pushed with no m (never an empty m), as before v0.31', () => {
    const c = coll({ gust: { quantity: 2, byPrinting: {} } });
    const log = stampCollection(emptySyncLog(), c, NOW - 10);
    log.cloudDocs = ['collection'];
    const plan = planPush(snap({ collection: c }), log, { now: NOW, readOnly: [] });
    const cards = (plan.changes.collection as { cards: Record<string, object> }).cards;
    expect(cards['gust']).toStrictEqual({ q: 2, t: NOW - 10, p: {} });
  });

  it('AC 115: device B pulls the same marks into its cache', () => {
    const r = merge({
      pulled: {
        decks: {},
        fullRead: false,
        collection: cdoc({
          'fury rune': { q: 3, t: 5, p: { [P]: 3 }, m: { [P]: { f: 1 } } },
          gust: { q: 1, t: 5, p: {}, m: { u: { p: 1 } } },
        }),
      },
    });
    expect(r.collection!.cards).toStrictEqual(A_CARDS);
    expect(r.invalid).toBe(false);
  });

  it('AC 115 / SYNC-060: B deletes 2 Fury Rune and pushes; A pulls { q 1, p { OGN-007a/298: 1 }, m { f: 1 } }: B\'s card wins whole', () => {
    const a = coll(A_CARDS);
    const log = stampCollection(emptySyncLog(), a, 10);
    const r = merge({
      local: snap({ collection: a }),
      log,
      pulled: { decks: {}, fullRead: false, collection: cdoc({ 'fury rune': { q: 1, t: 20, p: { [P]: 1 }, m: { [P]: { f: 1 } } } }) },
      absentMeansDeleted: false,
    });
    expect(r.collection!.cards['fury rune']).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } });
    expect(r.collection!.cards['gust']).toStrictEqual(A_CARDS.gust);
  });

  it('AC 115 / SYNC-190: a pulled card whose m is above its count is merged with its copies and no marks, is not invalid, and waits as a relabel with the same t', () => {
    const a = coll({ 'fury rune': { quantity: 1, byPrinting: { [P]: 1 } } });
    const log = stampCollection(emptySyncLog(), a, 10);
    const r = merge({
      local: snap({ collection: a }),
      log,
      pulled: { decks: {}, fullRead: false, collection: cdoc({ 'fury rune': { q: 2, t: 20, p: { [P]: 2 }, m: { [P]: { f: 3 } } } }) },
      absentMeansDeleted: false,
    });
    expect(r.invalid).toBe(false);
    expect(r.collection!.cards['fury rune']).toStrictEqual({ quantity: 2, byPrinting: { [P]: 2 } });
    expect(r.log.cards['fury rune']).toEqual({ t: 20, deleted: false, h: hashCard({ quantity: 2, byPrinting: { [P]: 2 } }) });
    expect(r.log.pending.cards).toEqual(['fury rune']);
    expect(isRelabel(r.log, 'cards', 'fury rune')).toBe(true);
  });

  it('SYNC-047 / SYNC-190 (b): marks alone never make a card invalid; a bad count still does', () => {
    const card = (m: unknown, q = 3, p: Record<string, number> = { [P]: 3 }) => ({ q, t: 1, p, m });
    for (const m of [undefined, 'x', {}, { [P]: { f: 1 } }, { [P]: { g: 1 } }, { [P]: { f: 0 } }, { [P]: { f: 4 } }, { 'OGN-007/298': { f: 1 } }]) {
      expect(validCard(card(m))).toBe(true);
    }
    expect(validCard(card({ u: { p: 1 } }, 0, {}))).toBe(true); // a tombstone
    expect(validCard(card(undefined, 2))).toBe(false); // more in p than q
    expect(validCard(card(undefined, 3, { [P]: -1 }))).toBe(false);
  });

  it('AC 115: a cloud card written before v0.31 (no m) is read as all unmarked, and its hash is the pre-v0.31 hash, so nothing is rewritten', () => {
    const r = merge({ pulled: { decks: {}, fullRead: false, collection: cdoc({ gust: { q: 2, t: 5, p: {} } }) } });
    expect(r.collection!.cards['gust']).toStrictEqual({ quantity: 2, byPrinting: {} });
    expect(r.log.pending.cards).toEqual([]);
    // The hash of a card with no marks is the hash of { q, p } alone (unchanged since before v0.31).
    expect(hashCard({ quantity: 2, byPrinting: {} })).toBe(hashCard({ quantity: 2, byPrinting: {}, marks: undefined }));
    expect(hashCard({ quantity: 2, byPrinting: {}, marks: { u: { f: 1 } } })).not.toBe(hashCard({ quantity: 2, byPrinting: {} }));
  });

  it('SYNC-043: a change to marks only is a change to the card (its hash changes), so the card is pushed', () => {
    const before = coll({ gust: { quantity: 2, byPrinting: {} } }, '2026-12-10T00:00:00.000Z');
    const after = coll({ gust: { quantity: 2, byPrinting: {}, marks: { u: { p: 1 } } } }, '2026-12-10T00:00:01.000Z');
    const log1 = stampCollection(emptySyncLog(), before, 10);
    const log2 = stampCollection(log1, after, 20);
    expect(log2.cards['gust'].t).toBe(20);
    expect(log2.pending.cards).toContain('gust');
  });
});
