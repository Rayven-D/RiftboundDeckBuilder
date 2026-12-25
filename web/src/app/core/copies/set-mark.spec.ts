/**
 * SPEC-003 0.39 IMP-083 (m), (m1) to (m8), AC 80 (H-1641; RJ 2026-12-23: "A user can mark any number of their copies of a
 * card as foiled."; the operation, the orders, the scope and the change times are *default, proposed*, Open question
 * H-1640), SPEC-007 0.47 COLL-139 (c), (e), AC 97 (marking keeps everything else). Ion Arc is the SPEC-015 example data.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { CollectionCard, CopyCounts, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, NO_LOCKS, NO_TAGS, SHOWCASE, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { isRelabel } from '../../shared/sync/sync-log';
import { placeMarksStored } from './place-marks';
import { Copies } from './copies.service';
import { computePlaces, deckPlace, folderPlace } from './copies';
import { markCount, planSetMark, type MarkName, type MarkPlan } from './set-mark';
import type { PlacesInput } from './types';
import { formatUsd, placeTotal } from '../../shared/prices/prices';
import type { TcgPriceDoc } from '@shared/tcg-prices';

const P = 'OGN-012';
const NOW = '2026-12-23T12:00:00.000Z';
const AT = '2026-12-14T12:00:00.000Z';
const MASTER = { kind: 'master' } as const;
const DECKS = { kind: 'decks' } as const;
const INBOX = { kind: 'none' } as const;

const coll = (card: CollectionCard): StoredCollection => ({ schemaVersion: 1, updatedAt: AT, catalogVersion: 'test', cards: { [ION]: card } });
const input = (card: CollectionCard, folders: StoredFolders = ionFolders({}), decks: UserDeck[] = [], readOnly?: string[]): PlacesInput => ({
  collection: coll(card),
  tags: NO_TAGS,
  folders,
  decks,
  locks: NO_LOCKS,
  catalog: ION_CATALOG,
  ...(readOnly ? { readOnlyDeckIds: new Set(readOnly) } : {}),
});
const plan = (i: PlacesInput, scope: Parameters<typeof planSetMark>[3], n: number) => planSetMark(i, ION, P, scope, 'foil', n, false, NOW) as MarkPlan;
/** The input after a plan's records are written. */
const after = (i: PlacesInput, p: MarkPlan): PlacesInput => ({
  ...i,
  collection: p.collection,
  folders: p.folders ?? i.folders,
  decks: i.decks.map((d) => p.decks.find((x) => x.id === d.id) ?? d),
});
/** Each place's (unmarked, foil) copies of OGN-012, from the places view (Card Inbox's marks are the remainder). */
function kinds(i: PlacesInput): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const r of computePlaces(i).byCard[ION]?.rows ?? []) {
    if (r.copyKey !== P) continue;
    const name = r.place.kind === 'none' ? 'inbox' : r.place.kind === 'folder' ? r.place.folderId : r.place.deckId;
    const f = r.marks?.f ?? 0;
    out[name] = [r.count - f - (r.marks?.p ?? 0) - (r.marks?.fp ?? 0), f];
  }
  return out;
}

// AC 80's data: OGN-012 x4, all unmarked: 2 in folder "Main binder", 2 in Card Inbox.
const AC80 = (): PlacesInput => input({ quantity: 4, byPrinting: { [P]: 4 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }));

