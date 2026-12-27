/**
 * SPEC-015 COPY-105, SPEC-003 IMP-049, IMP-080, IMP-081 (d): a sync that comes in while an import is being saved comes before
 * or after all of it. What it brings from the other device stays, here and in what this device sends next. Two devices
 * with the real stores and the real sync engine over the in-memory cloud.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { ION, ION_CATALOG, JINX, KENNEN } from '../../shared/deck-detail/copies-fixtures';
import type { PreparedOk } from '../../shared/import/collection-commit';
import type { FillNote } from '../../shared/import/fill-step';
import { Device, at, card } from '../../shared/sync/testing/device';
import { FakeFirestore } from '../../shared/sync/testing/fakes';
import { CardData, type CatalogResult } from '../cards/card-data';
import { deckPlace, folderPlace } from '../copies';
import { Copies } from '../copies/copies.service';
import { StorageFullError } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { COMMIT_TEXT, CollectionImport } from './collection-import';

const P = 'OGN-012';
const RIVEN = '00000000-0000-4000-8000-00000000000c';
const BINDER = 'f_Bnd001';
const PHONE_BINDER = 'f_Phn001';

let laptop: Device;
let phone: Device;
/** The sync that came in during the save. */
let syncing: Promise<void> | null;

async function signIn(d: Device): Promise<void> {
  d.auth.nextSignIn = 'uA';
  await d.engine.signIn('google');
  await d.settle();
}
async function flush(): Promise<void> {
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
}

/** The laptop's next `save` of these records waits until a whole sync had its chance to run, then goes on as `then` says. */
function syncBefore(store: 'folders' | 'locks' | 'collection', then: 'save' | 'full' = 'save') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = laptop.stores[store] as { save: (...args: any[]) => Promise<void> };
  const save = s.save.bind(s);
  return vi.spyOn(s, 'save').mockImplementationOnce(async (...args) => {
    syncing = laptop.engine.syncNow();
    await flush();
    if (then === 'full') throw new StorageFullError();
    return save(...args);
  });
}

/** What the phone changed is there, and nothing of it is lost. */
async function expectPhonesChanges(d: Device): Promise<void> {
  expect((await d.folders()).folders.map((f) => f.name)).toContain('Phone binder');
  expect(await d.lockedIds()).toContain(RIVEN);
  expect((await d.stores.decks.get(RIVEN))!.name).toBe('Riven renamed');
  expect(await d.quantity('gust')).toBe(1);
}
const inBinder = async (d: Device) => (await d.folders()).placements[BINDER]?.[ION]?.[P] ?? 0;
const inJinx = async (d: Device) => (await d.stores.decks.get(JINX))!.copies?.[ION]?.[P] ?? 0;

beforeEach(async () => {
  syncing = null;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at('09:40'));
  const db = new FakeFirestore();
  db.serverTime = at('09:00');
  laptop = new Device(db, { now: at('09:00') });
  await signIn(laptop);
  // 3 Ion Arc, 2 of them in Binder; Jinx Aggro wants 4 and has none; Kennen Tempo is locked.
  await laptop.setCard(ION, 3, { [P]: 3 });
  await laptop.addFolder(BINDER, 'Binder');
  await laptop.place(BINDER, ION, { [P]: 2 });
  await laptop.createDeck('Jinx Aggro', [card(ION, 4)], JINX);
  await laptop.createDeck('Kennen Tempo', [card('gust', 1)], KENNEN);
  await laptop.createDeck('Riven Aggro', [card('gust', 1)], RIVEN);
  await laptop.lock(KENNEN);
  await laptop.engine.flush();
  // The phone's changes wait in the cloud: a new folder, a new lock, a changed deck and a new card.
  phone = new Device(db, { now: at('09:30') });
  await signIn(phone);
  await phone.addFolder(PHONE_BINDER, 'Phone binder');
  await phone.lock(RIVEN);
  await phone.editDeck(RIVEN, { name: 'Riven renamed' });
  await phone.setCard('gust', 1);
  await phone.engine.flush();
  laptop.now = at('09:40');

  const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: ION_CATALOG });
  const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: ok, loadSnapshotCatalog: ok, reload: ok };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(laptop.stores), { provide: CardData, useValue: cardData }],
  });
});

afterEach(() => {
  TestBed.inject(MatSnackBar).dismiss();
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  vi.useRealTimers();
});

/** The sync has ended, then the phone syncs too. */
async function syncBoth(): Promise<void> {
  expect(syncing).not.toBeNull();
  await syncing;
  await laptop.settle();
  phone.now = at('09:50');
  await phone.engine.syncNow();
  await phone.settle();
}

