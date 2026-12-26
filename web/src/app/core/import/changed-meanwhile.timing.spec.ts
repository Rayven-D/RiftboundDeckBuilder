/**
 * SPEC-015 COPY-105, SPEC-003 IMP-049: a speed test of the check before an import's save, with 5,000 marked cards and 50 decks. Runs in
 * the `timing` configuration (`npm test` runs it after the unit tests); prints the time.
 */
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { ION, ION_CATALOG, JINX, MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import type { PreparedOk } from '../../shared/import/collection-commit';
import type { CopyCounts, StoredCollection } from '../../shared/storage/records';
import { CardData, type CatalogResult } from '../cards/card-data';
import { Copies } from '../copies/copies.service';
import { createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import { CollectionImport } from './collection-import';

const P = 'OGN-012';
const CARDS = 5000;
const DECKS = 50;

describe('The check before an import is saved, timing (COPY-105)', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  it('IMP-049, COPY-105: 5,000 cards with foil and promo marks and 50 decks: one import is written on the first try, and the check is fast', async () => {
    const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.parse('2026-12-26T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
    const cards: StoredCollection['cards'] = { [ION]: { quantity: 1, byPrinting: { [P]: 1 } } };
    const placed: CopyCounts = {};
    const placedMarks: Record<string, Record<string, { f: number }>> = {};
    for (let i = 0; i < CARDS; i++) {
      const [a, b] = [`P${i}-0`, `P${i}-1`];
      cards[`card ${i}`] = { quantity: 5, byPrinting: { [a]: 3, [b]: 2 }, marks: { [a]: { f: 1 }, [b]: { p: 1 } } };
      if (i % 2) {
        placed[`card ${i}`] = { [a]: 1 };
        placedMarks[`card ${i}`] = { [a]: { f: 1 } };
      }
    }
    await stores.raw.collection.save({ schemaVersion: 1, updatedAt: '2026-11-24T00:00:00.000Z', catalogVersion: 'test', cards });
    await stores.raw.folders.save({ ...ionFolders({ [MAIN_BINDER]: placed }), placementMarks: { [MAIN_BINDER]: placedMarks } });
    await stores.raw.decks.put(ionDeck(JINX, 'Jinx Aggro', 2));
    for (let d = 1; d < DECKS; d++) {
      const main = Array.from({ length: 40 }, (_, i) => ({ cardKey: `card ${d * 80 + i * 2}`, name: 'Fixture', qty: 1 }));
      const copies: CopyCounts = Object.fromEntries(main.map((c) => [c.cardKey, { [`P${c.cardKey.slice(5)}-0`]: 1 }]));
      await stores.raw.decks.put({ ...ionDeck(`00000000-0000-4000-8000-1${String(d).padStart(11, '0')}`, `Deck ${d}`, 1, copies), main });
    }
    const ok = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: ION_CATALOG });
    const cardData: Partial<CardData> = { sourceChanged: new Subject<void>(), loadCatalog: ok, loadSnapshotCatalog: ok, reload: ok };
    TestBed.configureTestingModule({
      providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
    });
    const copies = TestBed.inject(Copies);

    // The check alone: nothing to move, and the collection's save does nothing. The fastest of three runs (H-1714).
    const input = (await copies.input(stores))!;
    const times: number[] = [];
    for (let i = 0; i < 3; i++) {
      const t = performance.now();
      await copies.writeWithCollection(stores, input, { moves: [] }, async () => undefined);
      times.push(performance.now() - t);
    }
    const check = Math.min(...times);

    const importOne: PreparedOk = {
      status: 'ok',
      catalog: ION_CATALOG,
      resolved: { cards: { [ION]: { quantity: 1, byPrinting: { [P]: 1 } } }, copies: 1, cardCount: 1, leftOut: [], notes: [], toPick: [], catalogVersion: 'test' },
    };
    const writes = vi.spyOn(copies, 'writeWithCollection');
    const t = performance.now();
    expect(await TestBed.inject(CollectionImport).commit(importOne, 'add', { askFill: async () => 'fill' })).toEqual({ status: 'written' });
    console.log(`The check before an import's save, ${CARDS} cards and ${DECKS} decks: ${check.toFixed(0)} ms; the whole import: ${(performance.now() - t).toFixed(0)} ms`);
    expect(writes).toHaveBeenCalledTimes(1);
    expect((await stores.decks.get(JINX))!.copies).toEqual({ [ION]: { [P]: 2 } });
    expect(check).toBeLessThan(1000); // far above what it should take: a loaded CI machine
  });
});
