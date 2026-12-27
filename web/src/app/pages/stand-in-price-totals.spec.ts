/**
 * SPEC-001 CARD-087 (d), SPEC-021 PRICE-063, PRICE-066 (H-1764): Riot gave Aphelios's stand-in id to Jarvan IV ($99). The
 * deck's and the wishlist's totals price the Aphelios copy at its own $5.00. Invented prices on the committed card data.
 */
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { routes } from '../app.routes';
import { CardData, type CatalogResult } from '../core/cards/card-data';
import { PRICE_ENV, PRICE_READER } from '../core/prices/price-notice';
import { type BrowserStores, createBrowserStores } from '../core/storage/browser-stores';
import { MemoryBackend } from '../core/storage/kv-backend';
import { provideTestStores } from '../core/storage/testing/test-stores';
import { SyncService } from '../core/sync/sync.service';
import { provideOpenGate } from '../core/sync/testing/open-gate';
import { withStandIns } from '../shared/cards/stand-ins';
import { APHELIOS, JARVAN, catalogWith, listDoc, riotPrinting } from '../shared/cards/testing/stand-in-fixtures';
import { KENNEN, ionDeck, ionFolders } from '../shared/deck-detail/copies-fixtures';

const ID = 'RAD-179*/167';
const T0 = '2026-12-25T10:00:00.000Z';
const catalog = withStandIns(catalogWith(riotPrinting(ID, JARVAN, 'RAD-176/167')), listDoc()).view;
const DOC = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: T0,
  syncedAt: T0,
  p: { [ID]: { id: 900099, n: 99 }, [`${ID}!${APHELIOS}`]: { id: 900037, f: 5 } },
  stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};

/** The page's text, with prices on and the saved data of `seed`. */
async function pageText(url: string, seed: (raw: BrowserStores['raw']) => Promise<void>): Promise<string> {
  const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  await stores.raw.collection.save({ schemaVersion: 1, updatedAt: T0, catalogVersion: 'test', cards: { [APHELIOS]: { quantity: 1, byPrinting: { [ID]: 1 } } } });
  await stores.raw.folders.save(ionFolders({})); // decks hold copies only in a migrated account (COPY-090)
  await seed(stores.raw);
  const load = async (): Promise<CatalogResult> => ({ status: 'ok', catalog });
  const kept = new Map<string, string>();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      {
        provide: CardData,
        useValue: { sourceChanged: new Subject<void>(), loadCatalog: load, reload: load, loadBans: async () => null, loadLegalityData: async () => null } satisfies Partial<CardData>,
      },
      provideOpenGate(),
      { provide: PRICE_READER, useValue: async () => DOC },
      { provide: PRICE_ENV, useValue: { now: () => Date.now(), storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } },
    ],
  });
  Object.assign(TestBed.inject(SyncService), { signedIn: signal(true), showPrices: signal(true) });
  const h = await RouterTestingHarness.create(url);
  for (let i = 0; i < 8; i++) {
    await h.fixture.whenStable();
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 5));
  }
  return (h.routeNativeElement?.textContent ?? '').replace(/\s+/g, ' ');
}

describe('Price totals when Riot gave a stand-in’s id to another card (H-1764)', () => {
  it('CARD-087 (d), PRICE-063: the deck total has the held copy at its own price', async () => {
    const deck = { ...ionDeck(KENNEN, 'Exalted', 1, { [APHELIOS]: { [ID]: 1 } }), main: [{ cardKey: APHELIOS, name: 'Aphelios, Exalted', qty: 1 }] };
    expect(await pageText(`/decks/${KENNEN}`, async (raw) => void (await raw.decks.put(deck)))).toContain('Deck total: $5.00');
  });

  it('CARD-087 (d), PRICE-066: the wishlist total has the entry at its own price', async () => {
    const entry = { id: 'w_000001', cardKey: APHELIOS, printingId: ID, anyPrinting: false, want: 2, fromDecks: {}, createdAt: T0, updatedAt: T0 };
    const text = await pageText('/wishlist', async (raw) => void (await raw.wishlist.save({ schemaVersion: 1, updatedAt: T0, entries: [entry] })));
    expect(text).toContain('Wishlist total: $10.00');
  });
});
