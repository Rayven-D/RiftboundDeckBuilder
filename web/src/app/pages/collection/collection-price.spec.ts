/**
 * H-1733: Collection price sorts, price range filter and the price on tiles (SPEC-007 COLL-141, COLL-142, ACs 98 to 102;
 * SPEC-021 PRICE-130, PRICE-131, ACs 11, 31, 37) on the rendered page. jsdom has no layout and a range input takes no
 * keys, so sizes, dragging, arrow keys and the new tab are in e2e/collection-price-h1733.e2e.ts; the pure rules are in
 * shared/collection/price-filter.spec.ts.
 */
import { Location } from '@angular/common';
import { BreakpointObserver } from '@angular/cdk/layout';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import type { TcgPriceDoc } from '@shared/tcg-prices';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import type { CollectionCatalogView, PlayableCard, Printing } from '../../core/decks/types';
import { PRICE_ENV, PRICE_READER } from '../../core/prices/price-notice';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { SyncService } from '../../core/sync/sync.service';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { ION_CATALOG, JINX, MAIN_BINDER, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { noMatchState, pressNoMatch } from '../../shared/search/testing/no-match';
import type { StoredCollection } from '../../shared/storage/records';

const RUSH = 'lightning rush';
const TOKEN = 'baron pit';
const ion = ION_CATALOG.cards['ion arc'] as PlayableCard;

function other(cardKey: string, name: string, id: string, setCode: string, number: string): [PlayableCard, Printing] {
  const printing = {
    ...ION_CATALOG.printings['OGN-012'],
    printingId: id,
    cardKey,
    setCode,
    collectorNumber: number,
    publicCode: id,
  } as Printing;
  return [{ ...ion, cardKey, name, printingIds: [id], defaultPrintingId: id }, printing];
}
const [rushCard, rushPrinting] = other(RUSH, 'Lightning Rush', 'OGN-030', 'OGN', '30');
const [tokenCard, tokenPrinting] = other(TOKEN, 'Baron Pit', 'UNL-T01', 'UNL', 'T01');

const CATALOG: CollectionCatalogView = {
  ...ION_CATALOG,
  cards: { ...ION_CATALOG.cards, [RUSH]: rushCard, [TOKEN]: tokenCard },
  printings: { ...ION_CATALOG.printings, 'OGN-030': rushPrinting, 'UNL-T01': tokenPrinting },
};

const DOC: TcgPriceDoc = {
  schemaVersion: 1,
  enabled: true,
  source: 'tcgcsv',
  categoryId: 89,
  currency: 'USD',
  buildAt: '2026-12-14T20:06:31+0000',
  syncedAt: '2026-12-14T21:00:00.000Z',
  p: {
    'OGN-012': { id: 900012, n: 0.4, f: 1.1 },
    'OGN-012a': { id: 900013, f: 2.5 },
    'OGN-030': { id: 900030, n: 5.57 },
  },
  stats: { linked: 3, nameMismatch: [], noMatch: [], unlinkedProducts: 0, requests: 1 },
};

/** The spec's example data for ACs 98 to 102: 12 copies of 3 cards, 5 tiles, all in Card Inbox. */
function collection(marks: Record<string, { f?: number; p?: number }> = { 'OGN-012': { f: 1 } }): StoredCollection {
  return {
    schemaVersion: 1,
    updatedAt: '2026-11-20T10:00:00.000Z',
    catalogVersion: 'test',
    cards: {
      'ion arc': { quantity: 6, byPrinting: { 'OGN-012': 5, 'OGN-012a': 1 }, marks },
      [RUSH]: { quantity: 2, byPrinting: { 'OGN-030': 2 } },
      [TOKEN]: { quantity: 4, byPrinting: { 'UNL-T01': 4 } },
    },
  };
}

const BASE = 'p:OGN-012';
const FOIL = 'p:OGN-012~f';
const ALT = 'p:OGN-012a';
const RUSH_T = 'p:OGN-030';
const TOKEN_T = 'p:UNL-T01';
const SET_ORDER = [BASE, FOIL, ALT, RUSH_T, TOKEN_T];
const ASC = [BASE, FOIL, ALT, RUSH_T, TOKEN_T];
const DESC = [RUSH_T, ALT, FOIL, BASE, TOKEN_T];

interface Setup {
  /** The price document read (default: the fixture); null = none. */
  doc?: unknown;
  /** The account's "Show TCGplayer prices" switch; setting it makes the user signed in. */
  showPrices?: ReturnType<typeof signal<boolean>>;
  phone?: boolean;
  desktop?: boolean;
  stored?: StoredCollection;
  /** One copy each of OGN-012a and OGN-030 in "Main binder", two OGN-012 in a deck; the rest in Card Inbox. */
  places?: boolean;
  /** Keep the stores of the last setup: a reload. */
  reload?: boolean;
}

let backend: MemoryBackend;
let stores: BrowserStores;
let reads: ReturnType<typeof vi.fn<() => Promise<unknown>>>;

async function setup(url: string, s: Setup = {}): Promise<RouterTestingHarness> {
  if (!s.reload) {
    backend = new MemoryBackend();
    stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
    await stores.raw.collection.save(s.stored ?? collection());
    if (s.places) {
      await stores.raw.folders.save(ionFolders({ [MAIN_BINDER]: { 'ion arc': { 'OGN-012a': 1 }, [RUSH]: { 'OGN-030': 1 } } }));
      await stores.raw.decks.put(ionDeck(JINX, 'Jinx Aggro', 2, { 'ion arc': { 'OGN-012': 2 } }));
    }
  }
  const doc = s.doc === undefined ? DOC : s.doc;
  reads = vi.fn(async () => doc);
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: CATALOG }) as CatalogResult,
    loadSnapshotCatalog: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: CATALOG }) as CatalogResult,
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: CATALOG }) as CatalogResult,
    loadBans: async () => null,
  };
  const map = new Map<string, string>();
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
      provideOpenGate(),
      { provide: PRICE_READER, useValue: reads },
      {
        provide: PRICE_ENV,
        useValue: {
          now: () => Date.now(),
          storage: { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) },
        },
      },
      ...(s.phone || s.desktop
        ? [
            {
              provide: BreakpointObserver,
              useValue: {
                observe: (q: string) => of({ matches: q.includes(s.phone ? 'max-width' : 'min-width'), breakpoints: {} }),
                isMatched: (q: string) => q.includes(s.phone ? 'max-width' : 'min-width'),
              },
            },
          ]
        : []),
    ],
  });
  if (s.showPrices) {
    Object.assign(TestBed.inject(SyncService), { signedIn: signal(true), showPrices: s.showPrices });
  }
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return harness;
}

