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
import type { CollectionCard, StoredCollection, StoredFolders, UserDeck } from '../../shared/storage/records';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, NO_LOCKS, NO_TAGS, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { isRelabel } from '../../shared/sync/sync-log';
import { placeMarksStored } from './place-marks';
import { Copies } from './copies.service';
import { computePlaces, deckPlace, folderPlace } from './copies';
import { foilCount, planSetFoil, type FoilPlan } from './set-foil';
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
const plan = (i: PlacesInput, scope: Parameters<typeof planSetFoil>[3], n: number) => planSetFoil(i, ION, P, scope, n, NOW) as FoilPlan;
/** The input after a plan's records are written. */
const after = (i: PlacesInput, p: FoilPlan): PlacesInput => ({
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

describe('SPEC-003 0.39 IMP-083 (m) / AC 80: setFoil relabels copies between unmarked and foil (H-1641)', () => {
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
    expect(planSetFoil(i, ION, P, MASTER, 5, NOW)).toBe('refused');
    expect(planSetFoil(i, ION, P, MASTER, -1, NOW)).toBe('refused');
    expect(planSetFoil(i, ION, P, MASTER, 1.5, NOW)).toBe('refused');
    expect(planSetFoil(i, ION, P, MASTER, 0, NOW)).toBeNull();
  });

  it('AC 80, IMP-083 (m1): promo copies are never offered or touched (x3 with p 1: the maximum for foil is 2, p stays 1)', () => {
    const i = input({ quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { p: 1 } } });
    expect(foilCount(i, ION, P, MASTER)).toEqual({ foil: 0, max: 2 });
    expect(planSetFoil(i, ION, P, MASTER, 3, NOW)).toBe('refused');
    const two = plan(i, MASTER, 2);
    expect(two.collection.cards[ION].marks).toEqual({ [P]: { p: 1, f: 2 } });
    const zero = plan(after(i, two), MASTER, 0);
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
    expect(foilCount(i, ION, P, DECKS)).toEqual({ foil: 0, max: 2 });
    const one = plan(i, DECKS, 1);
    expect(kinds(after(i, one))).toEqual({ inbox: [1, 0], [MAIN_BINDER]: [1, 0], [KENNEN]: [0, 1], [JINX]: [1, 0] });
    const two = after(i, plan(i, DECKS, 2));
    expect(kinds(after(two, plan(two, DECKS, 1)))).toEqual({ inbox: [1, 0], [MAIN_BINDER]: [1, 0], [KENNEN]: [0, 1], [JINX]: [1, 0] });
    // A single place (COLL-139 (c)): Main binder's one copy only; Card Inbox untouched.
    const binder = plan(i, folderPlace(MAIN_BINDER), 1);
    expect(kinds(after(i, binder))).toEqual({ inbox: [1, 0], [MAIN_BINDER]: [0, 1], [KENNEN]: [1, 0], [JINX]: [1, 0] });
    expect(planSetFoil(i, ION, P, folderPlace(MAIN_BINDER), 2, NOW)).toBe('refused');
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
    expect(foilCount(i, ION, P, MASTER)).toEqual({ foil: 0, max: 1 }); // Card Inbox's one copy
    expect(planSetFoil(i, ION, P, MASTER, 2, NOW)).toBe('refused');
    expect(plan(i, MASTER, 1).decks).toEqual([]);
  });

  it('IMP-083 (m6): copy key u (copies with no printing) is relabelled like a printing', () => {
    const i = input({ quantity: 3, byPrinting: { [P]: 1 } });
    expect(foilCount(i, ION, 'u', MASTER)).toEqual({ foil: 0, max: 2 });
    const p = planSetFoil(i, ION, 'u', MASTER, 2, NOW) as FoilPlan;
    expect(p.collection.cards[ION].marks).toEqual({ u: { f: 2 } });
  });

  it('IMP-083 (m5): an existing f mark on a foil-only print (from an import) is left as it is by every other change', () => {
    const i = input({ quantity: 2, byPrinting: { 'OGN-012a': 1, [P]: 1 }, marks: { 'OGN-012a': { f: 1 } } });
    const p = plan(i, MASTER, 1);
    expect(p.collection.cards[ION].marks).toEqual({ 'OGN-012a': { f: 1 }, [P]: { f: 1 } });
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
      const p = planSetFoil(i, ION, P, MASTER, n, NOW);
      if (p && p !== 'refused') i = after(i, p);
      expect(i.collection.cards[ION].quantity).toBe(before.owned);
      expect(i.collection.cards[ION].byPrinting).toEqual(before.by);
      expect(counts(i)).toEqual(before.counts);
      expect(i.tags).toBe(tags);
      expect(i.locks).toBe(locks);
      expect(foilCount(i, ION, P, MASTER).foil).toBe(n);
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
      const p = planSetFoil(i, ION, P, MASTER, n, NOW);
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

describe('SPEC-003 0.39 IMP-083 (m3), (m4) / COLL-139 (d): Copies.setFoil on the browser stores (H-1641)', () => {
  let stores: BrowserStores;
  let now = Date.parse(AT);

  async function setup(card: CollectionCard, folders: StoredFolders): Promise<Copies> {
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
    expect(await copies.setFoil(ION, P, MASTER, 3)).toEqual({ foil: 3, max: 4 });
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
    expect(await copies.setFoil(ION, P, MASTER, 5)).toBe('refused');
    expect((await stores.collection.load())!.cards[ION].marks).toBeUndefined();
    stores.folders.load = () => Promise.reject(new Error('unreadable'));
    expect(await copies.setFoil(ION, P, MASTER, 1)).toBe('unavailable');
    expect((await stores.collection.load())!.cards[ION].marks).toBeUndefined();
  });

  it('IMP-083 (m3): when the collection save fails, the folders record written before it is put back (one write set)', async () => {
    const folders = ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }, false);
    const copies = await setup({ quantity: 2, byPrinting: { [P]: 2 } }, folders);
    stores.collection.save = () => Promise.reject(new Error('full'));
    await expect(copies.setFoil(ION, P, folderPlace(MAIN_BINDER), 1)).rejects.toThrow('full');
    expect((await stores.folders.load())!.placementMarks).toBeUndefined();
  });
});
