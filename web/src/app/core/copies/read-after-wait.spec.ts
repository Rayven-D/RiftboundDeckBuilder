/**
 * SPEC-015 COPY-105, COPY-090, SPEC-003 IMP-083 (m3), SPEC-016 WISH-012 / WISH-050 (H-1764): what is saved after waiting for the card data is read
 * after that wait, so a change made meanwhile (another tab, the sync, a second action) is not written over.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Subject } from 'rxjs';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, ionDeck, ionFolders, ownedIon } from '../../shared/deck-detail/copies-fixtures';
import type { StoredWishlist, WishlistEntry } from '../../shared/storage/records';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { Wishlist } from '../wishlist/wishlist.service';
import { folderPlace } from './copies';
import { Copies } from './copies.service';

const P = 'OGN-012';
const MASTER = { kind: 'master' } as const;
const T = '2026-12-24T12:00:00.000Z';

let stores: BrowserStores;
/** What happens while the card data loads (once). */
let meanwhile: (() => Promise<unknown>) | null;

beforeEach(() => {
  meanwhile = null;
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.parse(T), changed: () => undefined, readOnly: () => false });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => {
      const run = meanwhile;
      meanwhile = null;
      await new Promise((r) => setTimeout(r, 5)); // the reads made before this wait are done
      await run?.();
      return { status: 'ok', catalog: ION_CATALOG };
    },
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
});

const card = async () => (await stores.collection.load())!.cards[ION];

describe('Copies: reads after the card data is there (H-1764)', () => {
  it('COPY-105, IMP-083 (m3): copies added while setMark waits for the card data stay', async () => {
    await stores.collection.save(ownedIon(4));
    await stores.folders.save(ionFolders({}));
    meanwhile = () => stores.collection.save(ownedIon(6));
    expect(await TestBed.inject(Copies).setMark(ION, P, MASTER, 'foil', 1, false)).toEqual({ count: 1, max: 5 });
    expect(await card()).toEqual({ quantity: 6, byPrinting: { [P]: 5, 'OGN-012a': 1 }, marks: { [P]: { f: 1 } } });
  });

  it('COPY-105, COPY-090: a mark set while the migration runs keeps what the migration wrote', async () => {
    await stores.collection.save(ownedIon(4));
    await stores.folders.save({ ...ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }), copiesMigratedAt: null });
    const copies = TestBed.inject(Copies);
    const migrating = copies.settle();
    const marking = copies.setMark(ION, P, folderPlace(MAIN_BINDER), 'foil', 1, false);
    await Promise.all([migrating, marking]);
    const folders = (await stores.folders.load())!;
    expect(folders.copiesMigratedAt).toBeTruthy();
    expect(folders.placementMarks).toEqual({ [MAIN_BINDER]: { [ION]: { [P]: { f: 1 } } } });
  });

  it('COPY-090: a folder made while the migration waits for the card data stays', async () => {
    await stores.collection.save(ownedIon(4));
    const before = { ...ionFolders({}), copiesMigratedAt: null };
    await stores.folders.save({ ...before, folders: before.folders.slice(0, 1) });
    meanwhile = () => stores.folders.save(before);
    await TestBed.inject(Copies).settle();
    const folders = (await stores.folders.load())!;
    expect(folders.folders.map((f) => f.name)).toEqual(['Main binder', 'Showcase']);
    expect(folders.copiesMigratedAt).toBeTruthy();
  });
});

describe('Wishlist: reads after the card data is there (H-1764)', () => {
  const entry = (id: string, cardKey: string, want: number): WishlistEntry => ({ id, cardKey, printingId: cardKey === ION ? P : 'X-001', anyPrinting: true, want, fromDecks: {}, createdAt: T, updatedAt: T });
  const list = (...entries: WishlistEntry[]): StoredWishlist => ({ schemaVersion: 1, updatedAt: T, entries });
  const kept = async () => (await stores.wishlist.load())!.entries.map((e) => [e.cardKey, e.anyPrinting, e.want]);

  it('WISH-012: an entry added while setPrinting waits for the card data stays', async () => {
    await stores.wishlist.save(list(entry('w_aaaaaa', ION, 2)));
    meanwhile = () => stores.wishlist.save(list(entry('w_aaaaaa', ION, 3), entry('w_bbbbbb', 'gust', 1)));
    expect(await TestBed.inject(Wishlist).setPrinting('w_aaaaaa', P)).not.toBe('unavailable');
    expect((await kept()).sort()).toEqual([['gust', true, 1], [ION, false, 3]]);
  });

  it('WISH-050: an entry added while Add missing waits for the card data stays', async () => {
    await stores.folders.save(ionFolders({}));
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    meanwhile = () => stores.wishlist.save(list(entry('w_bbbbbb', 'gust', 1)));
    expect(await TestBed.inject(Wishlist).addMissing(JINX)).toMatchObject({ status: 'done' });
    expect((await kept()).sort()).toEqual([['gust', true, 1], [ION, true, 2]]);
  });
});
