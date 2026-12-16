/**
 * SPEC-010 Accounts and Sync 0.40 (H-1521): marks per place sync. SYNC-020 a placement's `m`, SYNC-018 (h) a deck's
 * `copyMarks`, SYNC-047 their validation, AC 130; SPEC-019 0.1.22 TRADE-104 / TRADE-106 the place mark deltas and their
 * rebase. RJ 2026-12-14, chat: "B. Track where the foils are"; the shapes are *default, proposed* (Open question 38).
 */
import {
  applyDeckMarksDelta,
  applyPlacementMarksDelta,
  rebaseOnReceipt,
  type RebaseCloud,
  type RebaseLocal,
  type RebaseLog,
} from '@shared/trade-rebase';
import type { StoredFolders, UserDeck } from '../storage/records';
import { type LocalSnapshot, deckFromDoc, deckToDoc, mergePulled } from './merge';
import { planPush } from './push-plan';
import { isCopiesOnlyChange, stampFolders } from './stamp';
import { emptySyncLog, hashPlacement, isRelabel } from './sync-log';
import type { FoldersDoc } from './sync-types';
import { validDeck, validPlacement } from './validate';

const NOW = Date.UTC(2026, 11, 14);
const iso = new Date(NOW).toISOString();
const F = 'f_ab12cd';
const D1 = '0b7c0000-0000-4000-8000-0000000000d1';
const K = 'ion arc';
const C = 'OGN-012/298';

const snap = (over: Partial<LocalSnapshot> = {}): LocalSnapshot => ({ collection: null, tags: null, locks: null, decks: [], unreadableDecks: [], ...over });
const folders = (over: Partial<StoredFolders> = {}): StoredFolders => ({
  schemaVersion: 1,
  updatedAt: iso,
  folders: [{ id: F, name: 'Binder', icon: 'binder', useForDecks: true, createdAt: iso, updatedAt: iso }],
  placements: { [F]: { [K]: { [C]: 1 } } },
  copiesMigratedAt: iso,
  ...over,
});
const deck = (over: Partial<UserDeck> = {}): UserDeck => ({
  schemaVersion: 1,
  id: D1,
  name: 'd1',
  format: 'standard',
  source: { kind: 'user', text: null, url: null },
  sourceFormat: 'manual',
  notes: '',
  createdAt: new Date(1000).toISOString(),
  updatedAt: new Date(2000).toISOString(),
  catalogVersion: 'cv',
  legend: null,
  champion: null,
  main: [{ cardKey: K, name: 'Ion Arc', qty: 2 }],
  sideboard: [],
  runes: [],
  battlefields: [],
  ...over,
});

