/**
 * SPEC-015 Physical Copies and Folders 0.6 COPY-108 and SPEC-003 0.28.1 IMP-083 (g), (h) (H-1168): foil and promo marks
 * live in the collection record, never in a place; removals take unmarked copies first; moves, auto-fill, folder delete
 * and repair never touch them. RJ 2026-12-10: foil and promo tracked, "Not display for it yet"; the rest *default,
 * proposed*. Own example data on the live printing `OGN-007a/298` (Fury Rune alt art) of fixture F1.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { CardKey, CollectionCard, StoredCollection, UserDeck } from '../../shared/storage/records';
import { MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { fixtureF1 } from '../../shared/import/testing/fixture-f1';
import { Copies, removeCopies } from './copies.service';
import { NONE, deckPlace, folderPlace } from './copies';

const FURY = 'fury rune';
const GUST = 'gust';
const P = 'OGN-007a/298';
const FURY_AGGRO = '00000000-0000-4000-8000-0000000000f1';
const AT = '2026-12-10T12:00:00.000Z';

let stores: BrowserStores;

const collection = (cards: Record<CardKey, CollectionCard>): StoredCollection => ({ schemaVersion: 1, updatedAt: AT, catalogVersion: 'x', cards });
const furyDeck = (need: number, copies?: UserDeck['copies']): UserDeck => ({
  ...ionDeck(FURY_AGGRO, 'Fury Aggro', need, copies),
  main: [{ cardKey: FURY, name: 'Fury Rune', qty: need }],
});

async function setup(cards: Record<CardKey, CollectionCard>, decks: UserDeck[] = []): Promise<Copies> {
  const backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.parse(AT), changed: () => undefined, readOnly: () => false });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: fixtureF1() }),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  await stores.collection.save(collection(cards));
  await stores.folders.save(ionFolders({}));
  for (const d of decks) await stores.decks.create(d);
  return TestBed.inject(Copies);
}

const stored = async () => (await stores.collection.load())!.cards;

describe('SPEC-003 0.28.1 AC 75: removals take unmarked copies first (IMP-083 (g), (h))', () => {
  it('AC 75: deleting 2 of 3 OGN-007a (1 foil) leaves the foil copy; deleting the last one leaves no card and no marks', async () => {
    const copies = await setup({ [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } } });
    expect(await copies.deleteFromCollection(FURY, P, 2, NONE)).toEqual({ count: 2, marks: {} });
    expect((await stored())[FURY]).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } });
    expect(await copies.deleteFromCollection(FURY, P, 1, NONE)).toEqual({ count: 1, marks: { f: 1 } });
    expect((await stored())[FURY]).toBeUndefined(); // the SYNC-013 tombstone on push, with no `m`
  });

  it('AC 75: Gust {quantity 3, marks u: p 1, fp 1}: deleting 2 unassigned copies leaves quantity 1 and marks u: fp 1', () => {
    const after = removeCopies(collection({ [GUST]: { quantity: 3, byPrinting: {}, marks: { u: { p: 1, fp: 1 } } } }), GUST, 'u', 2, AT);
    expect(after.cards[GUST]).toStrictEqual({ quantity: 1, byPrinting: {}, marks: { u: { fp: 1 } } });
  });

  it('COPY-073 Undo: the delete\'s Undo puts back the marked copies it took (builder choice, H-1168)', async () => {
    const copies = await setup({ [FURY]: { quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } } });
    const r = await copies.deleteFromCollection(FURY, P, 1, NONE);
    if (r === 'unavailable') throw new Error('unavailable');
    await copies.undoDelete(FURY, P, r.count, NONE, r.marks);
    expect((await stored())[FURY]).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } });
  });

  it('COPY-024 (b) / COPY-108 (c): Select mode\'s Remove from collection takes unmarked copies first, whichever place they came from', async () => {
    const copies = await setup({ [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 2 } } } });
    await stores.folders.save(ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 2 } } }));
    const r = await copies.deleteAcross([{ cardKey: FURY, copyKey: P, count: 2, from: folderPlace(MAIN_BINDER), to: NONE }]);
    expect(r).toEqual({ count: 2, removed: [{ cardKey: FURY, ck: P, count: 2 }] });
    expect((await stored())[FURY]).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } });
  });
});

describe('SPEC-003 0.28.1 AC 76 / SPEC-015 0.6 AC 34: moves change no mark; places carry none (COPY-108; IMP-083 (h))', () => {
  const AC75 = { [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 1 } } } };

  it('SPEC-015 AC 34: move 1 to Main binder, Fury Aggro takes 2 by auto-fill: places hold plain counts, the collection marks stay; then deleting the Main binder copy leaves the foil one', async () => {
    const copies = await setup(AC75, [furyDeck(2)]);
    const before = JSON.stringify((await stores.collection.load())!);
    const collectionSaves = vi.spyOn(stores.collection, 'save');
    const folderSaves = vi.spyOn(stores.folders, 'save');
    const deckUpdates = vi.spyOn(stores.decks, 'update');
    const moved = await copies.move([{ cardKey: FURY, copyKey: P, count: 1, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    expect(moved).not.toBe('unavailable');
    const filled = await copies.fill(FURY_AGGRO);
    expect(filled).not.toBe('unavailable');
    expect((await stores.folders.load())!.placements[MAIN_BINDER]).toEqual({ [FURY]: { [P]: 1 } });
    expect((await stores.decks.get(FURY_AGGRO))!.copies).toEqual({ [FURY]: { [P]: 2 } });
    expect(JSON.stringify((await stores.collection.load())!)).toBe(before); // byte for byte
    expect(collectionSaves).not.toHaveBeenCalled();
    for (const call of [...folderSaves.mock.calls, ...deckUpdates.mock.calls]) expect(JSON.stringify(call[0])).not.toMatch(/"marks"|"m":/);

    await copies.deleteFromCollection(FURY, P, 1, folderPlace(MAIN_BINDER));
    expect((await stored())[FURY]).toStrictEqual({ quantity: 2, byPrinting: { [P]: 2 }, marks: { [P]: { f: 1 } } });
    expect((await stores.decks.get(FURY_AGGRO))!.copies).toEqual({ [FURY]: { [P]: 2 } });
  });

  it('AC 76: moving 2 copies to Main binder and a deck taking 1 by auto-fill leave the collection record byte for byte unchanged', async () => {
    const copies = await setup(AC75, [furyDeck(1)]);
    const before = JSON.stringify((await stores.collection.load())!);
    await copies.move([{ cardKey: FURY, copyKey: P, count: 2, from: NONE, to: folderPlace(MAIN_BINDER) }]);
    await copies.fill(FURY_AGGRO);
    expect(JSON.stringify((await stores.collection.load())!)).toBe(before);
    expect(JSON.stringify(await stores.folders.load())).not.toMatch(/"marks"|"m":/);
    expect(JSON.stringify(await stores.decks.get(FURY_AGGRO))).not.toMatch(/"marks"|"m":/);
  });

  it('COPY-108 (b): a folder delete and its Undo, and a move out of a deck, never change marks', async () => {
    const copies = await setup(AC75, [furyDeck(1, { [FURY]: { [P]: 1 } })]);
    await stores.folders.save(ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 1 } } }));
    const before = JSON.stringify((await stores.collection.load())!);
    const snap = await copies.deleteFolder(MAIN_BINDER);
    await copies.restoreFolder(snap!);
    await copies.move([{ cardKey: FURY, copyKey: P, count: 1, from: deckPlace(FURY_AGGRO), to: NONE }]);
    expect(JSON.stringify((await stores.collection.load())!)).toBe(before);
  });
});