describe('SPEC-003 0.39 IMP-083 (m) / AC 80: setMark relabels copies between unmarked and foil (H-1641)', () => {
  it('AC 80, IMP-083 (m1), (m2): Master to 3 marks Card Inbox first, then Main binder; no copy moves; still 4 owned', () => {
    const i = AC80();
    const p = plan(i, MASTER, 3);
    expect(p.collection.cards[ION]).toEqual({ quantity: 4, byPrinting: { [P]: 4 }, marks: { [P]: { f: 3 } } });
    expect(p.folders!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { [P]: { f: 1 } } } });
    expect(p.folders!.placements).toEqual(i.folders.placements); // no copy moved
    expect(kinds(after(i, p))).toEqual({ inbox: [0, 2], [MAIN_BINDER]: [1, 1] });
    expect([p.before, p.after, p.max]).toEqual([0, 3, 4]);
  });

  it('AC 80, IMP-083 (m2): Master back to 1 lowers in reverse order: Main binder\'s foil copy first, then Card Inbox', () => {
    const i = AC80();
    const three = after(i, plan(i, MASTER, 3));
    const p = plan(three, MASTER, 1);
    expect(p.collection.cards[ION].marks).toEqual({ [P]: { f: 1 } });
    expect(p.folders!.placementMarks).toBeUndefined();
    expect(kinds(after(three, p))).toEqual({ inbox: [1, 1], [MAIN_BINDER]: [2, 0] }); // the foil copy left is in Card Inbox
  });

  it('AC 80, IMP-083 (m1): asking for more than unmarked + foil (5 of 4), below 0 or a fraction is refused; the same number changes nothing', () => {
    const i = AC80();
    expect(planSetMark(i, ION, P, MASTER, 'foil', 5, false, NOW)).toBe('refused');
    expect(planSetMark(i, ION, P, MASTER, 'foil', -1, false, NOW)).toBe('refused');
    expect(planSetMark(i, ION, P, MASTER, 'foil', 1.5, false, NOW)).toBe('refused');
    expect(planSetMark(i, ION, P, MASTER, 'foil', 0, false, NOW)).toBeNull();
  });

  it('AC 80, IMP-083 (m1) (0.40): x3 with p 1: the maximum for foil is 3; foil 3 (copies without promo first) gives f 2, fp 1; the promo number stays 1', () => {
    const i = input({ quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { p: 1 } } });
    expect(markCount(i, ION, P, MASTER, 'foil')).toEqual({ count: 0, max: 3 });
    expect(planSetMark(i, ION, P, MASTER, 'foil', 4, false, NOW)).toBe('refused');
    const two = plan(i, MASTER, 2);
    expect(two.collection.cards[ION].marks).toEqual({ [P]: { p: 1, f: 2 } });
    const three = plan(i, MASTER, 3);
    expect(three.collection.cards[ION].marks).toEqual({ [P]: { f: 2, fp: 1 } });
    for (const p of [two, three]) expect(markCount(after(i, p), ION, P, MASTER, 'promo')).toEqual({ count: 1, max: 3 });
    const zero = plan(after(i, three), MASTER, 0);
    expect(zero.collection.cards[ION].marks).toEqual({ [P]: { p: 1 } });
  });

  it('AC 80, IMP-083 (m3): the changed placements and the collection carry new change times (a user change, not COPY-109\'s unchanged times)', () => {
    const i = AC80();
    const p = plan(i, MASTER, 3);
    expect(p.collection.updatedAt).toBe(NOW);
    expect(p.folders!.updatedAt).toBe(NOW);
    // COPY-109's repair of the same marks keeps every time as it was.
    const repaired = placeMarksStored({ collection: { ...p.collection, updatedAt: AT }, folders: i.folders, decks: [] });
    expect(repaired?.folders?.updatedAt).toBe(i.folders.updatedAt);
  });

  it('IMP-083 (m2), (m3): in Master a raise reaches decks last (Decks list order), a locked deck may be relabelled; its copiesUpdatedAt is new, updatedAt kept', () => {
    // Kennen Tempo is first in Decks list order (updated later). Card Inbox 0, Main binder 1, Kennen 1, Jinx 1.
    const decks = [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { [P]: 1 } }), ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { [P]: 1 } })];
    const i = { ...input({ quantity: 3, byPrinting: { [P]: 3 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 1 } } }), decks), locks: { schemaVersion: 3 as const, updatedAt: AT, locks: [{ deckId: KENNEN, lockedAt: AT }] } };
    const p = plan(i, MASTER, 2);
    expect(kinds(after(i, p))).toEqual({ [MAIN_BINDER]: [0, 1], [KENNEN]: [0, 1], [JINX]: [1, 0] });
    expect(p.decks.map((d) => d.id)).toEqual([KENNEN]);
    expect(p.decks[0].copyMarks).toEqual({ [ION]: { [P]: { f: 1 } } });
    expect(p.decks[0].copiesUpdatedAt).toBe(NOW);
    expect(p.decks[0].updatedAt).toBe(decks[1].updatedAt);
    expect(p.decks[0].copies).toEqual(decks[1].copies); // no copy moved
  });

  it('IMP-083 (m2): In decks takes the decks in Decks list order and lowers in reverse; a single place acts on that place only', () => {
    const decks = [ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { [P]: 1 } }), ionDeck(KENNEN, 'Kennen Tempo', 2, { [ION]: { [P]: 1 } })];
    const i = input({ quantity: 4, byPrinting: { [P]: 4 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 1 } } }), decks);
    expect(markCount(i, ION, P, DECKS, 'foil')).toEqual({ count: 0, max: 2 });
    const one = plan(i, DECKS, 1);
    expect(kinds(after(i, one))).toEqual({ inbox: [1, 0], [MAIN_BINDER]: [1, 0], [KENNEN]: [0, 1], [JINX]: [1, 0] });
    const two = after(i, plan(i, DECKS, 2));
    expect(kinds(after(two, plan(two, DECKS, 1)))).toEqual({ inbox: [1, 0], [MAIN_BINDER]: [1, 0], [KENNEN]: [0, 1], [JINX]: [1, 0] });
    // A single place (COLL-139 (c)): Main binder's one copy only; Card Inbox untouched.
    const binder = plan(i, folderPlace(MAIN_BINDER), 1);
    expect(kinds(after(i, binder))).toEqual({ inbox: [1, 0], [MAIN_BINDER]: [0, 1], [KENNEN]: [1, 0], [JINX]: [1, 0] });
    expect(planSetMark(i, ION, P, folderPlace(MAIN_BINDER), 'foil', 2, false, NOW)).toBe('refused');
    const deck = plan(i, deckPlace(JINX), 1);
    expect(deck.decks.map((d) => d.id)).toEqual([JINX]);
    // Card Inbox alone: only the collection's marks change (it is the remainder).
    const inbox = plan(i, INBOX, 1);
    expect(inbox.folders).toBeNull();
    expect(inbox.decks).toEqual([]);
    expect(kinds(after(i, inbox))).toEqual({ inbox: [0, 1], [MAIN_BINDER]: [1, 0], [KENNEN]: [1, 0], [JINX]: [1, 0] });
  });

  it('IMP-083 (m2): a deck the app can only read (a newer version, or held for an Undo) is skipped and its copies do not count towards the maximum', () => {
    const newer = { ...ionDeck(JINX, 'Jinx Aggro', 2, { [ION]: { [P]: 2 } }), schemaVersion: 2 } as unknown as UserDeck;
    const held = ionDeck(KENNEN, 'Kennen Tempo', 1, { [ION]: { [P]: 1 } });
    const i = input({ quantity: 4, byPrinting: { [P]: 4 } }, ionFolders({}), [newer, held], [KENNEN]);
    expect(markCount(i, ION, P, MASTER, 'foil')).toEqual({ count: 0, max: 1 }); // Card Inbox's one copy
    expect(planSetMark(i, ION, P, MASTER, 'foil', 2, false, NOW)).toBe('refused');
    expect(plan(i, MASTER, 1).decks).toEqual([]);
  });

  it('IMP-083 (m6): copy key u (copies with no printing) is relabelled like a printing', () => {
    const i = input({ quantity: 3, byPrinting: { [P]: 1 } });
    expect(markCount(i, ION, 'u', MASTER, 'foil')).toEqual({ count: 0, max: 2 });
    const p = planSetMark(i, ION, 'u', MASTER, 'foil', 2, false, NOW) as MarkPlan;
    expect(p.collection.cards[ION].marks).toEqual({ u: { f: 2 } });
  });

  it('IMP-083 (m5): an existing f mark on a foil-only print (from an import) is left as it is by every other change', () => {
    const i = input({ quantity: 2, byPrinting: { 'OGN-012a': 1, [P]: 1 }, marks: { 'OGN-012a': { f: 1 } } });
    const p = plan(i, MASTER, 1);
    expect(p.collection.cards[ION].marks).toEqual({ 'OGN-012a': { f: 1 }, [P]: { f: 1 } });
  });
});

