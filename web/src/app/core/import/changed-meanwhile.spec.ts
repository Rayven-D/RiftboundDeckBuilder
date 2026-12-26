/**
 * SPEC-015 COPY-105, SPEC-003 IMP-049, IMP-050, IMP-075, IMP-080, IMP-081 (e), IMP-085 (f): copies, decks and folders that change
 * while an import, "I own this deck" or an Undo waits (for the card data, or just before its write) are never written
 * over: it is planned again on what is stored then. The real commit on the real stores.
 */
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { type CommitHooks, type PreparedOk, UNDO_TEXT } from '../../shared/import/collection-commit';
import type { FillAnswer, FillNote } from '../../shared/import/fill-step';
import { ownDeckList } from '../../shared/import/own-deck';
import type { StoredCollection } from '../../shared/storage/records';
import { CardData, type CatalogResult } from '../cards/card-data';
import { computePlaces } from '../copies';
import { Copies } from '../copies/copies.service';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { COMMIT_TEXT, CollectionImport } from './collection-import';

const P = 'OGN-012';
const T = '2026-11-24T00:00:00.000Z';
const LATER = '2026-12-26T09:00:00.000Z';

let stores: BrowserStores;
let importer: CollectionImport;
let copies: Copies;
/** What the card data waits for; null = it is there. */
let hold: Promise<void> | null;

const owned = (n: number, updatedAt = T): StoredCollection => ({
  schemaVersion: 1,
  updatedAt,
  catalogVersion: 'test',
  cards: n ? { [ION]: { quantity: n, byPrinting: { [P]: n } } } : {},
});

const importOf = (n: number): PreparedOk => ({
  status: 'ok',
  catalog: ION_CATALOG,
  resolved: { cards: { [ION]: { quantity: n, byPrinting: { [P]: n } } }, copies: n, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
});

beforeEach(async () => {
  hold = null;
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.parse('2026-12-26T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
  const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: ION_CATALOG });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    // The stand-in file failed to load for the preview (`loadSnapshotCatalog`, Riot's printings only); this is its second try.
    loadCatalog: async () => {
      await hold;
      return ok();
    },
    loadSnapshotCatalog: ok,
    reload: ok,
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  await stores.folders.save(ionFolders({}));
  importer = TestBed.inject(CollectionImport);
  copies = TestBed.inject(Copies);
});

afterEach(() => {
  TestBed.inject(MatSnackBar).dismiss();
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
});

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 6; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

/** What a sync's pull writes: past the user's own saves. */
const arrive = (n: number, updatedAt = LATER) => stores.raw.collection.save(owned(n, updatedAt));

/** Holds the card data, starts `action`, lets `change` happen meanwhile, then lets the card data come. */
async function whileCardDataLoads<R>(action: () => Promise<R>, change: () => Promise<unknown>): Promise<{ done: Promise<R> }> {
  let release!: () => void;
  hold = new Promise<void>((r) => (release = r));
  const done = action();
  await flush();
  await change();
  release();
  return { done };
}

/** `change` lands after the plan was made and before its write starts, for the first `times` writes. */
function beforeWrite(change: () => Promise<unknown>, times = 1) {
  const write = copies.writeWithCollection.bind(copies);
  let left = times;
  return vi.spyOn(copies, 'writeWithCollection').mockImplementation(async (...args) => {
    if (left-- > 0) await change();
    return write(...args);
  });
}

function asker(...answers: FillAnswer[]) {
  const notes: FillNote[] = [];
  const hooks: CommitHooks = {
    askFill: async (_step, note) => {
      notes.push(note);
      return answers.shift() ?? 'cancel';
    },
  };
  return { hooks, notes };
}

const ionOwned = async () => (await stores.collection.load())?.cards[ION]?.quantity ?? 0;
const jinxHas = async () => (await stores.decks.get(JINX))?.copies?.[ION]?.[P] ?? 0;
const folderNames = async () => (await stores.folders.load())!.folders.map((f) => f.name);
async function renameMainBinder(name: string): Promise<void> {
  const f = (await stores.raw.folders.load())!;
  await stores.raw.folders.save({ ...f, folders: f.folders.map((x) => (x.id === MAIN_BINDER ? { ...x, name } : x)) });
}
const dialogText = () => document.querySelector('mat-dialog-container')?.textContent ?? '';
const press = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button'))
    .find((b) => b.textContent?.trim() === label)!
    .click();
