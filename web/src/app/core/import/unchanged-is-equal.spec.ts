/**
 * SPEC-003 IMP-049, SPEC-015 COPY-105: the check before an import's save. When nothing changed since the import was planned, what
 * is stored is always equal to what was read, whatever the records look like: the import is written on the first try.
 * Every case runs the real stores over what a browser could hold: once as an Add that fills a deck, once as a save that
 * moves a copy and unlocks a deck.
 */
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { TEST_DECK_IDS, TEST_MARKER_PREFIX } from '../../shared/collection/test-data';
import { ION, ION_CATALOG, JINX, KENNEN, MAIN_BINDER, ionDeck, ionFolders, lockedDecks } from '../../shared/deck-detail/copies-fixtures';
import type { PreparedOk } from '../../shared/import/collection-commit';
import { CardData, type CatalogResult } from '../cards/card-data';
import { NONE, deckPlace, folderPlace } from '../copies';
import { Copies } from '../copies/copies.service';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { STORAGE_KEYS } from '../storage/local-stores';
import { provideTestStores } from '../storage/testing/test-stores';
import { CollectionImport } from './collection-import';

const P = 'OGN-012';
const T = '2026-11-24T00:00:00.000Z';
const LATER = '2026-12-26T09:00:00.000Z';
const RIVEN = '00000000-0000-4000-8000-00000000000c';
const GONE = '00000000-0000-4000-8000-00000000000d';

type RecordName = 'collection' | 'tags' | 'folders' | 'locks';
type Json = Record<string, unknown>;
interface Case {
  readonly name: string;
  /** Records other than the usual ones; null = not stored. */
  readonly records?: Partial<Record<RecordName, unknown>>;
  readonly decks?: readonly object[];
  /** How a record's text is made. */
  readonly text?: (v: unknown) => string;
  readonly readOnly?: string;
  /** This deck was deleted and its Undo is still open. */
  readonly deleted?: string;
}

// 3 Ion Arc, 2 of them in Main binder; Jinx Aggro wants 4 and has none; Kennen Tempo is locked.
const collection = (card: Json = {}): Json => ({ schemaVersion: 1, updatedAt: T, catalogVersion: 'test', cards: { [ION]: { quantity: 3, byPrinting: { [P]: 3 }, ...card } } });
const folders = (more: Json = {}): Json => ({ ...ionFolders({ [MAIN_BINDER]: { [ION]: { [P]: 2 } } }), ...more });
const gustDeck = (id: string, name: string, more: Json = {}): Json => ({ ...ionDeck(id, name, 1), main: [{ cardKey: 'gust', name: 'Gust', qty: 1 }], ...more });
const jinx = (more: Json = {}): Json => ({ ...ionDeck(JINX, 'Jinx Aggro', 4), ...more });
const kennen = (more: Json = {}): Json => gustDeck(KENNEN, 'Kennen Tempo', more);
const without = (v: Json, key: string): Json => Object.fromEntries(Object.entries(v).filter(([k]) => k !== key));

/** The same value with the keys of every object the other way round. */
const reversed = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(reversed)
    : typeof v === 'object' && v !== null
      ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reversed(x)]))
      : v;

const MARKED: Partial<Case> = {
  records: {
    collection: collection({ marks: { [P]: { f: 1, p: 1 } } }),
    folders: folders({ placementMarks: { [MAIN_BINDER]: { [ION]: { [P]: { p: 1 } } } } }),
  },
  decks: [jinx(), kennen(), gustDeck(RIVEN, 'Riven Aggro', { copies: { gust: { u: 1 } }, copyMarks: { gust: { u: { f: 1 } } } })],
};
/** Marks on more copies than there are, or on a card that isn't there. */
const IMPOSSIBLE: Partial<Case> = {
  records: {
    collection: collection({ marks: { [P]: { f: 9 }, gone: { p: 1 } } }),
    folders: folders({ placementMarks: { [MAIN_BINDER]: { [ION]: { [P]: { p: 7 } }, gone: { u: { f: 1 } } } } }),
  },
  decks: [jinx(), kennen(), gustDeck(RIVEN, 'Riven Aggro', { copyMarks: { gust: { u: { f: 1 } } } })],
};
const OLD_TAGS = {
  schemaVersion: 2,
  updatedAt: T,
  tags: [{ id: '6a1f0c1e-0000-4000-8000-000000000001', label: 'Trade', key: 'trade', colour: null, excludeFromDecks: false, createdAt: T }],
  assignments: { gust: ['6a1f0c1e-0000-4000-8000-000000000001'] },
};