/** Each place's [unmarked, foil only, promo only, both] copies of OGN-012. */
function kinds4(i: PlacesInput): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const r of computePlaces(i).byCard[ION]?.rows ?? []) {
    if (r.copyKey !== P) continue;
    const name = r.place.kind === 'none' ? 'inbox' : r.place.kind === 'folder' ? r.place.folderId : r.place.deckId;
    const { f = 0, p = 0, fp = 0 } = r.marks ?? {};
    out[name] = [r.count - f - p - fp, f, p, fp];
  }
  return out;
}
const marksOf = ([, f, p, fp]: readonly number[]) => ({ ...(f ? { f } : {}), ...(p ? { p } : {}), ...(fp ? { fp } : {}) });
/** All copies in Card Inbox: [unmarked, foil only, promo only, both]. */
const inbox4 = (k: readonly number[]): PlacesInput => {
  const q = k.reduce((a, b) => a + b, 0);
  return input({ quantity: q, byPrinting: { [P]: q }, marks: { [P]: marksOf(k) } });
};
const set = (i: PlacesInput, scope: Parameters<typeof planSetMark>[3], mark: MarkName, n: number, match: boolean): PlacesInput => {
  const p = planSetMark(i, ION, P, scope, mark, n, match, NOW);
  if (p === 'refused') throw new Error(`refused: ${mark} ${n}`);
  return p ? after(i, p) : i;
};