const snackText = () => document.querySelector('mat-snack-bar-container')?.textContent ?? '';

describe('An Add keeps what changed meanwhile (IMP-049, COPY-105)', () => {
  it('SPEC-003 AC 91 / IMP-049, IMP-075: copies that arrive while the card data loads stay; planned once, and Undo goes back to them', async () => {
    await stores.raw.collection.save(owned(1));
    const writes = vi.spyOn(copies, 'writeWithCollection');
    const { done } = await whileCardDataLoads(() => importer.commit(importOf(3), 'add'), () => arrive(3));
    expect(await done).toEqual({ status: 'written' });
    expect(await ionOwned()).toBe(6);
    expect(writes).toHaveBeenCalledTimes(1); // read after the wait, so the first plan already had them
    await importer.undo();
    expect(await ionOwned()).toBe(3);
  });

  it('SPEC-003 AC 91 / IMP-049, COPY-105: copies and a folder name that change just before the write stay, also with the same change time; nothing is added twice', async () => {
    await stores.raw.collection.save(owned(1));
    const writes = beforeWrite(async () => {
      await arrive(3, T); // a write in the same millisecond, or one that keeps the time
      await renameMainBinder('Blue binder');
    });
    expect(await importer.commit(importOf(3), 'add')).toEqual({ status: 'written' });
    expect(writes).toHaveBeenCalledTimes(2);
    expect(await ionOwned()).toBe(6);
    expect(await folderNames()).toContain('Blue binder');
    expect((await stores.collection.loadPrevious())!.cards).toEqual(owned(3).cards); // the Undo record is the final plan's
    await importer.undo();
    expect(await ionOwned()).toBe(3);
  });

  it('SPEC-015 AC 46 / COPY-105: copies that arrive after the decks were written and before the collection is: all of it is planned again, the deck is filled once', async () => {
    await stores.raw.collection.save(owned(1));
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    const save = stores.collection.save.bind(stores.collection);
    const saves = vi.spyOn(stores.collection, 'save').mockImplementationOnce(async (rec, opts) => {
      await arrive(2);
      return save(rec, opts);
    });
    const { hooks, notes } = asker('fill');
    expect(await importer.commit(importOf(3), 'add', hooks)).toEqual({ status: 'written' });
    expect(saves).toHaveBeenCalledTimes(2);
    expect(notes).toHaveLength(1); // the same moves: not asked again
    expect(await ionOwned()).toBe(5);
    expect(await jinxHas()).toBe(2);
  });

  it('SPEC-003 AC 93 / IMP-081 (e), COPY-105: a deck whose copies change just before the write keeps them; the step shows the new plan first', async () => {
    await stores.raw.collection.save(owned(1));
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    beforeWrite(async () => {
      const d = (await stores.raw.decks.get(JINX))!;
      await stores.raw.decks.put({ ...d, copies: { [ION]: { [P]: 1 } } }); // copies only: `updatedAt` stays
    });
    const { hooks, notes } = asker('fill', 'fill');
    expect(await importer.commit(importOf(3), 'add', hooks)).toEqual({ status: 'written' });
    expect(notes).toEqual([{}, { changed: true }]);
    expect(await ionOwned()).toBe(4);
    expect(await jinxHas()).toBe(2);
  });

  it('SPEC-003 AC 92 / IMP-049, IMP-080: when it changes before every write, nothing is saved and the usual error comes back', async () => {
    await stores.raw.collection.save(owned(1));
    let n = 1;
    const writes = beforeWrite(() => arrive(++n), Infinity);
    expect(await importer.commit(importOf(3), 'add')).toEqual({ status: 'error', message: COMMIT_TEXT.failed });
    expect(writes).toHaveBeenCalledTimes(3);
    expect(await ionOwned()).toBe(4); // the three that arrived, none of the import
    expect(await stores.collection.loadPrevious()).toBeNull();
    await flush();
    expect(snackText()).toBe('');
  });

  it('SPEC-003 AC 92 / IMP-080, IMP-081 (d), COPY-105: the same when the fill takes copies out of a folder: they stay in it, once, and folders that came in stay', async () => {
    await stores.raw.collection.save(owned(2));
    await stores.raw.folders.save(ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }));
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 3));
    let n = 0;
    const writes = beforeWrite(async () => {
      const f = (await stores.raw.folders.load())!;
      const id = `f_new00${++n}`;
      await stores.raw.folders.save({ ...f, folders: [...f.folders, { id, name: `New ${n}`, icon: 'binder', useForDecks: true, createdAt: LATER, updatedAt: LATER }] });
    }, Infinity);
    const { hooks, notes } = asker('fill', 'cancel');
    expect(await importer.commit(importOf(1), 'add', hooks)).toEqual({ status: 'cancelled' });
    expect(notes).toEqual([{}, { error: COMMIT_TEXT.failed }]);
    expect(writes).toHaveBeenCalledTimes(3);
    expect(await folderNames()).toEqual(['Main binder', 'Showcase', 'New 1', 'New 2', 'New 3']);
    expect((await stores.folders.load())!.placements).toEqual({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } });
    expect([await ionOwned(), await jinxHas()]).toEqual([2, 0]);
  });

  it('COPY-105: what is asked of the stores while an import is written comes after all of it, and nothing hangs', async () => {
    await stores.raw.collection.save(owned(1));
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    const save = stores.collection.save.bind(stores.collection);
    const later: string[] = [];
    let asked: Promise<unknown> = Promise.resolve();
    vi.spyOn(stores.collection, 'save').mockImplementationOnce(async (rec, opts) => {
      asked = Promise.all([
        stores.tags.save({ schemaVersion: 3, updatedAt: LATER, tags: [], assignments: {} }).then(() => later.push('tags')),
        Promise.all([stores.collection.load(), stores.decks.list()]).then(([c, d]) => later.push(`${c?.cards[ION]?.quantity} owned, ${d[0].copies?.[ION]?.[P]} in the deck`)),
      ]);
      await flush();
      expect(later).toEqual([]); // the deck is written, the collection isn't: nobody sees that
      return save(rec, opts);
    });
    expect(await importer.commit(importOf(1), 'add', asker('fill').hooks)).toEqual({ status: 'written' });
    await asked;
    expect(later.sort()).toEqual(['2 owned, 2 in the deck', 'tags']);
    expect((await stores.tags.load())!.updatedAt).toBe(LATER);
  });

  it('IMP-049, COPY-105: two Adds at the same time both arrive', async () => {
    await stores.raw.collection.save(owned(1));
    expect(await Promise.all([importer.commit(importOf(2), 'add'), importer.commit(importOf(3), 'add')])).toEqual([{ status: 'written' }, { status: 'written' }]);
    expect(await ionOwned()).toBe(6);
  });

  it('IMP-085 (f), COPY-105: "I own this deck" while another import and a folder change are being saved: all three arrive', async () => {
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    const input = (await copies.input(stores))!;
    const shown = ownDeckList(input, computePlaces(input), JINX);
    const gust: PreparedOk = { ...importOf(1), resolved: { ...importOf(1).resolved, cards: { gust: { quantity: 1, byPrinting: {} } } } };
    const f = (await stores.folders.load())!;
    const [own, other] = await Promise.all([
      importer.commitOwnDeck(JINX, shown),
      importer.commit(gust, 'add'),
      stores.folders.save({ ...f, updatedAt: LATER, folders: f.folders.map((x) => (x.id === MAIN_BINDER ? { ...x, name: 'Blue binder' } : x)) }),
    ]);
    expect([own, other]).toEqual([{ status: 'written' }, { status: 'written' }]);
    const cards = (await stores.collection.load())!.cards;
    expect([cards['gust']?.quantity, cards[ION]?.quantity]).toEqual([1, 2]);
    expect((await stores.decks.get(JINX))!.copies).toEqual({ [ION]: { u: 2 } });
    expect(await folderNames()).toContain('Blue binder');
  });

  it('SPEC-003 AC 96 / IMP-049, IMP-073: once everything is written the commit ends without waiting for the card data again', async () => {
    const save = stores.collection.save.bind(stores.collection);
    vi.spyOn(stores.collection, 'save').mockImplementationOnce(async (rec, opts) => {
      await save(rec, opts);
      hold = new Promise<void>(() => undefined); // never comes
    });
    expect(await importer.commit(importOf(1), 'add')).toEqual({ status: 'written' });
    await flush();
    expect(snackText()).toContain('Added 1 copy of 1 card.');
  });

  it('SPEC-003 AC 93 / IMP-081 (d): on the fill step that error shows on the step, and pressing again saves', async () => {
    await stores.raw.collection.save(owned(1));
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    let n = 1;
    beforeWrite(() => arrive(++n), 3);
    const { hooks, notes } = asker('fill', 'fill');
    expect(await importer.commit(importOf(3), 'add', hooks)).toEqual({ status: 'written' });
    expect(notes).toEqual([{}, { error: COMMIT_TEXT.failed }]);
    expect(await ionOwned()).toBe(7);
    expect(await jinxHas()).toBe(2);
  });

  it('SPEC-003 AC 97 / IMP-085 (f): "I own this deck" keeps a card that arrives just before its write and adds the deck once', async () => {
    await stores.decks.create(ionDeck(JINX, 'Jinx Aggro', 2));
    const input = (await copies.input(stores))!;
    const shown = ownDeckList(input, computePlaces(input), JINX);
    beforeWrite(() => stores.raw.collection.save({ ...owned(0, LATER), cards: { gust: { quantity: 1, byPrinting: {} } } }));
    expect(await importer.commitOwnDeck(JINX, shown)).toEqual({ status: 'written' });
    const cards = (await stores.collection.load())!.cards;
    expect([cards['gust']?.quantity, cards[ION]?.quantity]).toEqual([1, 2]);
    expect((await stores.decks.get(JINX))!.copies).toEqual({ [ION]: { u: 2 } });
  });
});

