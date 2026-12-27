/** Tests only: the rendered Collection page with Ion Arc copies, for the Foil copies and Promo copies controls (H-1765). */
import { type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { Subject } from 'rxjs';
import { routes } from '../../../app.routes';
import { CardData, type CatalogResult } from '../../../core/cards/card-data';
import type { CollectionCatalogView } from '../../../core/decks/types';
import { PRICE_ENV, PRICE_READER } from '../../../core/prices/price-notice';
import { createBrowserStores } from '../../../core/storage/browser-stores';
import { MemoryBackend } from '../../../core/storage/kv-backend';
import { provideTestStores } from '../../../core/storage/testing/test-stores';
import { SyncService } from '../../../core/sync/sync.service';
import { provideOpenGate } from '../../../core/sync/testing/open-gate';
import { ION, ION_CATALOG, ionFolders } from '../../../shared/deck-detail/copies-fixtures';
import type { CollectionCard, StoredFolders, StoredWishlist, UserDeck } from '../../../shared/storage/records';

export const P = 'OGN-012';
export const ALT = 'OGN-012a';

/** Ion Arc: OGN-012 (base; $0.40, Foil $1.10) and OGN-012a (alt-art; Foil $2.50 only). */
const CATALOG: CollectionCatalogView = {
  ...ION_CATALOG,
  printings: { ...ION_CATALOG.printings, [ALT]: { ...ION_CATALOG.printings[ALT], variant: { kind: 'alt-art', label: 'Alt Art', evidence: null } } },
};
const DOC: TcgPriceDoc = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  p: { [P]: { id: 900012, n: 0.4, f: 1.1 }, [ALT]: { id: 900013, f: 2.5 } },
  stats: { linked: 2, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};

interface MarkPage {
  /** The Ion Arc copies. */
  card: CollectionCard;
  /** Other cards, with the catalog's extra cards and printings they need. */
  cards?: Record<string, CollectionCard>;
  catalog?: Pick<CollectionCatalogView, 'cards' | 'printings'>;
  url?: string;
  folders?: StoredFolders;
  foldersUnreadable?: boolean;
  decks?: UserDeck[];
  wishlist?: StoredWishlist;
  /** A signed-in user with "Show TCGplayer prices" on (default) or off; absent = signed out. */
  signedIn?: { showPrices: boolean };
  providers?: Provider[];
}

export async function markPage(o: MarkPage) {
  const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  await stores.raw.collection.save({ schemaVersion: 1, updatedAt: '2026-11-20T10:00:00.000Z', catalogVersion: 'test', cards: { [ION]: o.card, ...o.cards } });
  await stores.raw.folders.save(o.folders ?? ionFolders({}));
  for (const d of o.decks ?? []) await stores.raw.decks.put(d);
  if (o.wishlist) await stores.raw.wishlist.save(o.wishlist);
  if (o.foldersUnreadable) stores.folders.load = () => Promise.reject(new Error('unreadable'));
  const whole = { ...CATALOG, cards: { ...CATALOG.cards, ...o.catalog?.cards }, printings: { ...CATALOG.printings, ...o.catalog?.printings } };
  const catalog = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: whole }) as CatalogResult;
  const kept = new Map<string, string>();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: { sourceChanged: new Subject<void>(), loadCatalog: catalog, loadSnapshotCatalog: catalog, reload: catalog, loadBans: async () => null } satisfies Partial<CardData> },
      provideOpenGate(),
      { provide: PRICE_READER, useValue: async () => DOC },
      { provide: PRICE_ENV, useValue: { now: () => Date.now(), storage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } },
      ...(o.providers ?? []),
    ],
  });
  // Set both ways: the open gate alone counts as signed in.
  Object.assign(TestBed.inject(SyncService), o.signedIn ? { signedIn: signal(true), showPrices: signal(o.signedIn.showPrices) } : { signedIn: signal(false) });
  const h = await RouterTestingHarness.create(o.url ?? '/collection');
  const settle = async () => {
    for (let i = 0; i < 8; i++) {
      await h.fixture.whenStable();
      h.fixture.detectChanges();
      await new Promise((r) => setTimeout(r, 5)); // past the frame in which the page reads its data again
    }
  };
  await settle();
  const q = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(`mat-dialog-container ${s}`);
  return {
    stores,
    settle,
    q,
    page: () => h.routeNativeElement!,
    tiles: () => [...h.routeNativeElement!.querySelectorAll<HTMLElement>('[data-entry]')].map((t) => t.dataset['entry']!),
    open: async (entryId: string) => {
      h.routeNativeElement!.querySelector<HTMLElement>(`[data-entry="${entryId}"]`)!.click();
      await settle();
    },
    close: async () => {
      q('button[aria-label="Close"]')!.click();
      await settle();
    },
    press: (mark: 'foil' | 'promo', step: 1 | -1) => q(`.${mark}-${step > 0 ? 'more' : 'fewer'}`)!.click(),
    type: (mark: 'foil' | 'promo', text: string) => {
      const box = q<HTMLInputElement>(`.${mark}-box`)!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    },
    /** "1 of 3", or null where the row is hidden. */
    reads: (mark: 'foil' | 'promo') => (q(`.${mark}-row`) ? `${q<HTMLInputElement>(`.${mark}-box`)!.value} ${q(`.${mark}-of`)!.textContent!.trim()}` : null),
    heading: () => (q('p.printing')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    marks: async () => (await stores.collection.load())!.cards[ION].marks,
  };
}

/** After each test: the overlays a test left open. */
export const clearOverlays = () => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