describe('SPEC-003 0.40 IMP-083 (m1), (m2) / SPEC-007 0.49 COLL-144: foil and promo are two independent marks (H-1765)', () => {
  it('AC 80 (0.40): promo 1 on x4 unmarked marks a Card Inbox copy (p 1), no copy moves, 4 owned; promo 0 leaves no marks', () => {
    const i = AC80();
    const one = planSetMark(i, ION, P, MASTER, 'promo', 1, false, NOW) as MarkPlan;
    expect(one.collection.cards[ION]).toEqual({ quantity: 4, byPrinting: { [P]: 4 }, marks: { [P]: { p: 1 } } });
    expect(one.collection.updatedAt).toBe(NOW);
    expect(one.folders).toBeNull();
    expect(kinds4(after(i, one))).toEqual({ inbox: [1, 0, 1, 0], [MAIN_BINDER]: [2, 0, 0, 0] });
    expect(set(after(i, one), MASTER, 'promo', 0, false).collection.cards[ION].marks).toBeUndefined();
  });

  it('COLL-144 (b): the order table, for every tile and both controls: the copies whose other mark is as on the tile first, then the rest', () => {
    // [tile's other mark on?, mark, step] -> the kinds taken in order, by index in [unmarked, foil only, promo only, both].
    const [N, F, PR, B] = [0, 1, 2, 3];
    const table: [string, MarkName, boolean, 1 | -1, number[]][] = [
      ['unmarked, FOIL: Foil +', 'foil', false, 1, [N, PR]],
      ['unmarked, FOIL: Foil −', 'foil', false, -1, [F, B]],
      ['PROMO, PROMO foil: Foil +', 'foil', true, 1, [PR, N]],
      ['PROMO, PROMO foil: Foil −', 'foil', true, -1, [B, F]],
      ['unmarked, PROMO: Promo +', 'promo', false, 1, [N, F]],
      ['unmarked, PROMO: Promo −', 'promo', false, -1, [PR, B]],
      ['FOIL, PROMO foil: Promo +', 'promo', true, 1, [F, N]],
      ['FOIL, PROMO foil: Promo −', 'promo', true, -1, [B, PR]],
    ];
    for (const [name, mark, match, step, order] of table) {
      let i = inbox4([1, 1, 1, 1]);
      for (const from of order) {
        const before = kinds4(i)['inbox'];
        i = set(i, MASTER, mark, markCount(i, ION, P, MASTER, mark).count + step, match);
        const now = kinds4(i)['inbox'];
        expect(now.findIndex((n, k) => n < before[k]), name).toBe(from);
      }
    }
  });

  it('AC 104 / COLL-144 (c): the first group is taken from every place before the second; a lowering takes folders before Card Inbox', () => {
    const start = input({ quantity: 3, byPrinting: { [P]: 3 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 1 } } }));
    const binder = folderPlace(MAIN_BINDER);
    let i = set(start, MASTER, 'foil', 1, false); // unmarked tile, Foil +
    expect(kinds4(i)).toEqual({ inbox: [1, 1, 0, 0], [MAIN_BINDER]: [1, 0, 0, 0] });
    i = set(i, MASTER, 'promo', 1, true); // FOIL tile, Promo +: that same copy
    expect(kinds4(i)).toEqual({ inbox: [1, 0, 0, 1], [MAIN_BINDER]: [1, 0, 0, 0] });
    for (const m of ['foil', 'promo'] as const) {
      expect(markCount(i, ION, P, MASTER, m)).toEqual({ count: 1, max: 3 });
      expect(markCount(i, ION, P, binder, m)).toEqual({ count: 0, max: 1 });
    }
    i = set(i, binder, 'promo', 1, false); // Main binder, Promo +
    expect(kinds4(i)).toEqual({ inbox: [1, 0, 0, 1], [MAIN_BINDER]: [0, 0, 1, 0] });
    i = set(i, MASTER, 'foil', 2, true); // Master, PROMO tile, Foil +: the binder's promo copy before Card Inbox's unmarked one
    expect(kinds4(i)).toEqual({ inbox: [1, 0, 0, 1], [MAIN_BINDER]: [0, 0, 0, 1] });
    for (const m of ['foil', 'promo'] as const) expect(markCount(i, ION, P, MASTER, m)).toEqual({ count: 2, max: 3 });
    i = set(i, MASTER, 'foil', 1, false); // unmarked tile, Foil −: no foil-only copy, so the binder's
    expect(kinds4(i)).toEqual({ inbox: [1, 0, 0, 1], [MAIN_BINDER]: [0, 0, 1, 0] });
    expect(markCount(i, ION, P, MASTER, 'promo')).toEqual({ count: 2, max: 3 });
  });

  it('COLL-144 (a), (c), IMP-083 (m1), (m2): 400 random states over Card Inbox, two folders and three decks (one read-only): the number is n, the total and the other mark never change, nothing outside the scope changes, the matching copies go first', () => {
    let seed = 1765; // mulberry32: the same cases on every run
    const rnd = (n: number) => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) % n;
    };
    const RO = '00000000-0000-4000-8000-00000000000c';
    const names = ['inbox', MAIN_BINDER, SHOWCASE, KENNEN, JINX, RO];
    const total = (k: Record<string, number[]>, ns: readonly string[], x: readonly number[]) => ns.reduce((t, n) => t + x.reduce((u, j) => u + (k[n]?.[j] ?? 0), 0), 0);
    for (let round = 0; round < 400; round++) {
      const at = Object.fromEntries(names.map((n) => [n, [rnd(3), rnd(3), rnd(3), rnd(3)]]));
      const qty = (n: string) => at[n].reduce((a, b) => a + b, 0);
      const q = names.reduce((t, n) => t + qty(n), 0);
      if (!q) continue;
      const place = (n: string): CopyCounts => (qty(n) ? { [ION]: { [P]: qty(n) } } : {});
      const placeMarks = (n: string) => (Object.keys(marksOf(at[n])).length ? { [ION]: { [P]: marksOf(at[n]) } } : undefined);
      const sum = [0, 1, 2, 3].map((j) => total(at, names, [j]));
      const folderMarks = Object.fromEntries([MAIN_BINDER, SHOWCASE].flatMap((n) => (placeMarks(n) ? [[n, placeMarks(n)!]] : [])));
      const decks = [KENNEN, JINX, RO].map((id) => ({ ...ionDeck(id, id, 2, place(id)), ...(placeMarks(id) ? { copyMarks: placeMarks(id)! } : {}) }));
      const i = input(
        { quantity: q, byPrinting: { [P]: q }, ...(Object.keys(marksOf(sum)).length ? { marks: { [P]: marksOf(sum) } } : {}) },
        { ...ionFolders({ [MAIN_BINDER]: place(MAIN_BINDER), [SHOWCASE]: place(SHOWCASE) }), ...(Object.keys(folderMarks).length ? { placementMarks: folderMarks } : {}) },
        decks,
        [RO],
      );
      const scopes = [
        [MASTER, names.slice(0, 5)],
        [DECKS, [KENNEN, JINX]],
        [INBOX, ['inbox']],
        [folderPlace(SHOWCASE), [SHOWCASE]],
      ] as const;
      const [scope, inScope] = scopes[rnd(scopes.length)];
      const mark: MarkName = rnd(2) ? 'foil' : 'promo';
      const other: MarkName = mark === 'foil' ? 'promo' : 'foil';
      const match = rnd(2) === 1;
      const { count, max } = markCount(i, ION, P, scope, mark);
      const n = rnd(max + 1);
      const b = kinds4(i);
      const done = set(i, scope, mark, n, match);
      const a = kinds4(done);
      const why = `round ${round}: ${mark} ${count} to ${n} of ${max}, match ${match}, ${JSON.stringify(scope)}`;

      expect(max, why).toBe(total(b, inScope, [0, 1, 2, 3]));
      expect(markCount(done, ION, P, scope, mark), why).toEqual({ count: n, max });
      expect(done.collection.cards[ION].quantity, why).toBe(q);
      expect(done.collection.cards[ION].byPrinting, why).toEqual({ [P]: q });
      for (const name of names) {
        // Each place's total and its copies with the other mark on; a place outside the scope is the same.
        expect(total(a, [name], [0, 1, 2, 3]), why).toBe(total(b, [name], [0, 1, 2, 3]));
        const o = other === 'foil' ? [1, 3] : [2, 3];
        expect(total(a, [name], o), why).toBe(total(b, [name], o));
        if (!inScope.includes(name as never)) expect(a[name], why).toEqual(b[name]);
      }
      expect(markCount(done, ION, P, scope, other), why).toEqual(markCount(i, ION, P, scope, other));
      // The stored marks are the places' marks added up (COPY-108 (a), (b)).
      const m = done.collection.cards[ION].marks?.[P] ?? {};
      expect([m.f ?? 0, m.p ?? 0, m.fp ?? 0], why).toEqual([1, 2, 3].map((j) => total(a, names, [j])));
      // COLL-144 (c): a copy that doesn't match changes only when every matching one in the scope has.
      const [off, on] = mark === 'foil' ? [[0, 1], [2, 3]] : [[0, 2], [1, 3]];
      const [first, rest] = match ? [on, off] : [off, on];
      const from = n > count ? 0 : 1;
      if (total(a, inScope, [rest[from]]) !== total(b, inScope, [rest[from]])) expect(total(a, inScope, [first[from]]), why).toBe(0);
    }
  });
});