async function settle(h: RouterTestingHarness) {
  for (let i = 0; i < 5; i++) {
    await h.fixture.whenStable();
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const q = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const order = (h: RouterTestingHarness) =>
  Array.from(el(h).querySelectorAll<HTMLElement>('[data-entry]')).map((t) => t.dataset['entry']!);
const tile = (h: RouterTestingHarness, id: string) => el(h).querySelector<HTMLButtonElement>(`[data-entry="${id}"]`)!;
const chip = (h: RouterTestingHarness, id: string) =>
  tile(h, id).closest('app-collection-tile')!.querySelector<HTMLElement>('app-price-chip .chip');
const countLine = (h: RouterTestingHarness) => el(h).querySelector('#count-line')!.textContent!.trim();
const filterChips = (h: RouterTestingHarness) =>
  Array.from(el(h).querySelectorAll<HTMLButtonElement>('.row--chips .chip')).map((c) => c.getAttribute('aria-label')!);
const url = () => TestBed.inject(Location).path();
const priceButton = (h: RouterTestingHarness) => el(h).querySelector<HTMLButtonElement>('.price-button');

/** Opens the Sort menu: Material listens on the trigger inside `mat-select`, not on the element itself. */
async function openSort(h: RouterTestingHarness) {
  el(h).querySelector<HTMLElement>('.sort-select .mat-mdc-select-trigger')!.click();
  await settle(h);
}

async function sortBy(h: RouterTestingHarness, label: string) {
  await openSort(h);
  Array.from(document.querySelectorAll<HTMLElement>('mat-option'))
    .find((o) => o.textContent?.trim() === label)!
    .click();
  await settle(h);
}

async function openPanel(h: RouterTestingHarness) {
  priceButton(h)!.click();
  await settle(h);
}

/** Moves a handle of the open panel (or sheet) to stop `index` and releases it. */
async function move(h: RouterTestingHarness, handle: 'low' | 'high', index: number) {
  const input = q<HTMLInputElement>(`app-price-filter input[data-handle="${handle}"]`);
  input.value = String(index);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await settle(h);
}

/** $1.00 is stop 4, $5.00 stop 6. */
async function range1to5(h: RouterTestingHarness) {
  await move(h, 'low', 4);
  await move(h, 'high', 6);
}

afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

describe('CollectionPage price sorts (H-1733, COLL-141)', () => {
  it('COLL-141 SPEC-007 AC 98: Sort lists Set & number, Name, Copies and the two price sorts', async () => {
    const h = await setup('/collection');
    await openSort(h);
    expect(Array.from(document.querySelectorAll('mat-option')).map((o) => o.textContent?.trim())).toEqual([
      'Set & number',
      'Name',
      'Copies',
      'Price: low to high',
      'Price: high to low',
    ]);
  });

  it('COLL-141 SPEC-007 AC 98 / PRICE-130: both price orders by one copy’s price, the token last, the sort in the URL', async () => {
    const h = await setup('/collection');
    await sortBy(h, 'Price: low to high');
    expect(order(h)).toEqual(ASC);
    expect(chip(h, BASE)!.textContent).toContain('$0.40');
    expect(chip(h, FOIL)!.textContent).toContain('$1.10');
    expect(chip(h, ALT)!.textContent).toContain('$2.50');
    expect(chip(h, RUSH_T)!.textContent).toContain('$5.57');
    expect(chip(h, TOKEN_T)!.textContent).toContain('No Price Info');
    expect(url()).toBe('/collection?sort=price-asc');
    await sortBy(h, 'Price: high to low');
    expect(order(h)).toEqual(DESC);
    expect(url()).toBe('/collection?sort=price-desc');
    expect(reads).toHaveBeenCalledTimes(1); // PRICE-112: sorting reads nothing more
  });

  it('COLL-141 SPEC-007 AC 98: a PROMO tile at the same $0.40 directly follows the unmarked tile in both orders', async () => {
    const h = await setup('/collection?sort=price-asc', { stored: collection({ 'OGN-012': { f: 1, p: 1 } }) });
    const promo = order(h).find((id) => id.startsWith(BASE + '~p'))!;
    expect(order(h).indexOf(promo)).toBe(order(h).indexOf(BASE) + 1);
    await sortBy(h, 'Price: high to low');
    expect(order(h).indexOf(promo)).toBe(order(h).indexOf(BASE) + 1);
  });

  it('COLL-141 SPEC-007 AC 98: “Name” shows no price on any tile; SPEC-021 AC 31: no amount in the other sorts', async () => {
    const h = await setup('/collection');
    for (const sort of ['Set & number', 'Name', 'Copies']) {
      await sortBy(h, sort);
      expect(el(h).querySelector('app-collection-tile app-price-chip'), sort).toBeNull();
      const grid = el(h).querySelector('.grid-host')!;
      expect(grid.textContent).not.toContain('$');
      expect(grid.textContent).not.toContain('No Price Info');
      expect(el(h).querySelector('a[href*="tcgplayer.com"]')).toBeNull();
    }
  });

  it('COLL-141 SPEC-007 AC 98: amount chips are links and the tile name has no price; the token’s chip is no link and its name ends “, no price info”', async () => {
    const h = await setup('/collection?sort=price-asc');
    for (const id of [BASE, FOIL, ALT, RUSH_T]) {
      expect(chip(h, id)!.tagName).toBe('A');
      expect(tile(h, id).getAttribute('aria-label')).not.toMatch(/\$|price/);
    }
    expect(chip(h, TOKEN_T)!.tagName).not.toBe('A');
    expect(chip(h, TOKEN_T)!.closest('app-price-chip')!.getAttribute('aria-hidden')).toBe('true');
    expect(tile(h, TOKEN_T).getAttribute('aria-label')).toMatch(/, no price info$/);
  });

  it('SPEC-021 AC 11 / PRICE-131: the tile chip is a sibling of the button, to the product page, in a new tab, with the dialog chip’s name', async () => {
    const h = await setup('/collection?sort=price-asc');
    const a = chip(h, FOIL) as HTMLAnchorElement;
    expect(a.getAttribute('href')).toBe('https://www.tcgplayer.com/product/900012');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
    expect(a.getAttribute('rel')).toContain('noreferrer');
    expect(a.getAttribute('aria-label')).toBe('Ion Arc, OGN-012, foil: $1.10 on TCGplayer, opens in a new tab');
    expect(a.closest('button')).toBeNull();
    for (const link of el(h).querySelectorAll('a[href*="tcgplayer.com"]')) expect(link.closest('app-price-chip')).not.toBeNull();
    const name = a.getAttribute('aria-label');
    tile(h, FOIL).click();
    await settle(h);
    const inDialog = q('mat-dialog-container app-price-chip a');
    expect(inDialog.getAttribute('aria-label')).toBe(name);
  });

  it('PRICE-131 SPEC-021 AC 37: pressing the chip opens no card dialog, pressing its tile does', async () => {
    const h = await setup('/collection?sort=price-asc');
    const a = chip(h, BASE)!;
    a.addEventListener('click', (e) => e.preventDefault()); // jsdom cannot open the new tab
    a.click();
    await settle(h);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    tile(h, BASE).click();
    await settle(h);
    expect(document.querySelector('mat-dialog-container')).not.toBeNull();
  });

  it('PRICE-131 SPEC-021 AC 37: one extra Tab stop, the current tile’s chip; an arrow key on the chip moves to the next tile', async () => {
    const h = await setup('/collection?sort=price-asc');
    const stops = () => order(h).map((id) => chip(h, id)!.getAttribute('tabindex'));
    expect(stops().slice(0, 4)).toEqual([null, '-1', '-1', '-1']);
    const a = chip(h, BASE)!;
    a.focus();
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle(h);
    expect(document.activeElement).toBe(tile(h, FOIL));
    expect(stops().slice(0, 2)).toEqual(['-1', null]);
  });

  it('COLL-141 SPEC-007 AC 98 / SPEC-021 AC 37: in Select mode no chip is a link or focusable, the tile name ends “, price $0.40”', async () => {
    const h = await setup('/collection?sort=price-asc');
    el(h).querySelector<HTMLButtonElement>('.select-button')!.click();
    await settle(h);
    expect(el(h).querySelector('app-collection-tile a')).toBeNull();
    expect(el(h).querySelector('app-collection-tile app-price-chip [tabindex]')).toBeNull();
    expect(chip(h, BASE)!.textContent).toContain('$0.40');
    expect(tile(h, BASE).getAttribute('aria-label')).toMatch(/, price \$0\.40$/);
    expect(tile(h, TOKEN_T).getAttribute('aria-label')).toMatch(/, no price info$/);
    expect(el(h).querySelector('.tile-price--plain')).not.toBeNull(); // a press on it is a press on the tile
    tile(h, BASE).click();
    await settle(h);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(tile(h, BASE).getAttribute('aria-checked')).toBe('true');
  });

  it('PRICE-130 SPEC-021 AC 37: copies with no printing take the default printing’s price; a foil with no Foil price the non-foil one', async () => {
    const stored = collection({ 'OGN-030': { f: 1 } });
    stored.cards['ion arc'] = { quantity: 5, byPrinting: { 'OGN-012': 3 }, marks: { 'OGN-012': { f: 1 } } };
    stored.cards[RUSH] = { quantity: 1, byPrinting: { 'OGN-030': 1 }, marks: { 'OGN-030': { f: 1 } } };
    const h = await setup('/collection?sort=price-asc', { stored });
    const u = order(h).find((id) => !id.startsWith('p:'))!;
    expect(chip(h, u)!.textContent).toContain('$0.40');
    expect(chip(h, 'p:OGN-030~f')!.textContent).toContain('$5.57');
  });

  it.each([
    ['Card Inbox', 'none'],
    ['a folder', MAIN_BINDER],
    ['In decks', 'decks'],
  ])('COLL-141 SPEC-007 AC 98: in %s the price order and the chips hold', async (_, place) => {
    const h = await setup(`/collection?in=${place}&sort=price-desc`, { places: true });
    const shown = order(h);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown).toEqual(DESC.filter((id) => shown.includes(id)));
    for (const id of shown) expect(chip(h, id), id).not.toBeNull();
    if (place === MAIN_BINDER) expect(shown).toEqual([RUSH_T, ALT]);
  });

  it('COLL-141 SPEC-007 AC 98: Next in the card dialog follows the price order', async () => {
    const h = await setup('/collection?sort=price-desc');
    tile(h, RUSH_T).click();
    await settle(h);
    expect(q('mat-dialog-container').textContent).toContain('Lightning Rush');
    q('mat-dialog-container [aria-label="Next card"]').click();
    await settle(h);
    expect(q('mat-dialog-container').textContent).toContain('OGN-012a');
  });
});

describe('CollectionPage: a search that matches nothing in a place (SEARCH-052, COPY-017, H-2130)', () => {
  it.each([
    ['Card Inbox', 'none'],
    ['a folder', MAIN_BINDER],
    ['In decks', 'decks'],
  ])('H-2130 SEARCH-052 (b): in %s only text reads "No cards match …" with Clear search, which brings the cards back; a filter as well keeps Clear all', async (_, place) => {
    const h = await setup(`/collection?in=${place}&q=zzzz&rules=1`, { places: true });
    expect(noMatchState(el(h))).toEqual({ heading: 'No cards match “zzzz”.', buttons: ['Clear search', 'Search Master collection'] });
    pressNoMatch(el(h), 'Clear search');
    await settle(h);
    expect(order(h).length).toBeGreaterThan(0);
    expect(el(h).querySelector('app-empty-state')).toBeNull();
    expect(url()).toContain(`in=${place}`);
    expect(url()).not.toContain('q=');

    TestBed.resetTestingModule();
    const filtered = await setup(`/collection?in=${place}&q=zzzz&priceMin=1`, { places: true });
    const state = noMatchState(el(filtered));
    expect(state.heading).toMatch(/^No cards in .+ match these filters\.$/);
    expect(state.buttons).toEqual(['Clear all', 'Search Master collection']);
  });

  it('H-2130 SEARCH-052: Search Master collection beside Clear search looks for the same text in every place', async () => {
    const h = await setup('/collection?in=none&q=lightning', { places: true, stored: { ...collection(), cards: { [RUSH]: { quantity: 1, byPrinting: { 'OGN-030': 1 } }, [TOKEN]: { quantity: 4, byPrinting: { 'UNL-T01': 4 } } } } });
    expect(noMatchState(el(h)).heading).toBe('No cards match “lightning”.');
    pressNoMatch(el(h), 'Search Master collection');
    await settle(h);
    expect(order(h)).toEqual([RUSH_T]);
  });
});

describe('CollectionPage price filter (H-1733, COLL-142)', () => {
  it('COLL-142 SPEC-007 AC 99: the panel opens full, “Any price”, toggle off, all 5 tiles, with the note', async () => {
    const h = await setup('/collection');
    expect(priceButton(h)!.getAttribute('aria-expanded')).toBe('false');
    await openPanel(h);
    expect(priceButton(h)!.getAttribute('aria-expanded')).toBe('true');
    const panel = q('.price-panel');
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.textContent).toContain('Any price');
    expect(panel.textContent).toContain('Cards with no price info show until you set a range.');
    expect(panel.querySelector<HTMLElement>('.note')!.style.visibility).toBe('');
    expect(panel.querySelector('[role="checkbox"]')!.getAttribute('aria-checked')).toBe('false');
    expect(order(h)).toEqual(SET_ORDER);
  });

  it('COLL-142 SPEC-007 AC 99: $1.00 to $5.00 shows the two tiles, the count, the chip, the URL and no tile price; the toggle adds the token', async () => {
    const h = await setup('/collection');
    await openPanel(h);
    await range1to5(h);
    expect(order(h)).toEqual([FOIL, ALT]);
    expect(countLine(h)).toContain('Showing 1 of 3 cards');
    expect(filterChips(h)).toEqual(['Remove filter: Price: $1.00 to $5.00']);
    expect(url()).toBe('/collection?priceMin=1&priceMax=5');
    expect(el(h).querySelector('app-collection-tile app-price-chip')).toBeNull();
    expect(q('.price-panel .note').style.visibility).toBe('hidden'); // its space stays (H-2133)
    q('.price-panel [role="checkbox"]').click();
    await settle(h);
    expect(order(h)).toEqual([FOIL, ALT, TOKEN_T]);
    expect(countLine(h)).toContain('Showing 2 of 3 cards');
    expect(filterChips(h)).toEqual(['Remove filter: Price: $1.00 to $5.00 or no price info']);
    expect(url()).toBe('/collection?priceMin=1&priceMax=5&noPrice=1');
    expect(priceButton(h)!.textContent).toContain(', 1 active');
  });

  it('COLL-142 SPEC-007 AC 99: one handle reads “Up to $5.00” or “$1.00 or more”', async () => {
    const h = await setup('/collection');
    await openPanel(h);
    await move(h, 'high', 6);
    expect(q('.price-panel .text').textContent?.trim()).toBe('Up to $5.00');
    await move(h, 'high', 13);
    await move(h, 'low', 4);
    expect(q('.price-panel .text').textContent?.trim()).toBe('$1.00 or more');
  });

  it('COLL-142 SPEC-007 AC 99: with a search nothing matches, Clear all resets the range and toggle and keeps the text', async () => {
    const h = await setup('/collection?q=lightning&priceMin=1&priceMax=5&noPrice=1');
    expect(order(h)).toEqual([]);
    expect(el(h).querySelector('app-empty-state')!.textContent).toContain('No cards match these filters.');
    el(h).querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    await settle(h);
    expect(filterChips(h)).toEqual([]);
    expect(order(h)).toEqual([RUSH_T]);
    expect(url()).toBe('/collection?q=lightning');
  });

  it('COLL-142 SPEC-007 AC 99: the row’s Clear all and the chip’s remove clear the price', async () => {
    const h = await setup('/collection?priceMin=1&priceMax=5&noPrice=1');
    el(h).querySelector<HTMLButtonElement>('.row--chips .clear-all')!.click();
    await settle(h);
    expect(order(h)).toEqual(SET_ORDER);
    expect(url()).toBe('/collection');
    await openPanel(h);
    expect(q('.price-panel [role="checkbox"]').getAttribute('aria-checked')).toBe('false');
    await range1to5(h);
    el(h).querySelector<HTMLButtonElement>('.row--chips .chip')!.click();
    await settle(h);
    expect(order(h)).toEqual(SET_ORDER);
    expect(url()).toBe('/collection');
    expect(q('.price-panel .text').textContent?.trim()).toBe('Any price');
  });

  it('COLL-142 (g) SPEC-007 AC 102: Escape closes the panel and focus returns to the Price button; a second press closes it too', async () => {
    const h = await setup('/collection');
    await openPanel(h);
    expect(document.activeElement).toBe(q('.price-panel'));
    q('.price-panel').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle(h);
    expect(document.querySelector('.price-panel')).toBeNull();
    expect(document.activeElement).toBe(priceButton(h));
    await openPanel(h);
    priceButton(h)!.click();
    await settle(h);
    expect(document.querySelector('.price-panel')).toBeNull();
  });

  it('COLL-142 SPEC-007 AC 102: the handles are “Lowest price” and “Highest price” in the group “Price”, spoken with their value', async () => {
    const h = await setup('/collection');
    await openPanel(h);
    const low = q<HTMLInputElement>('.price-panel input[data-handle="low"]');
    const high = q<HTMLInputElement>('.price-panel input[data-handle="high"]');
    expect(low.closest('[role="group"]')!.getAttribute('aria-label')).toBe('Price');
    expect(low.getAttribute('aria-label')).toBe('Lowest price');
    expect(low.getAttribute('aria-valuetext')).toBe('No lower limit');
    expect(high.getAttribute('aria-label')).toBe('Highest price');
    expect(high.getAttribute('aria-valuetext')).toBe('No upper limit');
    await move(h, 'low', 4);
    expect(low.getAttribute('aria-valuetext')).toBe('$1.00');
    expect(high.getAttribute('min')).toBe('5');
  });

  it('COLL-142 SPEC-007 AC 102: on the phone sheet nothing changes until “Show 1 card”; Close drops it', async () => {
    const h = await setup('/collection', { phone: true });
    el(h).querySelector<HTMLButtonElement>('.filters-button')!.click();
    await settle(h);
    expect(q('app-card-filters-sheet app-price-filter h3').textContent?.trim()).toBe('Price');
    await range1to5(h);
    expect(order(h)).toEqual(SET_ORDER);
    expect(q('app-card-filters-sheet .show').textContent?.trim()).toBe('Show 1 card');
    q('app-card-filters-sheet .close-button').click();
    await settle(h);
    expect(order(h)).toEqual(SET_ORDER);
    expect(url()).toBe('/collection');
    el(h).querySelector<HTMLButtonElement>('.filters-button')!.click();
    await settle(h);
    await range1to5(h);
    q('app-card-filters-sheet .show').click();
    // H-1825: applied once the sheet's history entry is gone.
    await vi.waitFor(async () => {
      await settle(h);
      expect(order(h)).toEqual([FOIL, ALT]);
    });
    expect(filterChips(h)).toEqual(['Remove filter: Price: $1.00 to $5.00']);
  });

  it('COLL-142 SPEC-007 AC 99: the sheet’s Clear all then Show clears the price', async () => {
    const h = await setup('/collection?priceMin=1&priceMax=5', { phone: true });
    el(h).querySelector<HTMLButtonElement>('.filters-button')!.click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLButtonElement>('app-card-filters-sheet .footer button'))[0].click();
    await settle(h);
    q('app-card-filters-sheet .show').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(order(h)).toEqual(SET_ORDER);
    });
    expect(url()).toBe('/collection');
  });
});