describe('A Replace never takes away copies its confirmation did not count (IMP-050)', () => {
  it('SPEC-003 AC 94 / IMP-049, IMP-050: copies that arrive just before the write bring the confirmation back; Cancel keeps them', async () => {
    await stores.raw.collection.save(owned(3));
    beforeWrite(() => arrive(5));
    const out = importer.commit(importOf(1), 'replace');
    await flush();
    press('Replace');
    await flush();
    await flush();
    expect(dialogText()).toContain('Replace your collection?');
    press('Cancel');
    expect(await out).toEqual({ status: 'cancelled' });
    expect(await ionOwned()).toBe(5);
  });

  it('SPEC-003 AC 94 / IMP-050, COPY-105: a folder renamed just before the write keeps its name and nothing is asked again', async () => {
    await stores.raw.collection.save(owned(3));
    beforeWrite(() => renameMainBinder('Blue binder'));
    const out = importer.commit(importOf(1), 'replace');
    await flush();
    press('Replace');
    expect(await out).toEqual({ status: 'written' });
    expect(await ionOwned()).toBe(1);
    expect(await folderNames()).toContain('Blue binder');
  });
});

describe('Undo never drops what changed meanwhile without asking (IMP-075 (a), COLL-058)', () => {
  beforeEach(async () => {
    await stores.raw.collection.save(owned(1));
    expect(await importer.commit(importOf(2), 'add')).toEqual({ status: 'written' });
  });

  it('SPEC-003 AC 95 / IMP-075 (a): copies that arrive while the card data loads: Undo asks first, and Cancel keeps them and the import', async () => {
    const writes = vi.spyOn(copies, 'writeWithCollection');
    const { done } = await whileCardDataLoads(() => importer.undo(), () => arrive(5));
    await flush();
    expect(dialogText()).toContain(UNDO_TEXT.changedSince);
    expect(writes).not.toHaveBeenCalled(); // read after the wait, so it is asked before any write
    press('Cancel');
    await done;
    expect(await ionOwned()).toBe(5);
  });

  it('SPEC-003 AC 95 / IMP-075 (a): copies that arrive just before its write: Undo asks first, and Cancel keeps them and the import', async () => {
    beforeWrite(() => arrive(5));
    const done = importer.undo();
    await flush();
    expect(dialogText()).toContain(UNDO_TEXT.changedSince);
    press('Cancel');
    await done;
    expect(await ionOwned()).toBe(5);
  });

  it('SPEC-003 AC 95 / IMP-075 (a): when it changes before every write, nothing is undone and the usual error shows', async () => {
    let n = 0;
    const writes = beforeWrite(() => renameMainBinder(`Binder ${++n}`), Infinity);
    await importer.undo();
    await flush();
    expect(writes).toHaveBeenCalledTimes(3);
    expect(await ionOwned()).toBe(3);
    expect(await folderNames()).toContain('Binder 3');
    expect(snackText()).toContain(UNDO_TEXT.failed);
  });
});