describe('SPEC-007 0.47 COLL-139 (e) / AC 97, IMP-083 (m3): marking keeps everything else (H-1641)', () => {
  it('AC 97: set to 0, 1, 3 and back: the owned count, every place\'s copy count, the tags and the locks are unchanged, and COPY-108 (b) holds', () => {
    const decks = [ionDeck(JINX, 'Jinx Aggro', 1, { [ION]: { [P]: 1 } })];
    const locks = { schemaVersion: 3 as const, updatedAt: AT, locks: [{ deckId: JINX, lockedAt: AT }] };
    const tags = { schemaVersion: 3 as const, updatedAt: AT, tags: [], assignments: { [`p:${P}`]: ['t_binder'] } };
    let i: PlacesInput = { ...input({ quantity: 4, byPrinting: { [P]: 4 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 1 } } }), decks), locks, tags };
    const counts = (x: PlacesInput) => computePlaces(x).byCard[ION].rows.map((r) => [r.place, r.count]);
    const before = { owned: i.collection.cards[ION].quantity, by: i.collection.cards[ION].byPrinting, counts: counts(i) };
    for (const n of [0, 1, 3, 0]) {
      const p = planSetMark(i, ION, P, MASTER, 'foil', n, false, NOW);
      if (p && p !== 'refused') i = after(i, p);
      expect(i.collection.cards[ION].quantity).toBe(before.owned);
      expect(i.collection.cards[ION].byPrinting).toEqual(before.by);
      expect(counts(i)).toEqual(before.counts);
      expect(i.tags).toBe(tags);
      expect(i.locks).toBe(locks);
      expect(markCount(i, ION, P, MASTER, 'foil').count).toBe(n);
      // COPY-108 (b): no place holds more marks than copies, and Card Inbox's foil count is never below 0.
      for (const r of computePlaces(i).byCard[ION].rows) expect((r.marks?.f ?? 0) <= r.count).toBe(true);
    }
  });
});