describe('CollectionPage price in the URL and with prices off (H-1733)', () => {
  it('COLL-141 (g) COLL-142 (e) SPEC-007 AC 100: a linked sort and price apply and a later bare /collection keeps both', async () => {
    const h = await setup('/collection?sort=price-desc&priceMin=1');
    expect(order(h)).toEqual([RUSH_T, ALT, FOIL]);
    expect(filterChips(h)).toEqual(['Remove filter: Price: $1.00 or more']);
    TestBed.resetTestingModule();
    const again = await setup('/collection', { reload: true });
    expect(order(again)).toEqual([RUSH_T, ALT, FOIL]);
    expect(filterChips(again)).toEqual(['Remove filter: Price: $1.00 or more']);
    expect(url()).toBe('/collection?sort=price-desc&priceMin=1');
  });

  it.each(['priceMin=3', 'priceMin=5&priceMax=1'])(
    'COLL-142 (e) SPEC-007 AC 100: %s filters nothing and says “Some link filters were ignored.”',
    async (query) => {
      const h = await setup(`/collection?${query}`);
      expect(order(h)).toEqual(SET_ORDER);
      expect(filterChips(h)).toEqual([]);
      expect(el(h).textContent).toContain('Some link filters were ignored.');
      expect(url()).toBe('/collection');
    },
  );

  const IGNORED = 'Some link filters were ignored.';

  it('COLL-062 / H-1747: the ignored-filters notice goes when a folder is opened, and Back does not bring it back', async () => {
    const h = await setup('/collection?sort=name&priceMin=3', { places: true });
    TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
    expect(el(h).textContent).toContain(IGNORED);
    el(h).querySelector<HTMLElement>('.place-button')!.click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLElement>('button[mat-menu-item]'))
      .find((b) => b.getAttribute('aria-label')?.startsWith('Main binder'))!
      .click();
    await settle(h);
    expect(url()).toBe(`/collection?sort=name&in=${MAIN_BINDER}`);
    expect(el(h).querySelector('#place-heading')!.textContent).toContain('Main binder');
    expect(el(h).textContent).not.toContain(IGNORED);
    TestBed.inject(Location).back();
    await vi.waitFor(async () => {
      await settle(h);
      expect(el(h).querySelector('#place-heading')).toBeNull(); // Master collection again
    });
    expect(url()).toBe('/collection?sort=name');
    expect(el(h).textContent).not.toContain(IGNORED);
  });

  it('COLL-062 / H-1747: Back to another place drops a notice that came with the address left', async () => {
    const h = await setup(`/collection?in=${MAIN_BINDER}`, { places: true });
    TestBed.inject(Router).setUpLocationChangeListener();
    await TestBed.inject(Router).navigateByUrl('/collection?priceMin=3');
    await settle(h);
    expect(el(h).querySelector('#place-heading')).toBeNull();
    expect(el(h).textContent).toContain(IGNORED);
    TestBed.inject(Location).back();
    await vi.waitFor(async () => {
      await settle(h);
      expect(el(h).querySelector('#place-heading')?.textContent).toContain('Main binder');
    });
    expect(el(h).textContent).not.toContain(IGNORED);
  });

  it('COLL-142 SPEC-007 AC 100: `?noPrice=1` shows every tile with no notice', async () => {
    const h = await setup('/collection?noPrice=1');
    expect(order(h)).toEqual(SET_ORDER);
    expect(el(h).textContent).not.toContain('Some link filters were ignored.');
  });

  const nothingShown = (h: RouterTestingHarness) => {
    expect(order(h)).toEqual(SET_ORDER);
    expect(priceButton(h)).toBeNull();
    expect(filterChips(h)).toEqual([]);
    expect(el(h).querySelector('app-collection-tile app-price-chip')).toBeNull();
    expect(el(h).querySelector('.grid-host')!.textContent).not.toContain('$');
    expect(el(h).textContent).not.toContain('Some link filters were ignored.');
  };

  it('COLL-142 (g) SPEC-007 AC 101: with the switch off the sorts, filter and chips are absent; on again they apply without a reload', async () => {
    const showPrices = signal(false);
    const h = await setup('/collection?sort=price-asc&priceMin=1', { showPrices });
    nothingShown(h);
    await openSort(h);
    expect(Array.from(document.querySelectorAll('mat-option')).map((o) => o.textContent?.trim())).toEqual([
      'Set & number',
      'Name',
      'Copies',
    ]);
    q('.cdk-overlay-backdrop').click();
    await settle(h);
    showPrices.set(true);
    await settle(h);
    expect(order(h)).toEqual([FOIL, ALT, RUSH_T]);
    expect(filterChips(h)).toEqual(['Remove filter: Price: $1.00 or more']);
  });

  it.each([
    ['no price document', null],
    ['enabled: false', { ...DOC, enabled: false }],
  ])('COLL-142 (g) SPEC-007 AC 101: with %s as with the switch off', async (_, doc) => {
    const h = await setup('/collection?sort=price-asc&priceMin=1', { doc });
    nothingShown(h);
  });
});