describe('SPEC-010 0.40 AC 130: place marks sync (SYNC-018 (h), SYNC-020, SYNC-047; H-1521)', () => {
  it('AC 130: the folders write carries placement f_ab12cd|ion arc = { c, t, m } and decks/d1 carries copyMarks beside copies', () => {
    const rec = folders({ placementMarks: { [F]: { [K]: { [C]: { f: 1 } } } } });
    const log = stampFolders(emptySyncLog(), rec, NOW);
    const plan = planPush(snap({ folders: rec }), log, { now: NOW, readOnly: [] });
    expect(plan.changes.folders!.placements).toEqual({ [`${F}|${K}`]: { c: { [C]: 1 }, t: NOW, m: { [C]: { f: 1 } } } });
    const d = deck({ copies: { [K]: { [C]: 2 } }, copyMarks: { [K]: { [C]: { f: 1 } } } });
    const doc = deckToDoc(d);
    expect(doc.copies).toEqual({ [K]: { [C]: 2 } });
    expect(doc.copyMarks).toEqual({ [K]: { [C]: { f: 1 } } });
    expect(validDeck(D1, { ...doc, syncedAt: 1 })).toBe(true);
  });

  it('AC 130: device B pulls: the placement marks and the deck copyMarks match', () => {
    const doc: FoldersDoc = {
      schemaVersion: 1,
      updatedAt: NOW,
      syncedAt: NOW,
      folders: { [F]: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: NOW, updatedAt: NOW } },
      placements: { [`${F}|${K}`]: { c: { [C]: 1 }, t: NOW, m: { [C]: { f: 1 } } } },
      copiesMigratedAt: NOW,
    };
    const deckDoc = deckToDoc(deck({ copies: { [K]: { [C]: 2 } }, copyMarks: { [K]: { [C]: { f: 1 } } } }));
    const r = mergePulled({ local: snap(), log: emptySyncLog(), pulled: { folders: doc, decks: { [D1]: deckDoc }, fullRead: true }, absentMeansDeleted: true, now: NOW });
    expect(r.folders!.placements).toEqual({ [F]: { [K]: { [C]: 1 } } });
    expect(r.folders!.placementMarks).toEqual({ [F]: { [K]: { [C]: { f: 1 } } } });
    expect(r.log.placements![`${F}|${K}`].h).toBe(hashPlacement({ [C]: 1 }, { [C]: { f: 1 } }));
    expect(r.decksPut[0].copyMarks).toEqual({ [K]: { [C]: { f: 1 } } });
    expect(deckFromDoc(D1, deckDoc).copyMarks).toEqual({ [K]: { [C]: { f: 1 } } });
  });

  const pull = (m: unknown, c: Record<string, number> = { [C]: 1 }) => {
    const doc = {
      schemaVersion: 1,
      updatedAt: NOW,
      syncedAt: NOW,
      folders: { [F]: { name: 'Binder', icon: 'binder', useForDecks: true, createdAt: NOW, updatedAt: NOW } },
      placements: { [`${F}|${K}`]: { c, t: 1000, m } },
      copiesMigratedAt: NOW,
    } as FoldersDoc;
    return mergePulled({ local: snap(), log: emptySyncLog(), pulled: { folders: doc, decks: {}, fullRead: true }, absentMeansDeleted: true, now: NOW });
  };

  it('AC 130 / SYNC-190: a pulled placement with m { f: 3 } over c 1 keeps its copy, its m is ignored and it waits as a relabel with the same t; the same for m keys outside c, an empty m and an unknown kind', () => {
    const key = `${F}|${K}`;
    for (const m of [{ [C]: { f: 3 } }, { u: { f: 1 } }, {}, { [C]: { x: 1 } }, 'x']) {
      const r = pull(m);
      expect(r.invalid).toBe(false);
      expect(r.folders!.placements).toEqual({ [F]: { [K]: { [C]: 1 } } });
      expect(r.folders!.placementMarks).toBeUndefined();
      expect(r.log.placements![key]).toEqual({ t: 1000, deleted: false, h: hashPlacement({ [C]: 1 }) });
      expect(isRelabel(r.log, 'placements', key)).toBe(true);
    }
    const ok = pull({ [C]: { f: 1, p: 1 } }, { [C]: 2 });
    expect(ok.folders!.placementMarks).toEqual({ [F]: { [K]: { [C]: { f: 1, p: 1 } } } });
    expect(ok.log.pending.placements).toEqual([]);
    expect(validPlacement(key, { c: { [C]: -1 }, t: 1 })).toBe(false); // the copies themselves are still checked
  });

  it('SYNC-018 (h) / SYNC-190: a pulled deck whose copyMarks are above its copies, for a card it does not hold, or empty stays, without those marks', () => {
    const base = { ...deckToDoc(deck({ copies: { [K]: { [C]: 1 } } })), syncedAt: 1 };
    const merged = (copyMarks: unknown) =>
      mergePulled({ local: snap(), log: emptySyncLog(), pulled: { decks: { [D1]: { ...base, copyMarks } as typeof base }, fullRead: true }, absentMeansDeleted: true, now: NOW });
    for (const bad of [{ [K]: { [C]: { f: 2 } } }, { gust: { u: { f: 1 } } }, {}, 'x']) {
      const r = merged(bad);
      expect(r.invalid).toBe(false);
      expect(r.decksPut[0].copies).toEqual({ [K]: { [C]: 1 } });
      expect('copyMarks' in r.decksPut[0]).toBe(false);
      expect([r.decksPut[0].updatedAt, r.decksPut[0].copiesUpdatedAt]).toEqual([new Date(2000).toISOString(), undefined]);
      expect(isRelabel(r.log, 'decks', D1)).toBe(true);
    }
    expect(merged({ [K]: { [C]: { fp: 1 } } }).log.pending.decks).toEqual([]);
    expect(validDeck(D1, { ...base, copies: { [K]: { [C]: -1 } } })).toBe(false);
  });

  it('SYNC-020 v0.40: a change to m alone is a placement change (pending); a placement with no marks hashes as before', () => {
    const plain = folders();
    const log = stampFolders(emptySyncLog(), plain, NOW - 10);
    const synced = { ...log, pending: { ...log.pending, folders: [], placements: [] } };
    expect(log.placements![`${F}|${K}`].h).toBe(hashPlacement({ [C]: 1 }));
    const marked = stampFolders(synced, folders({ placementMarks: { [F]: { [K]: { [C]: { f: 1 } } } } }), NOW);
    expect(marked.pending.placements).toEqual([`${F}|${K}`]);
    expect(marked.placements![`${F}|${K}`].t).toBe(NOW);
  });

  it('SYNC-018 (d), (h): a change to copyMarks alone is a copies-only change; deckToDoc leaves out an empty copyMarks', () => {
    const d = deck({ copies: { [K]: { [C]: 2 } } });
    expect(isCopiesOnlyChange({ ...d, copyMarks: { [K]: { [C]: { f: 1 } } } }, d)).toBe(true);
    expect(deckToDoc({ ...d, copyMarks: {} }).copyMarks).toBeUndefined();
    expect('copyMarks' in deckToDoc(deck({ copyMarks: { [K]: { [C]: { f: 1 } } } }))).toBe(false); // no copies, no marks
  });
});