describe('SPEC-007 0.47 AC 97 / PRICE-031: the rail\'s Master total follows the foil marks (H-1652)', () => {
  it('AC 97: OGN-012 x3 (Main binder 1, tagged Binder), Normal $0.40, Foil $1.10: Master $1.20 at 0 foil, $1.90 at 1, $3.30 at 3, $1.20 back at 0; the places always add up to Master', () => {
    const doc = { p: { [P]: { id: 12, n: 0.4, f: 1.1 } } } as unknown as TcgPriceDoc;
    const tags = { schemaVersion: 3 as const, updatedAt: AT, tags: [], assignments: { [`p:${P}`]: ['t_binder'] } };
    let i: PlacesInput = { ...input({ quantity: 3, byPrinting: { [P]: 3 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 1 } } })), tags };
    const total = (x: PlacesInput, place: Parameters<typeof placeTotal>[2]) => placeTotal(doc, computePlaces(x), place, () => P);
    const seen: string[] = [];
    for (const n of [0, 1, 3, 0]) {
      const p = planSetMark(i, ION, P, MASTER, 'foil', n, false, NOW);
      if (p && p !== 'refused') i = after(i, p);
      const master = total(i, MASTER);
      seen.push(formatUsd(master.cents));
      expect(master.noPrice).toBe(0);
      const parts = [total(i, INBOX), total(i, DECKS), total(i, { kind: 'folder', folderId: MAIN_BINDER })];
      expect(parts.reduce((a, b) => a + b.cents, 0)).toBe(master.cents);
      expect(i.collection.cards[ION].quantity).toBe(3);
      expect(i.tags).toBe(tags);
    }
    expect(seen).toEqual(['$1.20', '$1.90', '$3.30', '$1.20']);
  });
});