const importOne: PreparedOk = {
  status: 'ok',
  catalog: ION_CATALOG,
  resolved: { cards: { [ION]: { quantity: 1, byPrinting: { [P]: 1 } } }, copies: 1, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
};

for (const [gap, store] of [
  ['the decks', 'folders'],
  ['the folders', 'locks'],
  ['the locks', 'collection'],
] as const) {
  it(`SPEC-015 AC 45 / COPY-105: a sync between an import's writes, after ${gap}: a new folder, a new lock and a changed deck stay, here and on the other device`, async () => {
    const copies = TestBed.inject(Copies);
    const input = (await copies.input(laptop.stores))!;
    const after = { ...input.collection, updatedAt: new Date(at('09:40')).toISOString(), cards: { ...input.collection.cards, [ION]: { quantity: 4, byPrinting: { [P]: 4 } } } };
    syncBefore(store);
    await copies.writeWithCollection(
      laptop.stores,
      input,
      { moves: [{ cardKey: ION, copyKey: P, count: 2, from: folderPlace(BINDER), to: deckPlace(JINX) }], unlock: [KENNEN] },
      (queue) => laptop.stores.collection.save(after, { expected: input.collection, queue }),
    );
    await syncBoth();
    for (const d of [laptop, phone]) {
      await expectPhonesChanges(d);
      expect(await d.lockedIds()).toEqual([RIVEN]); // Kennen Tempo's went with the import
      expect([await d.quantity(ION), await inBinder(d), await inJinx(d)]).toEqual([4, 0, 2]);
    }
  });
}

it('SPEC-015 AC 45 / IMP-049, COPY-105: an Add that fills a deck from a folder: a sync before the collection is saved keeps its folder; the copies are counted once', async () => {
  syncBefore('collection');
  const notes: FillNote[] = [];
  const askFill = async (_step: unknown, note: FillNote) => {
    notes.push(note);
    return 'fill' as const;
  };
  expect(await TestBed.inject(CollectionImport).commit(importOne, 'add', { askFill })).toEqual({ status: 'written' });
  expect(notes).toHaveLength(1);
  await syncBoth();
  for (const d of [laptop, phone]) {
    await expectPhonesChanges(d);
    expect([await d.quantity(ION), await inBinder(d), await inJinx(d)]).toEqual([4, 0, 4]);
  }
});

it('COPY-105: right after a sync brought changes, and after one that sent this device’s own, an import is written on the first try', async () => {
  const writes = vi.spyOn(TestBed.inject(Copies), 'writeWithCollection');
  const importer = TestBed.inject(CollectionImport);
  await laptop.engine.syncNow();
  await laptop.settle();
  await expectPhonesChanges(laptop);
  expect(await importer.commit(importOne, 'add', { askFill: async () => 'fill' })).toEqual({ status: 'written' });
  expect(writes).toHaveBeenCalledTimes(1);
  await laptop.engine.syncNow();
  await laptop.settle();
  expect(laptop.engine.pendingCount()).toBe(0);
  expect(await importer.commit(importOne, 'add', { askFill: async () => 'fill' })).toEqual({ status: 'written' });
  expect(writes).toHaveBeenCalledTimes(2);
  expect([await laptop.quantity(ION), await inBinder(laptop), await inJinx(laptop)]).toEqual([5, 0, 4]);
});

it('SPEC-015 AC 45 / IMP-080, IMP-081 (d), COPY-105: the storage is full while a sync waits: the folder and the deck are as before, and the sync brings its changes', async () => {
  syncBefore('collection', 'full');
  const notes: FillNote[] = [];
  const askFill = async (_step: unknown, note: FillNote) => {
    notes.push(note);
    return notes.length === 1 ? ('fill' as const) : ('cancel' as const);
  };
  expect(await TestBed.inject(CollectionImport).commit(importOne, 'add', { askFill })).toEqual({ status: 'cancelled' });
  expect(notes).toEqual([{}, { error: COMMIT_TEXT.storageFull }]);
  await syncBoth();
  for (const d of [laptop, phone]) {
    await expectPhonesChanges(d);
    expect([await d.quantity(ION), await inBinder(d), await inJinx(d)]).toEqual([3, 2, 0]);
  }
});

it('SPEC-015 AC 47 / COPY-105, SYNC-060: a newer version of the filled deck that comes in during the save stays as it was pulled', async () => {
  phone.now = at('09:45');
  await phone.editDeck(JINX, { name: 'Jinx renamed' });
  await phone.engine.flush();
  syncBefore('collection');
  expect(await TestBed.inject(CollectionImport).commit(importOne, 'add', { askFill: async () => 'fill' })).toEqual({ status: 'written' });
  await syncBoth();
  for (const d of [laptop, phone]) {
    await expectPhonesChanges(d);
    expect((await d.stores.decks.get(JINX))!.name).toBe('Jinx renamed');
    expect([await d.quantity(ION), await inBinder(d), await inJinx(d)]).toEqual([4, 0, 0]); // its copies are in Card Inbox
  }
});