describe('CollectionPage place totals and cards missing from the card data (H-1931)', () => {
  /** 2 copies of the token (no price) and 4 of a card the catalog lacks in Main binder, 4 more of that card in Card Inbox. */
  async function store(folders = true): Promise<void> {
    backend = new MemoryBackend();
    stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
    const cards = { [TOKEN]: { quantity: 2, byPrinting: { 'UNL-T01': 2 } }, 'gone card': { quantity: 8, byPrinting: { 'XXX-001': 8 } } };
    await stores.raw.collection.save({ ...collection(), cards });
    if (folders) await stores.raw.folders.save(ionFolders({ [MAIN_BINDER]: { [TOKEN]: { 'UNL-T01': 2 }, 'gone card': { 'XXX-001': 4 } } }));
    else backend.set(STORAGE_KEYS.folders, '{broken');
  }
  const TWO = '2 copies with no price info';

  it('PRICE-071 / SPEC-021 AC 46: the rail reads "Card Inbox, 0 copies, total $0.00" with no tooltip; the binder and Master count their 2 known copies', async () => {
    await store();
    const h = await setup('/collection', { desktop: true, reload: true });
    const link = (name: string) => Array.from(el(h).querySelectorAll<HTMLElement>('app-place-rail .place-link')).find((a) => a.getAttribute('aria-label')?.startsWith(name))!;
    const tip = (name: string) => link(name).querySelector('.row-total [title]')?.getAttribute('title') ?? null;
    expect(['Card Inbox', 'Main binder', 'Master collection'].map((n) => link(n).getAttribute('aria-label'))).toEqual([
      'Card Inbox, 0 copies, total $0.00',
      `Main binder, 2 copies, total $0.00, ${TWO}`,
      `Master collection, 2 copies, total $0.00, ${TWO}`,
    ]);
    expect(['Card Inbox', 'Main binder', 'Master collection'].map(tip)).toEqual([null, TWO, TWO]);
  });

  it('PRICE-071 / SPEC-021 AC 46: on a phone the header chip of Card Inbox has no no-price part, that of Master names 2 copies, also when the folders can\'t be read', async () => {
    const read = (h: RouterTestingHarness) => {
      const c = el(h).querySelector('.header-total')!;
      return [c.textContent!.trim(), c.nextElementSibling!.textContent!.trim()];
    };
    await store();
    expect(read(await setup('/collection?in=none', { phone: true, reload: true }))).toEqual(['Total: $0.00', '']);
    TestBed.resetTestingModule();
    expect(read(await setup('/collection', { phone: true, reload: true }))).toEqual(['Total: $0.00', `, ${TWO}`]);
    TestBed.resetTestingModule();
    await store(false);
    expect(read(await setup('/collection', { phone: true, reload: true }))).toEqual(['Total: $0.00', `, ${TWO}`]);
  });
});