describe('SPEC-003 0.40 IMP-083 (m3), (m4) / COLL-139 (d), COLL-143 (d): Copies.setMark on the browser stores (H-1641, H-1765)', () => {
  let stores: BrowserStores;
  let now = Date.parse(AT);

  async function setup(card: CollectionCard, folders: StoredFolders): Promise<Copies> {
    now = Date.parse(AT); // a test before this one may have moved it
    const backend = new MemoryBackend();
    stores = createBrowserStores(backend, { now: () => now, changed: () => undefined, readOnly: () => false });
    const cardData: Partial<CardData> = {
      sourceChanged: new Subject<void>(),
      loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: ION_CATALOG }),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
    });
    await stores.log.save({ ...(await stores.log.load())!, uid: 'uA' });
    await stores.collection.save(coll(card));
    await stores.folders.save(folders);
    const c = TestBed.inject(Copies);
    c.now = () => new Date(now).toISOString();
    return c;
  }

  it('AC 80 / IMP-083 (m3): one write set through the stores\' own saves: the card and the placement are stamped as user changes (not relabels)', async () => {
    const copies = await setup({ quantity: 4, byPrinting: { [P]: 4 } }, ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }));
    const log0 = (await stores.log.load())!;
    const t0 = log0.cards[ION]?.t ?? 0;
    now = Date.parse(NOW);
    expect(await copies.setMark(ION, P, MASTER, 'foil', 3, false)).toEqual({ count: 3, max: 4 });
    expect((await stores.collection.load())!.cards[ION].marks).toEqual({ [P]: { f: 3 } });
    expect((await stores.folders.load())!.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { [P]: { f: 1 } } } });
    const log = (await stores.log.load())!;
    expect(log.cards[ION].t).toBeGreaterThan(t0);
    expect(log.cards[ION].t).toBe(Date.parse(NOW));
    expect(log.placements?.[`${MAIN_BINDER}|${ION}`]?.t).toBe(Date.parse(NOW));
    expect(isRelabel(log, 'cards', ION)).toBe(false);
    expect(isRelabel(log, 'placements', `${MAIN_BINDER}|${ION}`)).toBe(false);
  });

  it('AC 80 / IMP-083 (m1): a refused number writes nothing; with the folders unreadable it is unavailable (COPY-026)', async () => {
    const copies = await setup({ quantity: 4, byPrinting: { [P]: 4 } }, ionFolders({}));
    expect(await copies.setMark(ION, P, MASTER, 'foil', 5, false)).toBe('refused');
    expect((await stores.collection.load())!.cards[ION].marks).toBeUndefined();
    stores.folders.load = () => Promise.reject(new Error('unreadable'));
    expect(await copies.setMark(ION, P, MASTER, 'foil', 1, false)).toBe('unavailable');
    expect((await stores.collection.load())!.cards[ION].marks).toBeUndefined();
  });

  it('IMP-083 (m3) (0.40): a promo change is one write set of user changes too; match on makes the foil copy both', async () => {
    const copies = await setup({ quantity: 2, byPrinting: { [P]: 2 }, marks: { [P]: { f: 1 } } }, ionFolders({}));
    now = Date.parse(NOW);
    expect(await copies.setMark(ION, P, MASTER, 'promo', 1, true)).toEqual({ count: 1, max: 2 });
    expect((await stores.collection.load())!.cards[ION].marks).toEqual({ [P]: { fp: 1 } });
    const log = (await stores.log.load())!;
    expect(log.cards[ION].t).toBe(Date.parse(NOW));
    expect(isRelabel(log, 'cards', ION)).toBe(false);
  });

  it('IMP-083 (m3): when the collection save fails, the folders record written before it is put back (one write set)', async () => {
    const folders = ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }, false);
    const copies = await setup({ quantity: 2, byPrinting: { [P]: 2 } }, folders);
    stores.collection.save = () => Promise.reject(new Error('full'));
    await expect(copies.setMark(ION, P, folderPlace(MAIN_BINDER), 'foil', 1, false)).rejects.toThrow('full');
    expect((await stores.folders.load())!.placementMarks).toBeUndefined();
  });
});
