/**
 * SPEC-003 0.28.1 AC 74 and AC 77 (old records) through the real commit and Undo (IMP-083 (c), (f); H-1168). RJ
 * 2026-12-10: foil and promo tracked, "Not display for it yet"; Add adds, Replace sets, Undo restores: *default,
 * proposed*. Fixture F1; every line invented.
 */
import { Subject } from 'rxjs';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { STORAGE_KEYS } from '../storage/local-stores';
import { provideTestStores } from '../storage/testing/test-stores';
import { preparedFromList } from '../../shared/import/add-list';
import { parseCardText } from '../../shared/import/parse-card-list';
import { fixtureF1 } from '../../shared/import/testing/fixture-f1';
import type { StoredCollection } from '../../shared/storage/records';
import { computePlaces } from '../copies';
import { Copies } from '../copies/copies.service';
import { makeCatalog } from '../decks/engine-fixtures';
import { CollectionImport } from './collection-import';

let backend: MemoryBackend;
let stores: BrowserStores;

function setup(catalog = fixtureF1): CollectionImport {
  backend = new MemoryBackend();
  stores = createBrowserStores(backend, { now: () => Date.parse('2026-12-10T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
  const result = (): CatalogResult => ({ status: 'ok', catalog: catalog() });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async () => result(),
    loadSnapshotCatalog: async () => result(),
    reload: async (): Promise<CatalogResult> => ({ status: 'error' }),
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  return TestBed.inject(CollectionImport);
}

async function flush(): Promise<void> {
  const app = TestBed.inject(ApplicationRef);
  for (let i = 0; i < 4; i++) {
    app.tick();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const snackAction = () => document.querySelector('mat-snack-bar-container')?.querySelector<HTMLButtonElement>('button') ?? null;
const dialogButton = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')].find((b) => b.textContent?.trim() === label)!;

async function commit(importer: CollectionImport, text: string, mode: 'add' | 'replace'): Promise<void> {
  const p = await importer.prepare(parseCardText(text));
  if (p.status !== 'ok') throw new Error('prepare failed');
  const out = importer.commit(p, mode);
  if (mode === 'replace') {
    await flush();
    dialogButton('Replace').click();
  }
  expect(await out).toEqual({ status: 'written' });
  await flush();
}

const AC73 = ['2 Fury Rune OGN-007a', '1 Fury Rune OGN-007a-Foil', '1 OGN-169-p', '1 Gust OGN-169-p-Foil', '1 Gust', '1 Gust OGN-169-Foil-p'].join('\n');
const AC73_CARDS = {
  'fury rune': { quantity: 3, byPrinting: { 'OGN-007a/298': 3 }, marks: { 'OGN-007a/298': { f: 1 } } },
  gust: { quantity: 3, byPrinting: {}, marks: { u: { p: 1, fp: 1 } } },
};

describe('SPEC-003 0.28.1 AC 74: Add adds marks, Replace sets them, Undo restores them (IMP-083 (f))', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('AC 73 / AC 74: the AC 73 commit writes the marks; an Add of "1 Fury Rune OGN-007a-Foil" makes Fury Rune 4 with 2 foil', async () => {
    const importer = setup();
    await commit(importer, AC73, 'add');
    expect((await stores.collection.load())!.cards).toStrictEqual(AC73_CARDS);
    await commit(importer, '1 Fury Rune OGN-007a-Foil', 'add');
    expect((await stores.collection.load())!.cards['fury rune']).toStrictEqual({
      quantity: 4,
      byPrinting: { 'OGN-007a/298': 4 },
      marks: { 'OGN-007a/298': { f: 2 } },
    });
  });

  it('AC 74: Replace with "3 Fury Rune OGN-007a" leaves Fury Rune with no marks and no Gust; the notice\'s Undo restores both cards exactly, marks included', async () => {
    const importer = setup();
    await commit(importer, AC73, 'add');
    await commit(importer, '3 Fury Rune OGN-007a', 'replace');
    expect((await stores.collection.load())!.cards).toStrictEqual({ 'fury rune': { quantity: 3, byPrinting: { 'OGN-007a/298': 3 } } });
    snackAction()!.click();
    await flush();
    await flush();
    expect((await stores.collection.load())!.cards).toStrictEqual(AC73_CARDS);
  });
});

describe('SPEC-003 AC 82 / IMP-084 (c): a scan with promo copies commits marked (H-1971)', () => {
  it('SPEC-003 AC 82: OGN-055/298 x3 (1 unmarked, 1 promo, 1 promo foil) is written as byPrinting 3, marks p 1 and fp 1, all three in Card Inbox, with "Added 3 copies of 1 card."', async () => {
    const catalog = makeCatalog([{ name: 'Wielder of Water', extraPrintings: ['OGN-055/298'] }]);
    const { printingId, cardKey } = catalog.printings['OGN-055/298'];
    const importer = setup(() => catalog);
    const line = { printingId, cardKey, count: 1 };
    const prepared = preparedFromList([line, { ...line, promo: true }, { ...line, foil: true, promo: true }], catalog);
    expect(await importer.commit(prepared, 'add')).toEqual({ status: 'written' });
    await flush();
    expect((await stores.collection.load())!.cards).toStrictEqual({ [cardKey]: { quantity: 3, byPrinting: { 'OGN-055/298': 3 }, marks: { 'OGN-055/298': { p: 1, fp: 1 } } } });
    const places = computePlaces((await TestBed.inject(Copies).input(stores))!);
    expect(places.byCard[cardKey].rows.map((r) => [r.place.kind, r.copyKey, r.count, r.marks])).toEqual([['none', 'OGN-055/298', 3, { p: 1, fp: 1 }]]);
    expect(document.querySelector('mat-snack-bar-container')!.textContent).toContain('Added 3 copies of 1 card.');
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });
});

describe('SPEC-003 0.28.1 AC 77 / IMP-083 (c): a record written before v0.28 loads as all unmarked; nothing is migrated', () => {
  it('AC 77: an old record (no marks) loads unchanged, schemaVersion 1, and an Add of a marked line keeps the old cards as they were', async () => {
    const importer = setup();
    const old: StoredCollection = {
      schemaVersion: 1,
      updatedAt: '2026-11-01T00:00:00.000Z',
      catalogVersion: 'old',
      cards: { gust: { quantity: 2, byPrinting: { 'OGN-169/298': 1 } } },
    };
    backend.set(STORAGE_KEYS.collection, JSON.stringify(old));
    const raw = backend.get(STORAGE_KEYS.collection);
    expect(await stores.collection.load()).toStrictEqual(old);
    expect(backend.get(STORAGE_KEYS.collection)).toBe(raw); // reading rewrites nothing
    await commit(importer, '1 Fury Rune OGN-007a-Foil', 'add');
    const now = (await stores.collection.load())!;
    expect(now.schemaVersion).toBe(1);
    expect(now.cards['gust']).toStrictEqual({ quantity: 2, byPrinting: { 'OGN-169/298': 1 } });
  });
});
