import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { CardData, type CatalogResult } from '../cards/card-data';
import { type BrowserStores, createBrowserStores } from '../storage/browser-stores';
import { MemoryBackend } from '../storage/kv-backend';
import { provideTestStores } from '../storage/testing/test-stores';
import type { UserDeck } from '../../shared/storage/records';
import { ION_CATALOG, JINX, ionDeck, ownedIon } from '../../shared/deck-detail/copies-fixtures';
import { Copies, MIGRATION_NOTICE } from './copies.service';

/** SPEC-015 v0.8 COPY-094 (H-1421, bug 6 / copy row C21b): the one-time migration notice. */
let stores: BrowserStores;

async function setup(decks: UserDeck[]) {
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.parse('2026-12-13T12:00:00.000Z'), changed: () => undefined, readOnly: () => false });
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async () => ({ status: 'ok', catalog: ION_CATALOG }) as unknown as CatalogResult,
  };
  TestBed.configureTestingModule({
    providers: [{ provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideTestStores(stores), { provide: CardData, useValue: cardData }],
  });
  await stores.collection.save(ownedIon(4)); // the first add: a collection, no copiesMigratedAt yet
  for (const d of decks) await stores.decks.create(d);
  const open = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
  return { copies: TestBed.inject(Copies), open };
}

describe('SPEC-015 COPY-094 migration notice (H-1421)', () => {
  it('COPY-094: an account with no decks gets no notice after the first add, and the migration is still recorded', async () => {
    const { copies, open } = await setup([]);
    await copies.settle();
    expect(open).not.toHaveBeenCalled();
    expect((await stores.folders.load())?.copiesMigratedAt).toBeTruthy();
  });

  it('COPY-094: an account with decks gets "Decks now hold their own copies." once', async () => {
    const { copies, open } = await setup([ionDeck(JINX, 'Jinx Aggro', 1)]);
    await copies.settle();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls.at(-1)![0]).toBe('Decks now hold their own copies.');
    await copies.settle();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('COPY-094: the old wording is gone', () => {
    expect(MIGRATION_NOTICE).toBe('Decks now hold their own copies.');
    expect(MIGRATION_NOTICE).not.toContain('didn');
  });
});