describe('H-1733 faults the browser tests found', () => {
  it('the router reading the same address again (a dialog closed) keeps the tiles and the focus on one', async () => {
    const h = await setup('/collection');
    await sortBy(h, 'Price: low to high'); // mirrored in the address, so the router still holds /collection
    const foil = tile(h, FOIL);
    foil.focus();
    expect(document.activeElement).toBe(foil);
    await TestBed.inject(Router).navigateByUrl(url());
    await settle(h);
    expect(tile(h, FOIL)).toBe(foil);
    expect(document.activeElement).toBe(foil);
    expect(order(h)).toEqual(ASC);
    // An address that says something else is still applied.
    await TestBed.inject(Router).navigateByUrl('/collection?sort=price-desc&priceMin=1');
    await settle(h);
    expect(order(h)).toEqual([RUSH_T, ALT, FOIL]);
  });

  it('PRICE-131: an arrow key moves the Tab stop, tile and price link, at once, before the next render', async () => {
    const h = await setup('/collection?sort=price-asc');
    const tabindex = (id: string) => chip(h, id)!.getAttribute('tabindex');
    tile(h, BASE).focus();
    await settle(h);
    expect([tabindex(BASE), tabindex(FOIL)]).toEqual([null, '-1']);
    tile(h, BASE).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(tile(h, FOIL)); // nothing awaited: a Tab may follow at once
    expect([tile(h, BASE).tabIndex, tile(h, FOIL).tabIndex]).toEqual([-1, 0]);
    expect([tabindex(BASE), tabindex(FOIL)]).toEqual(['-1', null]);
  });

  it('COLL-142 (a): a tap on the bare track needs no click event; a swipe or a cancelled press changes nothing', async () => {
    const h = await setup('/collection');
    await openPanel(h);
    const strip = q('app-price-slider .strip');
    strip.getBoundingClientRect = () => ({ left: 0, top: 0, width: 330, height: 44 }) as DOMRect; // 20 px a stop
    const send = (type: string, x: number, target: HTMLElement = strip) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 22, pointerId: 3, isPrimary: true, pointerType: 'touch' }));
    const high = () => q('app-price-filter input[data-handle="high"]').getAttribute('aria-valuetext');
    send('pointerdown', 215);
    send('pointerup', 235); // moved 20 px
    send('pointerdown', 215);
    send('pointercancel', 215);
    send('pointerup', 215);
    await settle(h);
    expect(high()).toBe('No upper limit');
    send('pointerdown', 215); // stop 9
    send('pointerup', 215);
    await settle(h);
    expect(high()).toBe('$50.00');
    expect(url()).toBe('/collection?priceMax=50');
    // The click a browser may still send for that tap does nothing more; a mouse click works as before.
    const click = (x: number, pointerType: string) =>
      strip.dispatchEvent(new PointerEvent('click', { bubbles: true, clientX: x, clientY: 22, pointerType }));
    click(155, 'touch');
    await settle(h);
    expect(high()).toBe('$50.00');
    click(155, 'mouse'); // stop 6; the low handle is at stop 0, the high one at 9
    await settle(h);
    expect(high()).toBe('$5.00');
  });
});