describe('SPEC-019 0.1.22 TRADE-106: place mark deltas rebase (H-1521)', () => {
  it('TRADE-106: placement and deck mark counts add and are clamped to the rebased counts', () => {
    expect(applyPlacementMarksDelta({ [C]: { f: 2 } }, { [C]: { f: -1 } }, { [C]: 2 })).toEqual({ [C]: { f: 1 } });
    expect(applyPlacementMarksDelta({ [C]: { f: 2, p: 1 } }, undefined, { [C]: 1 })).toEqual({ [C]: { p: 1 } }); // f is lowered first
    expect(applyPlacementMarksDelta({ [C]: { f: 1 } }, { [C]: { f: -1 } }, { [C]: 1 })).toBeUndefined();
    expect(applyPlacementMarksDelta({ [C]: { f: 1 } }, undefined, null)).toBeUndefined();
    expect(applyDeckMarksDelta({ [K]: { [C]: { f: 1 } } }, { [K]: { [C]: { f: -1 } } }, { [K]: { [C]: 1 } })).toBeUndefined();
    expect(applyDeckMarksDelta({ [K]: { [C]: { p: 2 } } }, undefined, { [K]: { [C]: 1 } })).toEqual({ [K]: { [C]: { p: 1 } } });
  });

  it('TRADE-104 / TRADE-106 (a): a pending placement and deck rebase with the receipt\'s mark deltas', () => {
    const key = `${F}|${K}`;
    const local: RebaseLocal = {
      cards: {},
      placements: { [key]: { [C]: 3 } },
      decks: { [D1]: { [K]: { [C]: 2 } } },
      wishlist: {},
      deckOrder: [D1],
      placementMarks: { [key]: { [C]: { f: 2 } } },
      deckMarks: { [D1]: { [K]: { [C]: { f: 1 } } } },
    };
    const log: RebaseLog = {
      pending: { cards: [], placements: [key], decks: [D1], wishlist: [] },
      stamps: { cards: {}, placements: {}, decks: {}, wishlist: {} },
    };
    const cloud: RebaseCloud = { docs: ['folders', `deck:${D1}`], stamps: { cards: {}, placements: {}, decks: {}, wishlist: {} } };
    const out = rebaseOnReceipt(
      local,
      cloud,
      log,
      {
        tradeId: 't',
        stamp: NOW - 5,
        docs: ['folders', `deck:${D1}`],
        deltas: {
          cards: {},
          placements: { [key]: { [C]: -1 } },
          decks: { [D1]: { [K]: { [C]: -1 } } },
          wishlist: {},
          placementMarks: { [key]: { [C]: { f: -1 } } },
          deckMarks: { [D1]: { [K]: { [C]: { f: -1 } } } },
        },
      },
      NOW,
    );
    expect(out.rebased.placements[key]).toEqual({ value: { [C]: 2 }, t: NOW, marks: { [C]: { f: 1 } } });
    expect(out.rebased.decks[D1]).toEqual({ value: { [K]: { [C]: 1 } }, t: NOW });
  });
});