const CASES: readonly Case[] = [
  { name: 'the usual records' },
  { name: 'foil and promo marks', ...MARKED },
  { name: 'foil and promo marks, every key the other way round', ...MARKED, text: (v) => JSON.stringify(reversed(v)) },
  { name: 'spaces and line breaks in the stored text', text: (v) => JSON.stringify(v, null, 2) },
  { name: 'marks that can’t be true', ...IMPOSSIBLE },
  { name: 'marks that can’t be true in a deck this device may not write', ...IMPOSSIBLE, readOnly: `deck:${RIVEN}` },
  { name: 'empty marks', records: { collection: collection({ marks: {} }), folders: folders({ placementMarks: {} }) }, decks: [jinx({ copyMarks: {} }), kennen()] },
  { name: 'nothing stored but the decks', records: { collection: null, folders: null, locks: null } },
  { name: 'an empty collection, no folders and no locks', records: { collection: { ...collection(), cards: {} }, folders: ionFolders({}), locks: lockedDecks() } },
  { name: 'folders from before the copies migration', records: { folders: folders({ copiesMigratedAt: null }) } },
  { name: 'decks without a format, or with an unknown one', decks: [without(jinx(), 'format'), kennen({ format: 'old' })] },
  { name: 'tags of the old version, with long ids', records: { tags: OLD_TAGS } },
  { name: 'locks of version 1', records: { locks: { schemaVersion: 1, updatedAt: T, locks: [{ deckId: KENNEN, lockedAt: T }] } } },
  { name: 'locks of version 2, one per card name', records: { locks: { schemaVersion: 2, updatedAt: T, locks: [{ deckId: KENNEN, cardKey: 'gust', lockedAt: T }, { deckId: GONE, cardKey: 'gust', lockedAt: T }] } } },
  { name: 'a lock whose deck is gone', records: { locks: lockedDecks(GONE, KENNEN) } },
  { name: 'a deleted deck whose Undo is still open', decks: [jinx(), kennen(), gustDeck(RIVEN, 'Riven Aggro')], deleted: RIVEN },
];

let backend: MemoryBackend;
let stores: BrowserStores;
let copies: Copies;
let importer: CollectionImport;

async function setup(c: Case): Promise<void> {
  const text = c.text ?? ((v: unknown) => JSON.stringify(v));
  backend = new MemoryBackend();
  const records: Partial<Record<RecordName, unknown>> = { collection: collection(), folders: folders(), locks: lockedDecks(KENNEN), ...c.records };
  for (const [name, v] of Object.entries(records)) if (v) backend.set(STORAGE_KEYS[name as RecordName], text(v));
  for (const d of c.decks ?? [jinx(), kennen()]) backend.set(`${STORAGE_KEYS.deckPrefix}${(d as { id: string }).id}`, text(d));
  stores = createBrowserStores(backend, { now: () => Date.parse('2026-12-26T12:00:00.000Z'), changed: () => undefined, readOnly: (area) => area === c.readOnly });
  const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: ION_CATALOG });
  const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: ok, loadSnapshotCatalog: ok, reload: ok };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  importer = TestBed.inject(CollectionImport);
  copies = TestBed.inject(Copies);
  if (c.deleted) copies.holdDeleted((await stores.decks.delete(c.deleted))!);
}

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 6; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}
afterEach(() => {
  TestBed.inject(MatSnackBar).dismiss();
  document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
});

