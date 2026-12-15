/**
 * SPEC-015 Physical Copies and Folders COPY-108 and SPEC-003 IMP-083 (g), (h) (H-1168; v0.10 marks per place, H-1521, are
 * in copies-place-marks.spec.ts): removals take unmarked copies first. RJ 2026-12-10: foil and promo tracked, "Not display for it yet"; the rest *default,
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
import { MAIN_BINDER, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { fixtureF1 } from '../../shared/import/testing/fixture-f1';
import { Copies, removeCopies } from './copies.service';
import { NONE, folderPlace } from './copies';

const FURY = 'fury rune';
const GUST = 'gust';
const P = 'OGN-007a/298';
const AT = '2026-12-10T12:00:00.000Z';

let stores: BrowserStores;

const collection = (cards: Record<CardKey, CollectionCard>): StoredCollection => ({ schemaVersion: 1, updatedAt: AT, catalogVersion: 'x', cards });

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

  it('COPY-024 (b) / COPY-108 (e) v0.10 (H-1521): Select mode\'s Remove from collection takes unmarked copies first within the place it acts on', async () => {
    const copies = await setup({ [FURY]: { quantity: 3, byPrinting: { [P]: 3 }, marks: { [P]: { f: 2 } } } });
    // Main binder holds 2 (1 foil); Card Inbox holds 1 (foil).
    await stores.folders.save({ ...ionFolders({ [MAIN_BINDER]: { [FURY]: { [P]: 2 } } }), placementMarks: { [MAIN_BINDER]: { [FURY]: { [P]: { f: 1 } } } } });
    const r = await copies.deleteAcross([{ cardKey: FURY, copyKey: P, count: 2, from: folderPlace(MAIN_BINDER), to: NONE }]);
    expect(r).toEqual({ count: 2, removed: [{ cardKey: FURY, ck: P, count: 2 }] });
    // The binder's unmarked copy, then its foil one: the Card Inbox foil copy stays.
    expect((await stored())[FURY]).toStrictEqual({ quantity: 1, byPrinting: { [P]: 1 }, marks: { [P]: { f: 1 } } });
    const f = (await stores.folders.load())!;
    expect(f.placements[MAIN_BINDER]).toBeUndefined();
    expect(f.placementMarks).toBeUndefined();
  });
});