const importOne: PreparedOk = {
  status: 'ok',
  catalog: ION_CATALOG,
  resolved: { cards: { [ION]: { quantity: 1, byPrinting: { [P]: 1 } } }, copies: 1, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
};
const ionOwned = async () => (await stores.collection.load())?.cards[ION]?.quantity ?? 0;
const jinxHas = async () => (await stores.decks.get(JINX))?.copies?.[ION]?.[P] ?? 0;

describe('Unchanged always means equal (IMP-049, COPY-105)', () => {
  for (const c of CASES) {
    it(`IMP-049, COPY-105 ${c.name}: an Add that fills a deck is written on the first try`, async () => {
      await setup(c);
      const before = await ionOwned();
      const writes = vi.spyOn(copies, 'writeWithCollection');
      expect(await importer.commit(importOne, 'add', { askFill: async () => 'fill' })).toEqual({ status: 'written' });
      expect(writes).toHaveBeenCalledTimes(1);
      expect([await ionOwned(), await jinxHas()]).toEqual([before + 1, before + 1]);
    });

    it(`COPY-105 ${c.name}: a save that moves a copy and unlocks a deck is written`, async () => {
      await setup(c);
      const input = (await copies.input(stores))!;
      const before = await stores.collection.load();
      const owned = before?.cards[ION]?.quantity ?? 0;
      const after = { ...input.collection, updatedAt: LATER, cards: { ...input.collection.cards, [ION]: { quantity: owned + 1, byPrinting: { [P]: owned + 1 } } } };
      const from = input.folders.placements[MAIN_BINDER] ? folderPlace(MAIN_BINDER) : NONE;
      await copies.writeWithCollection(stores, input, { moves: [{ cardKey: ION, copyKey: P, count: 1, from, to: deckPlace(JINX) }], unlock: [KENNEN] }, (queue) =>
        stores.collection.save(after, { expected: before, queue }),
      );
      expect([await ionOwned(), await jinxHas()]).toEqual([owned + 1, 1]);
      expect((await stores.locks.load())?.locks.map((l) => l.deckId) ?? []).not.toContain(KENNEN);
    });
  }

  it('COPY-105: a field that is missing and one that is undefined are the same', async () => {
    await setup(CASES[0]);
    const read = (await copies.input(stores))!;
    const ion = read.collection.cards[ION];
    const input = {
      ...read,
      collection: { ...read.collection, cards: { ...read.collection.cards, [ION]: { ...ion, marks: undefined } } },
      folders: { ...read.folders, placementMarks: undefined },
      decks: read.decks.map((d) => ({ ...d, copies: undefined, copyMarks: undefined, copiesUpdatedAt: undefined })),
    };
    const save = vi.fn(async () => undefined);
    await copies.writeWithCollection(stores, input, { moves: [] }, save);
    expect(save).toHaveBeenCalledOnce();
    await stores.collection.save({ ...read.collection, updatedAt: LATER }, { expected: input.collection });
    expect((await stores.collection.load())!.updatedAt).toBe(LATER);
  });

  for (const c of CASES.filter((x) => x.records && 'collection' in x.records)) {
    it(`IMP-049, COPY-026 ${c.name}, and folders that can't be read: the collection alone is saved on the first try`, async () => {
      await setup({ ...c, records: { ...c.records, folders: null } });
      backend.set(STORAGE_KEYS.folders, '{not json');
      const before = await ionOwned();
      const saves = vi.spyOn(stores.collection, 'save');
      expect(await importer.commit(importOne, 'add')).toEqual({ status: 'written' });
      expect(saves).toHaveBeenCalledTimes(1);
      expect(await ionOwned()).toBe(before + 1);
    });
  }

  it('IMP-050, TEST-033, COPY-105: a Replace while there are test decks is written on the first try, and they go', async () => {
    const [test] = TEST_DECK_IDS;
    await setup({
      name: 'test decks',
      records: { folders: ionFolders({}), locks: lockedDecks(test, KENNEN) },
      decks: [gustDeck(test, 'Generated deck', { catalogVersion: `${TEST_MARKER_PREFIX}30` }), jinx(), kennen()],
    });
    const writes = vi.spyOn(copies, 'writeWithCollection');
    const out = importer.commit(importOne, 'replace');
    await flush();
    Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button'))
      .find((b) => b.textContent?.trim() === 'Replace')!
      .click();
    expect(await out).toEqual({ status: 'written' });
    expect(writes).toHaveBeenCalledTimes(1);
    expect(await ionOwned()).toBe(1);
    expect((await stores.decks.list()).map((d) => d.id).sort()).toEqual([JINX, KENNEN]);
    expect((await stores.locks.load())!.locks.map((l) => l.deckId)).toEqual([KENNEN]);
  });
});
