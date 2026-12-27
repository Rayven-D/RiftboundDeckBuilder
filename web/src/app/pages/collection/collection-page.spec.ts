import { provideTestStores } from '../../core/storage/testing/test-stores';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { NavigationStart, Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import { COMMIT_TEXT } from '../../core/import/collection-import';
import type { BanListFile } from '../../core/decks';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Subject, of } from 'rxjs';
import { generateLargeSample, sampleDeck } from '../../shared/collection/sample-data';
import type { SampleData } from '../../shared/collection/sample-data';
import { makeCatalog, makeCollection } from '../../core/decks/engine-fixtures';
import { StorageFullError } from '../../core/storage/kv-backend';
import { MatSnackBar } from '@angular/material/snack-bar';
import type { CopyCounts, StoredTags, Tag } from '../../shared/storage/records';
import { ION, JINX, KENNEN, MAIN_BINDER, SHOWCASE, ionDeck, ionFolders } from '../../shared/deck-detail/copies-fixtures';
import { spokenText } from '../../shared/spoken-text';
import { trackRouteTransition } from '../../shared/route-transition';
import { CARD_DIALOG_KIND } from '../../shared/collection/card-dialog';
import { withStandIns } from '../../shared/cards/stand-ins';
import { FURY, R01, REAL, listDoc } from '../../shared/cards/testing/stand-in-fixtures';

interface Setup {
  sample?: Partial<SampleData> | null;
  catalogError?: boolean;
  corruptCollection?: boolean;
  corruptLocks?: boolean;
  /** H-1029: a tag record from a newer schema (the tag store can't be read). */
  corruptTags?: boolean;
  /** H-1144: a tag record saved before the page loads. */
  tags?: StoredTags;
  decksError?: boolean;
  bans?: BanListFile | null;
  /** Phone width (below 40rem): the BreakpointObserver reports the phone query as matching. */
  phone?: boolean;
  /** H-833: folders saved before the page loads (empty ones; every copy stays in Card Inbox). */
  folders?: boolean;
  /** H-970: with `folders`, one copy of the sample's first owned card placed in Main binder. */
  binderCopy?: boolean;
  /** H-1465: copies placed in Main binder and Showcase (both folders are saved). */
  placements?: Record<string, CopyCounts>;
  /** H-870: desktop width (the place rail shows): the BreakpointObserver reports min-width queries as matching. */
  desktop?: boolean;
  /** COLL-124: the loaded catalog's `catalogVersion` (default: the generated sample's). */
  catalogVersion?: string;
  /** COLL-124: the catalog never finishes loading. */
  catalogPending?: boolean;
}

let backend: MemoryBackend;
let stores: BrowserStores;

async function setup(url: string, s: Setup = {}) {
  backend = new MemoryBackend();
  stores = createBrowserStores(backend, {
    now: () => Date.now(),
    changed: () => undefined,
    readOnly: () => false,
  });
  const sample = s.sample === undefined ? generateLargeSample(30) : s.sample;
  if (sample?.collection) await stores.raw.collection.save(sample.collection);
  for (const d of sample?.decks ?? []) await stores.raw.decks.put(d);
  if (sample?.locks)
    await stores.raw.locks.putRaw({ schemaVersion: 3, updatedAt: '', locks: sample.locks });
  if (s.corruptCollection) backend.set(STORAGE_KEYS.collection, '{not json');
  if (s.corruptLocks)
    backend.set(
      STORAGE_KEYS.locks,
      JSON.stringify({ schemaVersion: 99, updatedAt: '', locks: [] }),
    );
  if (s.folders) {
    const first = Object.entries(sample?.collection?.cards ?? {})[0];
    const copy: CopyCounts = {};
    if (s.binderCopy && first) copy[first[0]] = { [Object.keys(first[1].byPrinting)[0] ?? 'u']: 1 };
    await stores.raw.folders.save(ionFolders(s.binderCopy ? { [MAIN_BINDER]: copy } : {}));
  }
  if (s.placements) await stores.raw.folders.save(ionFolders(s.placements));
  if (s.tags) backend.set(STORAGE_KEYS.tags, JSON.stringify(s.tags));
  if (s.corruptTags) backend.set(STORAGE_KEYS.tags, JSON.stringify({ schemaVersion: 99, updatedAt: '', tags: [], assignments: {} }));
  if (s.decksError) vi.spyOn(stores.decks, 'list').mockRejectedValue(new Error('unreadable'));
  const base = sample?.catalog ?? generateLargeSample(30).catalog;
  const catalog = s.catalogVersion === undefined ? base : { ...base, catalogVersion: s.catalogVersion };
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(), // H-679
    loadCatalog: async (): Promise<CatalogResult> =>
      s.catalogPending ? new Promise<CatalogResult>(() => undefined) : s.catalogError ? { status: 'error' } : { status: 'ok', catalog },
    // H-233: the Owned Cards Import resolves against the card snapshot catalog (the same one here).
    loadSnapshotCatalog: async (): Promise<CatalogResult> =>
      s.catalogError ? { status: 'error' } : { status: 'ok', catalog },
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog }),
    loadBans: async () => s.bans ?? null,
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
      // Signed in and synced: the gate is open (SPEC-010 SYNC-009). The gate is covered in pages/gated-pages.spec.ts.
      provideOpenGate(),
      ...(s.desktop
        ? [
            {
              provide: BreakpointObserver,
              useValue: {
                observe: (q: string) => of({ matches: q.includes('min-width'), breakpoints: {} }),
                isMatched: (q: string) => q.includes('min-width'),
              },
            },
          ]
        : []),
      ...(s.phone
        ? [
            {
              provide: BreakpointObserver,
              useValue: {
                observe: (q: string) => of({ matches: q.includes('max-width'), breakpoints: {} }),
                isMatched: (q: string) => q.includes('max-width'),
              },
            },
          ]
        : []),
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  await settle(harness);
  return harness;
}

async function settle(harness: RouterTestingHarness, ms = 0) {
  if (ms) await new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 3; i++) {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

/** H-1956: the import's collection write waits for `finish()`; it then runs, or fails. Reads go on meanwhile. */
function holdSave(fails = false) {
  const save = stores.collection.save.bind(stores.collection);
  let finish!: () => void;
  const held = new Promise<void>((r) => (finish = r));
  const spy = vi.spyOn(stores.collection, 'save').mockImplementation(async (rec, opts) => {
    await held;
    if (fails) throw new Error('write failed');
    await save(rec, opts);
  });
  return { spy, finish };
}

const pressEscape = (target: HTMLElement) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
const noticeButtons = () =>
  Array.from(document.querySelectorAll('mat-snack-bar-container button')).map((b) => b.textContent?.trim());

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const text = (h: RouterTestingHarness, sel: string) =>
  el(h).querySelector(sel)?.textContent?.trim() ?? null;

describe('CollectionPage (H-086)', () => {
  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')),
  );

  it('COLL-001 S1 / COLL-094 (g) / COLL-132 (b): an empty collection shows the empty state with its own Add to your collection button (it opens the Add menu), no toolbar and no floating button', async () => {
    const h = await setup('/collection', { sample: null });
    expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty');
    expect(el(h).querySelector('app-empty-state p')).toBeNull(); // C2: the heading only
    expect(el(h).querySelector('.page-lede')).toBeNull(); // C1
    const add = el(h).querySelector<HTMLButtonElement>('app-empty-state button')!;
    expect(add.textContent?.trim()).toBe('Add to your collection');
    expect(add.getAttribute('aria-haspopup')).toBe('menu');
    expect(add.getAttribute('aria-expanded')).toBe('false');
    expect(el(h).querySelector('a[href^="/import"]')).toBeNull();
    expect(el(h).querySelector('app-page-fab')).toBeNull();
    expect(el(h).querySelector('.toolbar')).toBeNull();
    add.click();
    await settle(h);
    expect(document.querySelector('mat-dialog-container h2')).toBeNull();
    expect(Array.from(document.querySelectorAll('app-add-menu [role="menuitem"]')).map((m) => m.textContent?.trim())).toEqual([
      'Paste',
      'Import',
      'Search for a card',
      'Set checklist',
    ]);
    expect(add.getAttribute('aria-expanded')).toBe('true');
    document.querySelector<HTMLElement>('app-add-menu [data-action="paste"]')!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(document.querySelector('mat-dialog-container h2')?.textContent?.trim()).toBe('Add to your collection');
    });
  });

  it('COLL-071 SYNC-033 S8: an unreadable collection shows the alert banner with Reload', async () => {
    const h = await setup('/collection', { corruptCollection: true });
    const banner = el(h).querySelector('[role="alert"]');
    expect(banner?.textContent).toContain("Your collection couldn't be read.");
    expect(banner?.textContent).toContain('Reload');
    expect(backend.get(STORAGE_KEYS.collection)).toBe('{not json'); // never overwritten
  });

  it('SPEC-007 AC 26 / COLL-090 (a) (b) (c): card data that fails to load shows only the banner; nothing else of the list, nothing written', async () => {
    const sample = generateLargeSample(30);
    sample.collection.cards['not in the catalog'] = { quantity: 1, byPrinting: {} }; // would be "Unresolved cards"
    const h = await setup('/collection', { catalogError: true, sample });
    const before = new Map(backend.keys().map((k) => [k, backend.get(k)]));
    const alert = el(h).querySelector('[role="alert"]')!;
    expect(alert.querySelector('p')?.textContent?.trim()).toBe(
      "Card data couldn't load. Your cards are safe.",
    );
    expect(alert.querySelector('button')?.textContent?.trim()).toBe('Try again');
    // (b) no tiles, skeleton, count line, search, sort, Export CSV or Unresolved cards section
    expect(el(h).querySelector('app-collection-tile')).toBeNull();
    expect(el(h).querySelector('.count-line')).toBeNull();
    expect(el(h).querySelector('.count-placeholder')).toBeNull();
    expect(el(h).querySelector('input[type="search"], .toolbar')).toBeNull();
    expect(el(h).querySelector('mat-select')).toBeNull();
    expect(el(h).textContent).not.toContain('Export CSV');
    expect(el(h).querySelector('[aria-label="Export CSV"]')).toBeNull();
    expect(el(h).textContent).not.toContain('Unresolved');
    // (c) byte-for-byte unchanged
    await settle(h, 20);
    expect(new Map(backend.keys().map((k) => [k, backend.get(k)]))).toEqual(before);
  });

  describe('SPEC-007 AC 26 / COLL-090 (d)', () => {
    /** Lightning Rush at OGN 001, Gust at OGN 002, so the default order (set, collector number) is Lightning Rush first. */
    function ac26Sample(): Partial<SampleData> {
      const catalog = makeCatalog(['Lightning Rush', 'Gust']);
      catalog.sets = [{ code: 'OGN', name: 'Origins', setOrder: 0, releaseStatus: null, printingCount: 2 }];
      catalog.printings['p-gust'].collectorNumber = '002';
      return {
        catalog,
        collection: {
          schemaVersion: 1,
          updatedAt: '2026-11-24T00:00:00.000Z',
          catalogVersion: '0.3+test',
          cards: {
            'lightning rush': { quantity: 3, byPrinting: { 'p-lightning-rush': 3 } },
            gust: { quantity: 2, byPrinting: { 'p-gust': 2 } },
          },
        },
      };
    }
    const banner = (h: RouterTestingHarness) =>
      Array.from(el(h).querySelectorAll('[role="alert"]')).find((a) =>
        a.textContent?.includes("Card data couldn't load."),
      );
    const tryAgain = (h: RouterTestingHarness) => banner(h)!.querySelector<HTMLButtonElement>('button')!;
    const tileNames = (h: RouterTestingHarness) =>
      Array.from(el(h).querySelectorAll('[data-entry]')).map((t) => t.getAttribute('aria-label')!.split(', ')[0]);

    it('Try again with the catalog now loading shows the loading state, then the grid in default order with "5 copies of 2 cards"', async () => {
      const sample = ac26Sample();
      const h = await setup('/collection', { catalogError: true, sample });
      expect(banner(h)).toBeDefined();
      const cardData = TestBed.inject(CardData);
      let release!: (r: CatalogResult) => void;
      const pending = new Promise<CatalogResult>((r) => (release = r));
      vi.spyOn(cardData, 'reload').mockReturnValue(pending);
      vi.spyOn(cardData, 'loadCatalog').mockReturnValue(pending);
      tryAgain(h).click();
      await settle(h);
      // (d) the page's loading state again: no banner, no grid, the count line slot
      expect(banner(h)).toBeUndefined();
      expect(el(h).querySelector('[data-entry]')).toBeNull();
      expect(el(h).querySelector('.count-line')).not.toBeNull();
      expect(text(h, '.count-line')).toBe('');
      release({ status: 'ok', catalog: sample.catalog! });
      await vi.waitFor(async () => {
        await settle(h);
        expect(text(h, '#count-line')).toBe('5 copies of 2 cards');
      });
      expect(banner(h)).toBeUndefined();
      expect(tileNames(h)).toEqual(['Lightning Rush', 'Gust']);
      vi.restoreAllMocks();
    });

    it('Try again with the catalog still failing brings the same banner back', async () => {
      const h = await setup('/collection', { catalogError: true, sample: ac26Sample() });
      const cardData = TestBed.inject(CardData);
      const reload = vi.spyOn(cardData, 'reload').mockResolvedValue({ status: 'error' });
      const before = banner(h)!.querySelector('p')!.textContent!.trim();
      tryAgain(h).click();
      await settle(h, 20);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(banner(h)!.querySelector('p')!.textContent!.trim()).toBe(before);
      expect(banner(h)!.querySelector('button')!.textContent!.trim()).toBe('Try again');
      expect(el(h).querySelector('[data-entry]')).toBeNull();
      expect(el(h).querySelector('.count-line')).toBeNull();
      vi.restoreAllMocks();
    });
  });

  it('SPEC-007 AC 26 / COLL-090 (e): an empty collection with the same failure shows the empty state, not the banner', async () => {
    const h = await setup('/collection', { catalogError: true, sample: null });
    expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty');
    expect(el(h).textContent).not.toContain("Card data couldn't load.");
  });

  it('COLL-001 COLL-010 COLL-016 S3 (A1, A2): tiles render image-only with ×N badges from 2 copies and the count line', async () => {
    const h = await setup('/collection');
    const s = generateLargeSample(30);
    const copies = Object.values(s.collection.cards).reduce((n, c) => n + c.quantity, 0);
    expect(text(h, '#count-line')).toBe(
      `${copies} copies of ${Object.keys(s.collection.cards).length} cards`,
    );
    const tiles = [...el(h).querySelectorAll('app-collection-tile')];
    expect(tiles.length).toBeGreaterThan(0);
    for (const t of tiles) {
      const label = t.querySelector('button')!.getAttribute('aria-label')!;
      const n = Number(/, (\d+) cop/.exec(label)![1]);
      const badge = t.querySelector('.badge');
      expect(badge?.textContent ?? null).toBe(n >= 2 ? `×${n}` : null);
      expect(t.querySelector('.art--full')).not.toBeNull();
    }
    expect(el(h).querySelectorAll('.art--partial, .art--none')).toHaveLength(0);
  });

  it('COLL-115 / H-1402 / SPEC-007 AC 82: a printing a deck holds shows no deck band on Collection tiles; the accessible name keeps ", n in <deck>"', async () => {
    const s = generateLargeSample(30);
    const [cardKey, owned] = Object.entries(s.collection.cards)[0];
    const printing = Object.keys(owned.byPrinting)[0];
    const deck = { ...s.decks[0], name: 'Band Deck', copies: { [cardKey]: { [printing]: 1 } } };
    const h = await setup('/collection', { sample: { ...s, decks: [deck], locks: [] } });
    expect(el(h).querySelectorAll('app-collection-tile .band')).toHaveLength(0);
    expect(el(h).querySelectorAll('app-collection-tile app-lock-band')).toHaveLength(0);
    // The info is not lost: the tile's accessible name still says which deck holds the copy (the card dialog lists it too).
    const labels = [...el(h).querySelectorAll('app-collection-tile button')].map((b) => b.getAttribute('aria-label') ?? '');
    expect(labels.some((l) => /, 1 in Band Deck$/.test(l) || l.includes(', 1 in Band Deck'))).toBe(true);
  });

  it('SHARE-061 S7 and COLL-008 S9: unreadable locks and missing ban data show their notices', async () => {
    const s = generateLargeSample(30);
    // Decks that hold no copies: any band would then be a lock band.
    const sample = { ...s, decks: s.decks.map((d) => ({ ...d, copies: undefined })) };
    const h = await setup('/collection', { corruptLocks: true, sample });
    const notices = [...el(h).querySelectorAll('.notice')].map((n) => n.textContent ?? '');
    expect(
      notices.some((n) =>
        n.includes("Locked decks couldn't be read, so locked copies aren't shown."),
      ),
    ).toBe(true);
    expect(
      notices.some((n) => n.includes("The ban list couldn't load, so ban status is unknown.")),
    ).toBe(true);
    expect(el(h).querySelector('app-collection-tile .band')).toBeNull();
  });

  it('COLL-040 S4 (A8): search filters after the debounce, shows "Showing X of Y", mirrors q in the URL, and an empty result offers Clear search', async () => {
    const h = await setup('/collection');
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'ashen';
    input.dispatchEvent(new Event('input'));
    await settle(h, 200);
    expect(text(h, '#count-line')).toMatch(/^Showing \d+ of 10 cards$/);
    expect(TestBed.inject(Location).path()).toBe('/collection?q=ashen');
    input.value = 'zhonya';
    input.dispatchEvent(new Event('input'));
    await settle(h, 200);
    expect(text(h, 'app-empty-state h2')).toBe('No cards match “zhonya”.');
    const clear = [...el(h).querySelectorAll('app-empty-state button')].find((b) =>
      b.textContent?.includes('Clear search'),
    ) as HTMLButtonElement;
    clear.click();
    await settle(h);
    expect(text(h, '#count-line')).toMatch(/copies of/);
  });

  it('COLL-061 COLL-062 S15 (A8): ?sort=cost is ignored with the notice (COLL-C8)', async () => {
    const h = await setup('/collection?sort=cost');
    const notices = [...el(h).querySelectorAll('.notice')].map((n) => n.textContent ?? '');
    expect(notices.some((n) => n.includes('Some link filters were ignored.'))).toBe(true);
  });

  it('COLL-063: ?q= from the URL is applied on load', async () => {
    const h = await setup('/collection?q=ashen&sort=name');
    expect(text(h, '#count-line')).toMatch(/^Showing \d+ of 10 cards$/);
    expect(el(h).querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('ashen');
  });

  it('A5 A12: Enter opens the dialog on the clicked printing; Escape closes it', async () => {
    const h = await setup('/collection');
    const button = el(h).querySelector<HTMLButtonElement>('app-collection-tile button')!;
    const name = button.getAttribute('aria-label')!.split(', ')[0];
    button.click();
    await settle(h);
    const dialog = document.querySelector('mat-dialog-container')!;
    expect(dialog.querySelector('h2')?.textContent?.trim()).toBe(name);
    expect(dialog.querySelector('.printing')?.textContent).toMatch(/^\S+, \d+ cop(y|ies)$/); // COLL-103 (c) v0.40: the label, then the copies chip (read ", 1 copy")
    expect(dialog.textContent).not.toContain('Could fit in');
    dialog
      .querySelector('app-card-dialog')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle(h);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
  });

  it('COLL-117 / COPY-074 (replaces A6 H-095 fix 7): a card no deck needs leaves "Decks that need this card" out (C32)', async () => {
    const s = generateLargeSample(3);
    const h = await setup('/collection', { sample: { ...s, decks: [], locks: [] } });
    el(h).querySelector<HTMLButtonElement>('app-collection-tile button')!.click();
    await settle(h);
    const dialogText = document.querySelector('mat-dialog-container')?.textContent ?? '';
    expect(dialogText).toContain('Where your copies are');
    expect(dialogText).not.toContain('Decks that need this card');
    expect(dialogText).not.toContain('None of your decks');
  });

  it('H-095 fix 9: rows in the first screen load their images eagerly, rows below it lazily', async () => {
    // A short window, so the rendered rows (viewport + buffer) reach below the first screen.
    const height = innerHeight;
    Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });
    const h = await setup('/collection', { sample: generateLargeSample(300) }).finally(() =>
      Object.defineProperty(window, 'innerHeight', { value: height, configurable: true }),
    );
    const rows = [...el(h).querySelectorAll<HTMLElement>('.grid-row')];
    const rowHeight = Number.parseFloat(rows[0].style.height);
    const firstScreen = Math.ceil(300 / rowHeight);
    const loading = (row: Element) =>
      new Set(
        [...row.querySelectorAll('img.card-image:not(.dimmed)')].map((i) =>
          i.getAttribute('loading'),
        ),
      );
    expect(rows.length).toBeGreaterThan(firstScreen);
    expect(loading(rows[0])).toEqual(new Set(['eager']));
    expect(loading(rows[firstScreen - 1])).toEqual(new Set(['eager']));
    expect(loading(rows[firstScreen])).toEqual(new Set(['lazy']));
  });

  it('H-095 fix 1: search and sort update the URL without a router navigation', async () => {
    const h = await setup('/collection');
    const router = TestBed.inject(Router);
    let navigations = 0;
    const sub = router.events.subscribe((e) => {
      if (e instanceof NavigationStart) navigations++;
    });
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    for (const q of ['ash', 'ashen', 'ashen w']) {
      input.value = q;
      input.dispatchEvent(new Event('input'));
      await settle(h, 200);
    }
    sub.unsubscribe();
    expect(navigations).toBe(0);
    expect(TestBed.inject(Location).path()).toBe('/collection?q=ashen%20w');
  });

  it('A12: the grid is one Tab stop; arrow keys move the roving focus', async () => {
    const h = await setup('/collection');
    const buttons = () => [
      ...el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button'),
    ];
    expect(buttons().filter((b) => b.tabIndex === 0)).toHaveLength(1);
    buttons()[0].focus();
    buttons()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle(h);
    expect(buttons()[1].tabIndex).toBe(0);
    expect(document.activeElement).toBe(buttons()[1]);
  });

  it('A12: "/" focuses the search field', async () => {
    const h = await setup('/collection');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    await settle(h);
    expect(document.activeElement).toBe(el(h).querySelector('input[type="search"]'));
  });

  it('COLL-065 COLL-067 SPEC-007 AC 18 (A11): with 5,000 entries only rows near the viewport are in the DOM, and images only for them', async () => {
    const h = await setup('/collection', { sample: generateLargeSample(5000) });
    const tiles = el(h).querySelectorAll('app-collection-tile');
    expect(tiles.length).toBeGreaterThan(0);
    expect(tiles.length).toBeLessThan(300);
    expect(el(h).querySelectorAll('img').length).toBeLessThanOrEqual(tiles.length * 2);
    const first = tiles[0];
    expect(first.getAttribute('aria-setsize')).toBe('5000');
    expect(first.getAttribute('aria-posinset')).toBe('1');
  });

  it('COLL-073 S13: a change in another tab refreshes the page in place', async () => {
    const h = await setup('/collection', {
      sample: { ...generateLargeSample(3), decks: [sampleDeck(9, 'x', [])], locks: [] },
    });
    const before = text(h, '#count-line');
    expect(before).toMatch(/of 1 card$/);
    const more = generateLargeSample(6);
    await stores.raw.collection.save(more.collection);
    dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.collection }));
    await settle(h, 50);
    // COLL-010: the card missing from this test's catalog is Unresolved and not counted
    expect(text(h, '#count-line')).toBe(before);
    expect(el(h).textContent).toContain('Unresolved cards');
  });

  it('COLL-073 H-086 review 2: a burst of storage events from another tab rebuilds the view once', async () => {
    const h = await setup('/collection');
    const load = vi.spyOn(stores.collection, 'load');
    for (const key of [STORAGE_KEYS.collection, STORAGE_KEYS.locks, STORAGE_KEYS.tags]) {
      dispatchEvent(new StorageEvent('storage', { key }));
    }
    await settle(h, 50);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('COLL-073 H-086 review 2: a slower earlier reload never overwrites a newer one', async () => {
    const h = await setup('/collection', {
      sample: { ...generateLargeSample(3), decks: [], locks: [] },
    });
    const before = text(h, '#count-line');
    expect(before).toMatch(/of 1 card$/);
    const stale = await stores.collection.load();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.spyOn(stores.collection, 'load').mockImplementationOnce(async () => {
      await gate;
      return stale;
    });
    dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.collection }));
    await settle(h, 50); // the first reload now waits on `gate`
    await stores.raw.collection.save(generateLargeSample(6).collection);
    dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.collection }));
    await settle(h, 50);
    expect(el(h).textContent).toContain('Unresolved cards'); // the newer reload is shown
    release();
    await settle(h, 50);
    expect(el(h).textContent).toContain('Unresolved cards');
    expect(text(h, '#count-line')).toBe(before);
  });

  it('H-086 review 3 / COLL-109 (c): unreadable decks show a notice, and the dialog says why Decks that need this card is empty', async () => {
    const h = await setup('/collection', { decksError: true });
    const notices = [...el(h).querySelectorAll('.notice')].map((n) => n.textContent ?? '');
    expect(
      notices.some((n) => n.includes("Decks couldn't be read.")),
    ).toBe(true);
    el(h).querySelector<HTMLButtonElement>('app-collection-tile button')!.click();
    await settle(h);
    const dialog = document.querySelector('mat-dialog-container')!;
    expect(dialog.textContent).toContain('Decks that need this card');
    expect(dialog.textContent).toContain("Decks couldn't be read.");
    expect(dialog.textContent).not.toContain('need more of this card.');
  });

  it('COLL-063 H-086 review 4: overlapping query saves land in order, so the last query is remembered', async () => {
    const h = await setup('/collection');
    const real = stores.viewState.load.bind(stores.viewState);
    vi.spyOn(stores.viewState, 'load').mockImplementationOnce(async () => {
      await new Promise((r) => setTimeout(r, 300)); // the first save's read is slow
      return real();
    });
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    for (const q of ['ash', 'ashen']) {
      input.value = q;
      input.dispatchEvent(new Event('input'));
      await settle(h, 200);
    }
    await settle(h, 400);
    expect((await real())?.query['text']).toBe('ashen');
  });

  describe('SPEC-010 AC 31: no delete-all-local action (SPEC-007 COLL-074 withdrawn)', () => {
    it('AC 31 desktop: Export CSV in the header, no More menu, no delete action', async () => {
      const h = await setup('/collection');
      const exportButton = Array.from(el(h).querySelectorAll<HTMLButtonElement>('button.button--outlined')).find((b) => b.textContent?.includes('Export CSV'))!;
      expect(exportButton).toBeTruthy();
      expect(exportButton.hasAttribute('title')).toBe(false); // C4: no tooltip
      expect(el(h).querySelector('button[aria-label="More"]')).toBeNull();
      expect(el(h).textContent).not.toMatch(/Delete all local|local collection data/i);
    });

    it('AC 31 / COLL-094 (j) phone: one Export CSV icon button replaces the More menu, and no delete action', async () => {
      const h = await setup('/collection', { phone: true });
      expect(el(h).querySelector('button[aria-label="More"]')).toBeNull();
      const exportButton = el(h).querySelector<HTMLButtonElement>('.page-title-row button[aria-label="Export CSV"]');
      expect(exportButton).not.toBeNull();
      expect(el(h).textContent).not.toMatch(/Delete all local|local collection data/i);
    });

    it('COLL-121 (a), (b) / SPEC-007 AC 52 phone, Master: the heading row is the location switcher ("Location: Master collection", opens the Show sheet) with the Export CSV icon; the one h1 is visually hidden; the count line is right under it', async () => {
      const h = await setup('/collection', { phone: true });
      const row = el(h).querySelector('header.page-header .page-title-row')!;
      const h1 = row.querySelector('h1')!;
      expect(h1.textContent!.trim()).toBe('Collection');
      expect(h1.classList).toContain('visually-hidden');
      expect(el(h).querySelectorAll('h1')).toHaveLength(1);
      const switcher = row.querySelector<HTMLButtonElement>('button.place-switcher')!;
      expect(switcher.getAttribute('aria-label')).toBe('Location: Master collection');
      expect(switcher.getAttribute('aria-haspopup')).toBe('dialog');
      expect(switcher.querySelector('.place-switcher-name')!.textContent!.trim()).toBe('Master collection');
      expect(row.querySelector('button[aria-label="Export CSV"]')).not.toBeNull();
      expect(row.lastElementChild!.contains(row.querySelector('button[aria-label="Export CSV"]'))).toBe(true);
      expect(row.nextElementSibling!.id).toBe('count-line');
      expect(el(h).querySelector('.place-button')).toBeNull();
      switcher.click();
      await settle(h);
      expect(document.querySelector('mat-dialog-container h2')?.textContent?.trim()).toBe('Show');
    });

    it('COLL-121 phone, Card Inbox: no separate place header; the switcher names the place and the count line sits in the page header', async () => {
      const h = await setup('/collection?in=none', { phone: true });
      expect(el(h).querySelector('.place-head')).toBeNull();
      expect(el(h).querySelector('button.place-switcher')!.getAttribute('aria-label')).toBe('Location: Card Inbox');
      expect(el(h).querySelector('header.page-header #count-line')).not.toBeNull();
      expect(el(h).querySelectorAll('#count-line')).toHaveLength(1);
    });

    it('COLL-121 above 40rem: the visible h1 and the place header are as before (no switcher)', async () => {
      const h = await setup('/collection?in=none');
      expect(el(h).querySelector('h1')!.classList).not.toContain('visually-hidden');
      expect(el(h).querySelector('button.place-switcher')).toBeNull();
      expect(el(h).querySelector('.place-head #place-heading')).not.toBeNull();
    });

    it('AC 31 empty collection: no More menu and no delete action', async () => {
      const h = await setup('/collection', { sample: null });
      expect(el(h).querySelector('button[aria-label="More"]')).toBeNull();
      expect(el(h).textContent).not.toMatch(/Delete all local|local collection data/i);
    });
  });

  describe('COLL-093 smooth scrolling, no pagination (SPEC-010 SYNC-145)', () => {
    it('COLL-093 a / f / SPEC-007 AC 28: 3,000 entries, no page controls or Load more, the total is visible, virtual rows only', async () => {
      const h = await setup('/collection', {
        sample: { ...generateLargeSample(3000), decks: [], locks: [] },
      });
      expect(text(h, '#count-line')).toMatch(/\d/); // the summary total (COLL-010)
      expect(el(h).textContent).not.toMatch(/\bPage\b|\bNext\b|\bPrevious\b|Load more|Show more|per page/i);
      expect(el(h).querySelector('cdk-virtual-scroll-viewport')).not.toBeNull();
      // Only the rows near the viewport are rendered (COLL-066); each tile still states its position and the total.
      const tiles = el(h).querySelectorAll('app-collection-tile');
      expect(tiles.length).toBeGreaterThan(0);
      expect(tiles.length).toBeLessThan(3000);
      expect(tiles[0].getAttribute('aria-posinset')).toBe('1');
      expect(tiles[0].getAttribute('aria-setsize')).toBe('3000');
    });

    it('COLL-093 d: a sort or search change shows the result from the top of the list', async () => {
      const h = await setup('/collection', {
        sample: { ...generateLargeSample(300), decks: [], locks: [] },
      });
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const scrolled = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(5000);
      try {
        await TestBed.inject(Router).navigateByUrl('/collection?sort=name');
        await settle(h, 50);
        expect(scrollTo).toHaveBeenCalled();
        const top = (scrollTo.mock.calls.at(-1)![0] as ScrollToOptions).top!;
        expect(top).toBeLessThan(5000);
        scrollTo.mockClear();
        const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
        input.value = 'ash';
        input.dispatchEvent(new Event('input'));
        await settle(h, 400);
        expect(scrollTo).toHaveBeenCalled();
      } finally {
        scrolled.mockRestore();
        scrollTo.mockRestore();
      }
    });
  });
});

/** H-699: the window's history entry of a card dialog left through a link; the router reads it after a Back. */
function leaveReopenRecord(kind: string, id: string): void {
  history.replaceState({ riftDialog: 'd-reopen', riftDialogReopen: { kind, id, token: 'd-reopen' } }, '');
}

describe('CollectionPage "Add to your collection" (SPEC-007 COLL-094, SPEC-003 IMP-060, SPEC-010 SYNC-159, H-176)', () => {
  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    document.documentElement.classList.remove('has-fab');
  });
  const dialogTitle = () => document.querySelector('mat-dialog-container h2')?.textContent?.trim() ?? null;

  it('COLL-094 (a), (f), (g) / IMP-060 / COLL-131 AC 74: with the list shown, one floating button "Add to your collection" right after the header, before the toolbar; it opens the Add menu, whose Paste opens the dialog', async () => {
    const h = await setup('/collection');
    const fab = el(h).querySelector<HTMLButtonElement>('app-page-fab button')!;
    expect(fab).not.toBeNull();
    expect(fab.textContent?.trim()).toBe('Add to your collection');
    expect(fab.getAttribute('aria-haspopup')).toBe('menu');
    expect(fab.getAttribute('aria-expanded')).toBe('false');
    expect(fab.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(document.documentElement.classList.contains('has-fab')).toBe(true); // page-end clearance (COLL-094 d, e)
    const header = el(h).querySelector('header.page-header')!;
    const toolbar = el(h).querySelector('.toolbar')!;
    expect(header.compareDocumentPosition(fab) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(fab.compareDocumentPosition(toolbar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fab.click();
    await settle(h);
    expect(dialogTitle()).toBeNull(); // the menu, not the dialog (COLL-131)
    expect(fab.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelectorAll('app-add-menu [role="menuitem"]')).toHaveLength(4);
    document.querySelector<HTMLElement>('app-add-menu [data-action="paste"]')!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(dialogTitle()).toBe('Add to your collection');
    });
    expect(TestBed.inject(Router).url).toBe('/collection'); // stays on Collection (IMP-072)
  });

  it('COLL-094 (e) / H-245 Accept 6: an arrow key that moves focus below the window scrolls the row clear of the floating button (the page bottom padding counts)', async () => {
    const h = await setup('/collection', { sample: { ...generateLargeSample(300), decks: [], locks: [] } });
    const rowH = parseFloat(el(h).querySelector<HTMLElement>('.grid-row')?.style.height ?? '') || 0;
    expect(rowH).toBeGreaterThan(0);
    // Two rows plus 50px fit in the window; the FAB clearance (92px) does not leave room for the second row.
    const realStyle = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((e: Element, p?: string | null) =>
      e === document.documentElement
        ? new Proxy(realStyle(e, p), { get: (t, k) => (k === 'scrollPaddingBottom' ? '92px' : Reflect.get(t, k)) })
        : realStyle(e, p),
    );
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(2 * rowH + 50);
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(0);
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    try {
      const first = el(h).querySelector<HTMLElement>('[data-entry]')!;
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      await settle(h);
      expect(scrollTo).toHaveBeenCalled();
      const top = (scrollTo.mock.calls.at(-1)![0] as ScrollToOptions).top!;
      // grid top (0 in jsdom) + row 1 + one row height - window height + clearance
      expect(top).toBe(2 * rowH - (2 * rowH + 50) + 92);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('COLL-094 (b): no floating button on the unreadable banner or the card-data banner', async () => {
    let h = await setup('/collection', { corruptCollection: true });
    expect(el(h).querySelector('app-page-fab')).toBeNull();
    TestBed.resetTestingModule();
    h = await setup('/collection', { catalogError: true });
    expect(el(h).querySelector('app-page-fab')).toBeNull();
  });

  it('SYNC-159 (c) / COLL-132 (c) / SPEC-007 AC 77: /collection?add=1 opens the Add menu once, focus on Paste, and the address becomes /collection with no history entry', async () => {
    const h = await setup('/collection?add=1');
    await vi.waitFor(async () => {
      await settle(h);
      expect(document.querySelector('app-add-menu [role="menu"]')).not.toBeNull();
    });
    expect(dialogTitle()).toBeNull();
    expect(document.querySelectorAll('app-add-menu')).toHaveLength(1);
    await vi.waitFor(() => expect(document.activeElement?.getAttribute('data-action')).toBe('paste'));
    expect(TestBed.inject(Location).path()).toBe('/collection');
  });

  it('H-1505 /collection?add=1: the Add menu waits for the running route view transition, then opens once', async () => {
    let finish!: () => void;
    trackRouteTransition(new Promise<void>((r) => (finish = r)));
    try {
      const h = await setup('/collection?add=1');
      await vi.waitFor(async () => {
        await settle(h);
        expect(TestBed.inject(Location).path()).toBe('/collection'); // the launch was handled
      });
      await settle(h);
      expect(document.querySelector('app-add-menu')).toBeNull(); // not while the transition runs
      finish();
      await vi.waitFor(async () => {
        await settle(h);
        expect(document.querySelectorAll('app-add-menu')).toHaveLength(1);
      });
    } finally {
      finish();
    }
  });

  it('H-1505 / H-699 Back to a card dialog left through a link: it waits for the running route view transition, then opens once', async () => {
    let finish: () => void = () => undefined;
    try {
      const h = await setup('/collection');
      const id = el(h).querySelector<HTMLElement>('button.tile')!.dataset['entry']!;
      TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
      await h.navigateByUrl('/changelog');
      leaveReopenRecord(CARD_DIALOG_KIND, id);
      trackRouteTransition(new Promise<void>((r) => (finish = r)));
      TestBed.inject(Location).back();
      await vi.waitFor(async () => {
        await settle(h);
        expect(TestBed.inject(Router).url).toBe('/collection');
        expect(el(h).querySelector('button.tile')).not.toBeNull(); // the page has its data again
      });
      await new Promise((r) => setTimeout(r, 300)); // the scroll restore before the dialog is over
      await settle(h);
      expect(document.querySelector('mat-dialog-container')).toBeNull(); // not while the transition runs
      finish();
      await vi.waitFor(async () => {
        await settle(h);
        expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
      });
    } finally {
      finish();
      history.replaceState(null, '');
    }
  });

  it('SYNC-159 (c) / COLL-132 (b), (c): /collection?add=1 on an empty collection opens the menu too, over the empty state button', async () => {
    const h = await setup('/collection?add=1', { sample: null });
    await vi.waitFor(async () => {
      await settle(h);
      expect(document.querySelector('app-add-menu [role="menu"]')).not.toBeNull();
    });
    expect(el(h).querySelector('app-empty-state button')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('SYNC-159 (c) / AC 80: /collection?add=2 opens nothing and the address is left alone', async () => {
    const h = await setup('/collection?add=2');
    await settle(h, 20);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(TestBed.inject(Location).path()).toContain('add=2');
  });

  it('SYNC-159 (c) / COLL-132 (c) / SPEC-007 AC 77: card data unavailable with ?add=1: no menu, no dialog, and the parameter is removed', async () => {
    const h = await setup('/collection?add=1', { catalogError: true });
    await settle(h, 20);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(document.querySelector('app-add-menu')).toBeNull();
    expect(TestBed.inject(Location).path()).not.toContain('add=');
  });
});

describe('Add to your collection: commit landing and Undo (SPEC-003 IMP-072…075, SPEC-007 COLL-091; H-158)', () => {
  const catalog = makeCatalog(['Lightning Rush', 'Gust', 'Kennen, Heart of the Tempest']);

  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  const dlg = () => document.querySelector('mat-dialog-container');
  const snackText = () =>
    document
      .querySelector('mat-snack-bar-container [matsnackbarlabel], mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')
      ?.textContent?.trim() ?? null;
  const snackAction = () => document.querySelector<HTMLButtonElement>('mat-snack-bar-container button');
  function button(root: Element | null, label: string): HTMLButtonElement {
    const b = Array.from(root?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
      (x) => x.textContent?.trim() === label,
    );
    if (!b) throw new Error(`no "${label}" button`);
    return b;
  }

  /** Opens the Add menu with `opener`, chooses Paste (COLL-134 (a)), types the list, Continue, then the commit button. */
  async function importList(h: RouterTestingHarness, opener: HTMLElement, list: string, replace = false) {
    opener.click();
    await settle(h);
    document.querySelector<HTMLElement>('app-add-menu [data-action="paste"]')!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(dlg()?.querySelector('textarea')).toBeTruthy();
    });
    const box = dlg()!.querySelector('textarea')!;
    box.value = list;
    box.dispatchEvent(new InputEvent('input'));
    await settle(h);
    button(dlg(), 'Continue').click();
    await settle(h);
    if (replace) {
      dlg()!.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
      await settle(h);
    }
    button(dlg(), replace ? 'Replace collection' : 'Add cards').click();
    await settle(h);
  }

  const navigations = () => {
    const starts: string[] = [];
    TestBed.inject(Router).events.subscribe((e) => e instanceof NavigationStart && starts.push(e.url));
    return starts;
  };

  it('AC 43 / SPEC-007 AC 27 / IMP-072 / COLL-091: Add over an empty collection stays on /collection, the grid shows the cards, the notice reads "Added 5 copies of 2 cards." with Undo; Undo brings the empty state back', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    const starts = navigations();
    await importList(h, el(h).querySelector<HTMLElement>('app-empty-state button')!, '3 Lightning Rush\n2 Gust');
    await vi.waitFor(async () => {
      await settle(h);
      expect(dlg()).toBeNull();
      expect(text(h, '#count-line')).toBe('5 copies of 2 cards');
    });
    expect(TestBed.inject(Location).path()).toBe('/collection');
    expect(starts).toEqual([]);
    expect(snackText()).toBe('Added 5 copies of 2 cards.');
    expect(snackAction()?.textContent?.trim()).toBe('Undo');
    expect(el(h).querySelector('.banner')).toBeNull(); // no other banner
    expect(el(h).querySelectorAll('app-collection-tile').length).toBe(2);
    // IMP-072: focus goes to the floating button (the empty state's button was replaced by the grid)
    await vi.waitFor(() => expect(document.activeElement?.closest('app-page-fab')).not.toBeNull());

    snackAction()!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty');
    });
    expect(snackText()).toBe('Import undone.');
  });

  it('AC 43 / IMP-072: a failed write keeps the dialog open with the error, no notice, the address unchanged', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    const set = backend.set.bind(backend);
    vi.spyOn(backend, 'set').mockImplementation((k, v) => {
      if (k === STORAGE_KEYS.collection) throw new StorageFullError();
      set(k, v);
    });
    await importList(h, el(h).querySelector<HTMLElement>('app-empty-state button')!, '1 Gust');
    await settle(h);
    expect(dlg()).not.toBeNull();
    expect(dlg()!.querySelector('.commit-error')?.textContent).toContain("this device's storage is full");
    expect(document.querySelector('mat-snack-bar-container')).toBeNull();
    expect(TestBed.inject(Location).path()).toBe('/collection');
    vi.restoreAllMocks();
  });

  it('AC 44 / IMP-050: Replace cancelled at its confirmation stays in the dialog, writes nothing, no notice', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    await importList(h, el(h).querySelector<HTMLElement>('app-empty-state button')!, '3 Lightning Rush\n2 Gust');
    await vi.waitFor(async () => {
      await settle(h);
      expect(el(h).querySelector('app-page-fab')).not.toBeNull();
    });
    TestBed.inject(MatSnackBar).dismiss();
    await settle(h);
    const before = backend.get(STORAGE_KEYS.collection);
    await importList(h, el(h).querySelector<HTMLElement>('app-page-fab button')!, '1 Kennen, Heart of the Tempest', true);
    const confirm = document.querySelectorAll('mat-dialog-container')[1];
    expect(confirm?.textContent).toContain('2 names removed (Gust, Lightning Rush).');
    button(confirm, 'Cancel').click();
    await settle(h);
    expect(document.querySelectorAll('mat-dialog-container')).toHaveLength(1);
    expect(backend.get(STORAGE_KEYS.collection)).toBe(before);
    await settle(h, 20);
    expect(document.querySelector('mat-snack-bar-container')).toBeNull();
  });

  it('AC 45 / IMP-074: the notice survives opening Decks, and Undo works from there', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    await importList(h, el(h).querySelector<HTMLElement>('app-empty-state button')!, '1 Gust');
    await vi.waitFor(async () => {
      await settle(h);
      expect(snackText()).toBe('Added 1 copy of 1 card.');
    });
    await h.navigateByUrl('/decks');
    await settle(h);
    expect(TestBed.inject(Location).path()).toBe('/decks');
    expect(snackText()).toBe('Added 1 copy of 1 card.');
    snackAction()!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(snackText()).toBe('Import undone.');
    });
    expect(Object.keys((await stores.collection.load())!.cards)).toEqual([]);
    expect(TestBed.inject(Location).path()).toBe('/decks');
  });
});

describe('Select mode: Hide, Move to…, Remove from collection (SPEC-007 COLL-118 v0.24, SPEC-015 COPY-024, SPEC-018 FRND-047; H-833)', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
  });

  const snackText = () =>
    document
      .querySelector('mat-snack-bar-container [matsnackbarlabel], mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')
      ?.textContent?.trim() ?? null;
  const barButton = (h: RouterTestingHarness, label: string) =>
    Array.from(el(h).querySelectorAll<HTMLButtonElement>('.selection-bar button')).find(
      (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
    ) ?? null;
  const tiles = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button.tile'));
  const selectButton = (h: RouterTestingHarness) => el(h).querySelector<HTMLButtonElement>('button.select-button');

  async function startSelecting(h: RouterTestingHarness, n: number) {
    selectButton(h)!.click();
    await settle(h);
    for (const t of tiles(h).slice(0, n)) {
      t.click();
      await settle(h);
    }
  }

  it('SPEC-007 AC 56 / COLL-118 (e) (idea B): selecting a tile in Master shows "1 card selected" with a copies chip (read "1 card selected, 3 copies"), two tiles "2 cards selected", no dot', async () => {
    const h = await setup('/collection');
    await startSelecting(h, 1);
    const count = el(h).querySelector('.selection-count')!;
    expect(count.firstChild!.textContent!.trim()).toBe('1 card selected');
    expect(count.querySelector('app-meta-chip .t')!.textContent!.trim()).toMatch(/^[0-9]+ cop(y|ies)$/);
    expect(text(h, '.selection-count')).toMatch(/^1 card selected, [0-9]+ cop(y|ies)$/);
    expect(el(h).querySelector('.selection-bar')!.textContent).not.toContain('·');
    selectButton(h)!.click(); // Done
    await settle(h);
    await startSelecting(h, 2);
    expect(el(h).querySelector('.selection-count')!.firstChild!.textContent!.trim()).toBe('2 cards selected');
    expect(text(h, '.selection-count')).toMatch(/^2 cards selected, [0-9]+ cop(y|ies)$/);
  });

  it('COLL-118 (a) / (b): Select turns tiles into checkboxes; a press toggles one; Done leaves Select mode and clears it', async () => {
    const h = await setup('/collection?in=none');
    expect(selectButton(h)!.textContent?.trim()).toBe('Select');
    expect(el(h).querySelector('.selection-bar')).toBeNull();
    await startSelecting(h, 1);
    const [first, second] = tiles(h);
    expect([first.getAttribute('role'), first.getAttribute('aria-checked'), second.getAttribute('aria-checked')]).toEqual(['checkbox', 'true', 'false']);
    expect(first.getAttribute('aria-label')).toMatch(/^Select /);
    expect(el(h).querySelector('app-page-fab')).toBeNull(); // the floating button steps aside for the bar
    expect(text(h, '.selection-count')).toMatch(/^1 card selected, \d+ cop(y|ies)$/); // COLL-118 (e) v0.40: the copies chip
    expect(document.querySelector('mat-dialog-container')).toBeNull(); // no card dialog in Select mode
    selectButton(h)!.click();
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
    expect(tiles(h)[0].getAttribute('role')).toBeNull();
  });

  it('COLL-118 (e) / COLL-027 (b) / AC 84: with nothing selected the four actions (Tags… included) are aria-disabled with the reason, never silent', async () => {
    const h = await setup('/collection?in=none');
    await startSelecting(h, 0);
    // AC 84 / AC 70: Cancel, Hide from friends, Tags…, Move to…, Remove from collection, in that order.
    expect(Array.from(el(h).querySelectorAll('.selection-bar button')).map((b) => b.textContent?.trim())).toEqual([
      'Cancel',
      'Hide from friends',
      'Tags…',
      'Move to…',
      'Delete from collection…',
    ]);
    for (const label of ['Hide from friends', 'Tags…', 'Move to…', 'Delete from collection…']) {
      const b = barButton(h, label)!;
      expect([label, b.getAttribute('aria-disabled'), b.getAttribute('title')]).toEqual([label, 'true', 'Select at least one card.']);
    }
    expect(text(h, '.selection-count')).toBe('0 cards selected, 0 copies');
  });

  it('RJ 2026-12-10: in Master collection Hide, Move to… and Remove from collection all work; a card only in locked decks says why not', async () => {
    const h = await setup('/collection');
    await startSelecting(h, 1); // the sample's first card sits only in the two locked decks
    for (const label of ['Move to…', 'Delete from collection…']) {
      expect([label, barButton(h, label)!.getAttribute('aria-disabled'), barButton(h, label)!.getAttribute('title')]).toEqual([
        label,
        'true',
        'These cards are in locked decks. Unlock a deck to move or remove its cards.',
      ]);
    }
    for (const t of tiles(h).slice(1, 6)) {
      t.click();
      await settle(h);
    }
    for (const label of ['Hide from friends', 'Move to…', 'Delete from collection…']) {
      expect([label, barButton(h, label)!.getAttribute('aria-disabled')]).toEqual([label, null]);
    }
  });

  it('RJ 2026-12-10: in Master collection Remove deletes every copy of the printing, wherever it is', async () => {
    const h = await setup('/collection');
    const total = async () => Object.values((await stores.collection.load())!.cards).reduce((s, c) => s + c.quantity, 0);
    const before = await total();
    await startSelecting(h, 6); // some sample cards sit only in the locked decks: six tiles always include a free copy
    const copies = Number(/, (\d+) cop/.exec(text(h, '.selection-count')!)![1]);
    barButton(h, 'Delete from collection…')!.click();
    await settle(h);
    const dlg = document.querySelector('mat-dialog-container')!;
    expect(dlg.querySelector('h2')?.textContent?.trim()).toMatch(/^Delete \d+ cop(y|ies)\?$/);
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim().startsWith('Delete '))!.click();
    await settle(h, 10);
    // A locked deck keeps its copies (COPY-022), so at most the tiles' count leaves.
    const gone = before - (await total());
    expect(gone).toBeGreaterThan(0);
    expect(gone).toBeLessThanOrEqual(copies);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
  });

  it('FRND-047 AC 22 / (b) (f) (g): Hide on two cards writes both cardKeys, says "2 cards hidden from friends.", turns into Show and keeps the selection', async () => {
    const h = await setup('/collection?in=none');
    await startSelecting(h, 2);
    barButton(h, 'Hide from friends')!.click();
    await settle(h, 10);
    // K is the distinct cardKeys (two printings of one card are one key): the notice counts K, the store holds K.
    const n = Number(/^(\d+) cards? hidden from friends\.$/.exec(snackText() ?? '')?.[1]);
    expect([1, 2]).toContain(n);
    const hidden = Object.values((await stores.sharing.load())!.hiddenCards);
    expect(hidden).toHaveLength(n);
    expect(hidden.every((e) => e.h === true)).toBe(true);
    expect(barButton(h, 'Show to friends')).not.toBeNull();
    expect(text(h, '.selection-count')).toMatch(/^2 cards selected/);
    selectButton(h)!.click();
    await settle(h);
    expect(el(h).querySelectorAll('app-collection-tile .hidden-dot').length).toBeGreaterThanOrEqual(1);
    expect(tiles(h)[0].getAttribute('aria-label')).toMatch(/, hidden from friends$/);
  });

  it('SPEC-015 AC 23 / COPY-024 (b) / COLL-118 (i): Remove from collection confirms, removes every selected copy in one go, ends Select mode and says how many', async () => {
    const h = await setup('/collection?in=none');
    const before = Object.values((await stores.collection.load())!.cards).reduce((s, c) => s + c.quantity, 0);
    await startSelecting(h, 1);
    const copies = Number(/, (\d+) cop/.exec(text(h, '.selection-count')!)![1]);
    barButton(h, 'Delete from collection…')!.click();
    await settle(h);
    const dlg = document.querySelector('mat-dialog-container')!;
    // C19 (UI sweep 2026-12-13): "Delete 4 copies?" + "Can't be undone." (no deck or locked clause for Card Inbox).
    expect(dlg.querySelector('h2')?.textContent?.trim()).toBe(`Delete ${copies} ${copies === 1 ? 'copy' : 'copies'}?`);
    expect(dlg.textContent).toContain("Can't be undone.");
    expect(dlg.textContent).not.toContain('decks lose cards'); // Card Inbox copies are in no deck
    expect(dlg.textContent).not.toContain('Locked copies');
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim().startsWith('Delete '))!.click();
    await settle(h, 10);
    const after = Object.values((await stores.collection.load())!.cards).reduce((s, c) => s + c.quantity, 0);
    expect(before - after).toBe(copies);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
    expect(snackText()).toBe(`Deleted ${copies} ${copies === 1 ? 'copy' : 'copies'}.`);
  });

  it('SPEC-007 AC 54 / COLL-118 (a) (b): Select reads Done with aria-pressed="true"; each tile is a check box named "Select <name>, <printing code>"; Space toggles the focused tile', async () => {
    const h = await setup('/collection?in=none');
    const normal = tiles(h)[0].getAttribute('aria-label')!; // "<name>, <printing>, <copies>…"
    const [name, printing] = normal.split(', ');
    expect(selectButton(h)!.getAttribute('aria-pressed')).toBe('false');
    selectButton(h)!.click();
    await settle(h);
    expect([selectButton(h)!.textContent?.trim(), selectButton(h)!.getAttribute('aria-pressed')]).toEqual(['Done', 'true']);
    const first = tiles(h)[0];
    expect(first.getAttribute('aria-label')).toBe(`Select ${name}, ${printing}`);
    first.focus();
    first.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
    await settle(h);
    expect(tiles(h)[0].getAttribute('aria-checked')).toBe('true');
    const up = new KeyboardEvent('keyup', { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    tiles(h)[0].dispatchEvent(up);
    expect(up.defaultPrevented).toBe(true); // the button's own key-up click is cancelled: one toggle per press
    tiles(h)[0].dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
    await settle(h);
    expect(tiles(h)[0].getAttribute('aria-checked')).toBe('false');
  });

  it('H-872 / COLL-118 (b): outside Select mode a key-up Space on a tile is not cancelled (the button still opens the card dialog); in Select mode it is', async () => {
    const h = await setup('/collection?in=none');
    const space = (type: string) => new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true });
    const down = space('keydown');
    const up = space('keyup');
    tiles(h)[0].dispatchEvent(down);
    tiles(h)[0].dispatchEvent(up);
    expect([down.defaultPrevented, up.defaultPrevented]).toEqual([false, false]);
    selectButton(h)!.click();
    await settle(h);
    selectButton(h)!.click(); // Done: back out of Select mode
    await settle(h);
    const again = space('keyup');
    tiles(h)[0].dispatchEvent(again);
    expect(again.defaultPrevented).toBe(false);
    selectButton(h)!.click();
    await settle(h);
    const inSelect = space('keyup');
    tiles(h)[0].dispatchEvent(inSelect);
    expect(inSelect.defaultPrevented).toBe(true);
  });

  it('COLL-118 (c) / H-2190: an Escape that something else has used keeps the selection; an unused one ends Select mode', async () => {
    const h = await setup('/collection?in=none');
    await startSelecting(h, 2);
    tiles(h)[0].addEventListener('keydown', (e) => e.preventDefault(), { once: true });
    pressEscape(tiles(h)[0]);
    await settle(h);
    expect(text(h, '.selection-count')).toMatch(/^2 cards selected/);
    expect(tiles(h).slice(0, 2).map((t) => t.getAttribute('aria-checked'))).toEqual(['true', 'true']);
    pressEscape(tiles(h)[0]);
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
  });

  it('COLL-118 (c) / H-2190: Escape in an open filter menu closes only the menu and keeps the selection; the next Escape ends Select mode', async () => {
    const h = await setup('/collection?in=none');
    await startSelecting(h, 2);
    const type = el(h).querySelector<HTMLButtonElement>('.filter-button[data-group="cat"]')!;
    type.click();
    await settle(h);
    pressEscape(document.querySelector<HTMLElement>('.mat-mdc-menu-panel')!);
    await settle(h);
    expect(document.querySelector('.mat-mdc-menu-panel')).toBeNull();
    expect(text(h, '.selection-count')).toMatch(/^2 cards selected/);
    pressEscape(type);
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
  });

  it('COLL-118 (c) / H-2190: Escape in the search box clears its text, then leaves the box, and keeps the selection; the next Escape ends Select mode', async () => {
    const h = await setup('/collection?in=none');
    const name = tiles(h)[0].getAttribute('aria-label')!.split(', ')[0];
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    input.focus();
    input.value = name;
    input.dispatchEvent(new Event('input'));
    await settle(h, 200);
    await startSelecting(h, 1);
    input.focus();
    pressEscape(input);
    await settle(h, 200);
    expect(input.value).toBe('');
    expect(text(h, '.selection-count')).toMatch(/^1 card selected/);
    pressEscape(input);
    await settle(h);
    expect(document.activeElement).not.toBe(input);
    expect(text(h, '.selection-count')).toMatch(/^1 card selected/);
    pressEscape(document.body);
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
  });

  it('SPEC-007 AC 54 / COLL-118 (c): Escape, Cancel and switching place in the rail each leave Select mode and clear the selection', async () => {
    const h = await setup('/collection?in=none', { desktop: true });
    await startSelecting(h, 2);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
    selectButton(h)!.click();
    await settle(h);
    expect(text(h, '.selection-count')).toBe('0 cards selected, 0 copies'); // the old selection is gone

    tiles(h)[0].click();
    await settle(h);
    barButton(h, 'Cancel')!.click();
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();

    await startSelecting(h, 1);
    const master = Array.from(el(h).querySelectorAll<HTMLElement>('app-place-rail a')).find((a) =>
      a.getAttribute('aria-label')?.startsWith('Master collection'),
    )!;
    master.click();
    await settle(h);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
    expect(tiles(h)[0].getAttribute('role')).toBeNull();
  });

  it('SPEC-007 AC 115 / COLL-112 (H-1465): copies of a card the card data doesn’t have are in no place’s count, so the rail adds up to Master', async () => {
    const { catalog } = generateLargeSample(30);
    const known = Object.keys(catalog.cards)[0];
    const id = catalog.cards[known].defaultPrintingId;
    const h = await setup('/collection', {
      desktop: true,
      sample: {
        catalog,
        collection: {
          schemaVersion: 1,
          updatedAt: '2026-12-25T10:00:00.000Z',
          catalogVersion: '',
          cards: { [known]: { quantity: 4, byPrinting: { [id]: 4 } }, 'not in the catalog': { quantity: 9, byPrinting: { 'NEW-001': 9 } } },
        },
        decks: [ionDeck(JINX, 'Jinx Aggro', 1, { [known]: { [id]: 1 }, 'not in the catalog': { 'NEW-001': 2 } })],
      },
      placements: { [MAIN_BINDER]: { [known]: { [id]: 2 }, 'not in the catalog': { 'NEW-001': 3 } }, [SHOWCASE]: { [known]: { [id]: 1 } } },
    });
    const rows = Array.from(el(h).querySelectorAll('app-place-rail app-place-row')).map((r) => [
      r.querySelector('.row-name')?.textContent?.trim(),
      r.querySelector('.row-count')?.textContent?.trim(),
    ]);
    expect(rows).toEqual([['Master collection', '4'], ['Card Inbox', '0'], ['In decks', '1'], ['Main binder', '2'], ['Showcase', '1']]);
    expect(el(h).textContent).toContain('Unresolved cards');
  });

  it('SPEC-007 AC 54 / COLL-118 (a): a selected tile that a search hides is deselected', async () => {
    const h = await setup('/collection?in=none');
    const names = tiles(h).map((t) => t.getAttribute('aria-label')!.split(', ')[0]);
    const other = names.findIndex((n) => n !== names[0]);
    selectButton(h)!.click();
    await settle(h);
    tiles(h)[0].click();
    tiles(h)[other].click();
    await settle(h);
    expect(text(h, '.selection-count')).toMatch(/^2 cards selected/);
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = names[other];
    input.dispatchEvent(new Event('input'));
    await settle(h, 200);
    const shown = tiles(h).map((t) => t.getAttribute('aria-label'));
    expect(shown.every((l) => l?.includes(names[other]))).toBe(true);
    expect(text(h, '.selection-count')).toMatch(/^1 card selected/);
  });

  describe('Select all (H-2182)', () => {
    const big = () => generateLargeSample(600); // 200 cards, three printings each
    const all = (h: RouterTestingHarness) => el(h).querySelector<HTMLButtonElement>('button.select-all')!;
    const count = (h: RouterTestingHarness) => Number(/^\d+/.exec(text(h, '.selection-count')!)![0]);
    async function press(h: RouterTestingHarness, b: HTMLElement) {
      b.click();
      await settle(h);
    }
    async function search(h: RouterTestingHarness, q: string) {
      const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
      input.value = q;
      input.dispatchEvent(new Event('input'));
      await settle(h, 200);
    }

    it('COLL-118 / SPEC-007 AC 119 / H-2182: Select all selects every tile of the place, also the ones not drawn; Deselect all selects none; it is one button named by its text', async () => {
      const sample = big();
      const h = await setup('/collection', { sample });
      expect(all(h)).toBeNull(); // only in Select mode
      await startSelecting(h, 0);
      const button = all(h);
      expect(button.textContent?.trim()).toBe('Select all');
      expect(tiles(h).length).toBeLessThan(600);
      await press(h, button);
      const copies = Object.values(sample.collection.cards).reduce((s, c) => s + c.quantity, 0);
      expect(text(h, '.selection-count')).toBe(`600 cards selected, ${copies} copies`);
      expect(new Set(tiles(h).map((t) => t.getAttribute('aria-checked')))).toEqual(new Set(['true']));
      expect(all(h)).toBe(button); // the same element, so focus stays on it
      expect(button.textContent?.trim()).toBe('Deselect all');
      expect(['aria-pressed', 'aria-label', 'aria-disabled', 'disabled'].filter((a) => button.hasAttribute(a))).toEqual([]);
      await press(h, button);
      expect(text(h, '.selection-count')).toBe('0 cards selected, 0 copies');
      expect(new Set(tiles(h).map((t) => t.getAttribute('aria-checked')))).toEqual(new Set(['false']));
      expect(button.textContent?.trim()).toBe('Select all');
    });

    it('COLL-118 (a) / SPEC-007 AC 120 / H-2182: Select all takes only what the search and a filter show, and adds nothing when they are gone', async () => {
      const sample = big();
      const h = await setup('/collection?q=gambit', { sample });
      const gambits = Object.values(sample.catalog.cards).filter((c) => c.name.includes('Gambit')).length * 3;
      expect([gambits > 0, gambits < 600]).toEqual([true, true]);
      await startSelecting(h, 0);
      await press(h, all(h));
      expect(count(h)).toBe(gambits);
      expect(all(h).textContent?.trim()).toBe('Deselect all');
      await search(h, '');
      expect(count(h)).toBe(gambits);
      expect(all(h).textContent?.trim()).toBe('Select all'); // more tiles than the selected ones now
      TestBed.resetTestingModule();

      const f = await setup('/collection?cat=battlefield', { sample });
      const fields = Object.values(sample.catalog.cards).filter((c) => c.category === 'battlefield').length * 3;
      expect([fields > 0, fields < 600]).toEqual([true, true]);
      await startSelecting(f, 0);
      await press(f, all(f));
      expect(count(f)).toBe(fields);
    });

    it('COLL-118 (a) / SPEC-007 AC 120 / H-2182: a search after Select all deselects what it hides', async () => {
      const sample = big();
      const gambits = Object.values(sample.catalog.cards).filter((c) => c.name.includes('Gambit')).length * 3;
      const h = await setup('/collection', { sample });
      await startSelecting(h, 0);
      await press(h, all(h));
      expect(count(h)).toBe(600);
      await search(h, 'gambit');
      expect(count(h)).toBe(gambits);
      expect(all(h).textContent?.trim()).toBe('Deselect all');
      await search(h, '');
      expect(count(h)).toBe(gambits);
    });

    it('COLL-118 / SPEC-007 AC 119 / H-2182: with one tile pressed off it reads Select all again; the press that completes the selection makes it Deselect all', async () => {
      const h = await setup('/collection', { sample: big() });
      await startSelecting(h, 0);
      await press(h, all(h));
      await press(h, tiles(h)[1]);
      expect([count(h), all(h).textContent?.trim()]).toEqual([599, 'Select all']);
      await press(h, tiles(h)[1]);
      expect([count(h), all(h).textContent?.trim()]).toEqual([600, 'Deselect all']);
      await press(h, tiles(h)[1]);
      await press(h, all(h)); // from a partial selection it selects the rest
      expect(count(h)).toBe(600);
    });

    it('COLL-118 (c) / SPEC-007 AC 120 / H-2182: Done and Cancel after Select all leave Select mode with nothing selected', async () => {
      const h = await setup('/collection', { sample: big() });
      for (const leave of [() => selectButton(h)!, () => barButton(h, 'Cancel')!]) {
        await startSelecting(h, 0);
        expect([count(h), all(h).textContent?.trim()]).toEqual([0, 'Select all']);
        await press(h, all(h));
        expect(count(h)).toBe(600);
        await press(h, leave());
        expect(el(h).querySelector('.selection-bar')).toBeNull();
        expect(all(h)).toBeNull();
      }
    });

    it('COLL-118 / SPEC-007 AC 120 / H-2182: with no match it stays Select all, not disabled, and a press selects nothing', async () => {
      const h = await setup('/collection?q=zhonya', { sample: big() });
      await startSelecting(h, 0);
      expect([all(h).textContent?.trim(), all(h).disabled, all(h).getAttribute('aria-disabled')]).toEqual(['Select all', false, null]);
      await press(h, all(h));
      expect([count(h), all(h).textContent?.trim()]).toEqual([0, 'Select all']);
    });

    it('COLL-118 (k) / SPEC-007 AC 119 / H-2182: from 40rem it is beside Done under Sort by, before it; on phones in the selection bar between the count and the actions', async () => {
      const h = await setup('/collection', { desktop: true });
      await startSelecting(h, 0);
      expect(Array.from(el(h).querySelectorAll('.groups-end button')).map((b) => b.textContent?.trim())).toEqual(['Select all', 'Done']);
      expect(el(h).querySelectorAll('button.select-all')).toHaveLength(1);
      TestBed.resetTestingModule();

      const p = await setup('/collection', { phone: true });
      await startSelecting(p, 0);
      expect(el(p).querySelectorAll('button.select-all')).toHaveLength(1);
      expect(Array.from(el(p).querySelector('.selection-bar')!.children).slice(0, 3).map((c) => ['selection-count', 'select-all', 'selection-actions'].find((k) => c.classList.contains(k)))).toEqual(['selection-count', 'select-all', 'selection-actions']);
      const button = all(p);
      await press(p, button);
      expect(all(p)).toBe(button);
      expect(button.textContent?.trim()).toBe('Deselect all');
    });
  });

  it('SPEC-007 AC 55 / COLL-118 (i): Cancel in the Remove confirmation writes nothing and keeps the selection', async () => {
    const h = await setup('/collection?in=none');
    await startSelecting(h, 2);
    const saves = [vi.spyOn(stores.collection, 'save'), vi.spyOn(stores.folders, 'save')];
    barButton(h, 'Delete from collection…')!.click();
    await settle(h);
    const dlg = document.querySelector('mat-dialog-container')!;
    expect(dlg.querySelector('h2')?.textContent?.trim()).toMatch(/^Delete \d+ cop(y|ies)\?$/);
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Cancel')!.click();
    await settle(h, 10);
    expect(saves.map((x) => x.mock.calls.length)).toEqual([0, 0]);
    expect(text(h, '.selection-count')).toMatch(/^2 cards selected/);
    expect(tiles(h).slice(0, 2).map((t) => t.getAttribute('aria-checked'))).toEqual(['true', 'true']);
  });

  /** The unlocked sample deck (TEST-025: two locked, one unlocked) and its copies, before anything changes. */
  async function openDeck() {
    const locks = new Set(((await stores.locks.load())?.locks ?? []).map((l) => l.deckId));
    const decks = await stores.decks.list();
    const open = decks.find((d) => !locks.has(d.id))!;
    const held = (d: { copies?: Record<string, Record<string, number>> }) =>
      Object.values(d.copies ?? {}).reduce((s, by) => s + Object.values(by).reduce((t, n) => t + n, 0), 0);
    return { id: open.id, held, lockedHeld: decks.filter((d) => locks.has(d.id)).map(held) };
  }

  it('RJ 2026-12-10: In decks, Remove always confirms and adds "Some decks contain…"; Cancel writes nothing, Delete empties the unlocked deck and leaves locked decks alone', async () => {
    const h = await setup('/collection?in=decks');
    const deck = await openDeck();
    expect(tiles(h).length).toBeGreaterThan(0);
    await startSelecting(h, tiles(h).length);
    const saves = [vi.spyOn(stores.collection, 'save'), vi.spyOn(stores.folders, 'save')];
    barButton(h, 'Delete from collection…')!.click();
    await settle(h);
    let dlg = document.querySelector('mat-dialog-container')!;
    expect(dlg.querySelector('h2')?.textContent?.trim()).toMatch(/^Delete \d+ cop(y|ies)\?$/);
    // C19: the locked sample decks keep their copies, the unlocked one loses cards.
    expect(dlg.textContent).toContain("Can't be undone. Locked copies are skipped; some decks lose cards.");
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Cancel')!.click();
    await settle(h, 10);
    expect(saves.map((x) => x.mock.calls.length)).toEqual([0, 0]);
    barButton(h, 'Delete from collection…')!.click();
    await settle(h);
    dlg = document.querySelector('mat-dialog-container')!;
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim().startsWith('Delete '))!.click();
    await settle(h, 20);
    const decks = await stores.decks.list();
    expect(deck.held(decks.find((d) => d.id === deck.id)!)).toBe(0);
    const after = await openDeck();
    expect(after.lockedHeld).toEqual(deck.lockedHeld);
  });

  it('RJ 2026-12-10: In decks, Move to… Card Inbox asks "Some decks contain these cards you are about to move. Proceed?", then takes the copies out of the unlocked deck (they stay owned)', async () => {
    const h = await setup('/collection?in=decks');
    const deck = await openDeck();
    const total = async () => Object.values((await stores.collection.load())!.cards).reduce((s, c) => s + c.quantity, 0);
    const before = await total();
    await startSelecting(h, tiles(h).length);
    barButton(h, 'Move to…')!.click();
    await settle(h);
    let dlg = document.querySelector('mat-dialog-container')!;
    const dest = Array.from(dlg.querySelectorAll<HTMLLabelElement>('label.dest')).find(
      (l) => l.querySelector('.dest-name')?.textContent?.trim() === 'Card Inbox',
    )!;
    const radio = dest.querySelector<HTMLInputElement>('input[type="radio"]')!;
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(h);
    const buttons = Array.from(dlg.querySelectorAll<HTMLButtonElement>('button'));
    buttons[buttons.length - 1].click();
    await settle(h, 10);
    dlg = document.querySelector('mat-dialog-container')!;
    expect(dlg.textContent).toContain('Some decks contain these cards you are about to move. Proceed?');
    expect(dlg.textContent).toContain('Some cards are in locked decks and will be ignored.');
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Move')!.click();
    await settle(h, 20);
    const decks = await stores.decks.list();
    expect(deck.held(decks.find((d) => d.id === deck.id)!)).toBe(0);
    expect((await openDeck()).lockedHeld).toEqual(deck.lockedHeld);
    expect(await total()).toBe(before);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
  });

  it('SPEC-007 AC 54 / COLL-118 (h) / COPY-024 (a): Move to… moves the selection into a folder and ends Select mode', async () => {
    const h = await setup('/collection?in=none', { folders: true });
    await startSelecting(h, 1);
    barButton(h, 'Move to…')!.click();
    await settle(h);
    const dlg = document.querySelector('mat-dialog-container')!;
    const dest = Array.from(dlg.querySelectorAll<HTMLLabelElement>('label.dest')).find(
      (l) => l.querySelector('.dest-name')?.textContent?.trim() === 'Main binder',
    )!;
    const radio = dest.querySelector<HTMLInputElement>('input[type="radio"]')!;
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
    await settle(h);
    const buttons = Array.from(dlg.querySelectorAll<HTMLButtonElement>('button'));
    buttons[buttons.length - 1].click();
    await settle(h, 20);
    expect(el(h).querySelector('.selection-bar')).toBeNull();
    expect(Object.keys((await stores.folders.load())!.placements[MAIN_BINDER] ?? {}).length).toBeGreaterThan(0);
  });

  describe('Skip cards in decks in the question of Move to… (COLL-118 (h), COPY-024 (a), H-2196)', () => {
    const P = 'p-ion-arc';
    const DECKS = 'Some decks contain these cards you are about to move. Proceed?';
    const LOCKED = 'Some cards are in locked decks and will be ignored.';
    interface State {
      /** Copies of Ion Arc; the ones in no folder or deck are in Card Inbox. */
      own: number;
      binder?: number;
      jinx?: number;
      kennen?: number;
      /** Kennen Tempo is locked unless this says so. */
      unlocked?: boolean;
      /** Copies of Gust, all in Main binder. */
      gust?: number;
      unknown?: boolean;
      /** This kind: 1 copy in Card Inbox and all in Jinx Aggro. */
      mark?: 'f' | 'p' | 'fp';
    }

    async function open(url: string, s: State) {
      const ck = s.unknown ? 'u' : P;
      const ion = (n = 0): CopyCounts => (n ? { [ION]: { [ck]: n } } : {});
      const decks = [ionDeck(JINX, 'Jinx Aggro', 2, ion(s.jinx)), ionDeck(KENNEN, 'Kennen Tempo', 2, ion(s.kennen))];
      if (s.mark) decks[0].copyMarks = { [ION]: { [ck]: { [s.mark]: s.jinx } } };
      return setup(url, {
        sample: {
          catalog: makeCatalog(['Ion Arc', 'Gust']),
          collection: {
            schemaVersion: 1,
            updatedAt: '2026-12-26T10:00:00.000Z',
            catalogVersion: '',
            cards: {
              [ION]: { quantity: s.own, byPrinting: s.unknown ? {} : { [P]: s.own }, ...(s.mark ? { marks: { [ck]: { [s.mark]: 1 + s.jinx! } } } : {}) },
              ...(s.gust ? { gust: { quantity: s.gust, byPrinting: { 'p-gust': s.gust } } } : {}),
            },
          },
          decks,
          locks: s.unlocked ? [] : [{ deckId: KENNEN, lockedAt: '2026-12-25T10:00:00.000Z' }],
        },
        placements: { [MAIN_BINDER]: { ...ion(s.binder), ...(s.gust ? { gust: { 'p-gust': s.gust } } : {}) } },
      });
    }

    /** Copies per place: [Card Inbox, Main binder, Showcase, Jinx Aggro, Kennen Tempo]. */
    async function held(card = ION) {
      const sum = (c?: CopyCounts) => Object.values(c?.[card] ?? {}).reduce((t, n) => t + n, 0);
      const folders = (await stores.folders.load())!.placements;
      const deck = async (id: string) => sum((await stores.decks.get(id))!.copies);
      const placed = [sum(folders[MAIN_BINDER]), sum(folders[SHOWCASE]), await deck(JINX), await deck(KENNEN)];
      return [(await stores.collection.load())!.cards[card].quantity - placed.reduce((t, n) => t + n, 0), ...placed];
    }

    const dialog = () => document.querySelector<HTMLElement>('mat-dialog-container');
    const buttons = () => Array.from(dialog()?.querySelectorAll<HTMLButtonElement>('mat-dialog-actions button') ?? []);
    const labels = () => buttons().map((b) => b.textContent?.trim());
    async function answer(h: RouterTestingHarness, label: string) {
      buttons().find((b) => b.textContent?.trim() === label)!.click();
      await settle(h, 20);
    }

    /** Selects the tiles, then `moveSelected`. */
    async function move(h: RouterTestingHarness, to: string, numbers: Record<string, number> = {}, pick: (name: string) => boolean = () => true) {
      selectButton(h)!.click();
      await settle(h);
      for (const t of tiles(h).filter((x) => pick(x.getAttribute('aria-label')!))) t.click();
      await settle(h);
      await moveSelected(h, to, numbers);
    }

    /** Move to… `to`, with the numbers that differ from all copies; the question may follow. */
    async function moveSelected(h: RouterTestingHarness, to: string, numbers: Record<string, number> = {}) {
      barButton(h, 'Move to…')!.click();
      await settle(h);
      for (const [name, n] of Object.entries(numbers)) {
        const row = Array.from(dialog()!.querySelectorAll<HTMLElement>('.items li')).find((li) => li.textContent?.includes(name))!;
        while (Number(row.querySelector('.num')!.textContent) > n) {
          row.querySelector<HTMLButtonElement>('button[aria-label="Fewer copies"]')!.click();
          await settle(h);
        }
      }
      const radio = Array.from(dialog()!.querySelectorAll<HTMLLabelElement>('label.dest'))
        .find((l) => l.querySelector('.dest-name')?.textContent?.trim().startsWith(to))!
        .querySelector<HTMLInputElement>('input')!;
      radio.checked = true;
      radio.dispatchEvent(new Event('change', { bubbles: true }));
      await settle(h);
      buttons().at(-1)!.click();
      await settle(h, 10);
    }

    it('COLL-118 (h) (1), (3) / COPY-024 (a) / SPEC-007 AC 56 / H-2196: with copies in Card Inbox, a folder and a deck it asks Cancel, Skip cards in decks, Move all; Skip cards in decks moves those outside decks, says how many, ends Select mode, and Undo puts them back', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1 });
      const deck = await stores.decks.get(JINX);
      const before = await held();
      expect(before).toEqual([1, 2, 0, 1, 0]);
      await move(h, 'Showcase');
      expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe(DECKS);
      expect(dialog()!.querySelector('.confirm-note')).toBeNull();
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      expect(await held()).toEqual(before); // nothing before the answer
      await answer(h, 'Skip cards in decks');
      expect(await held()).toEqual([0, 0, 3, 1, 0]);
      expect(await stores.decks.get(JINX)).toEqual(deck);
      expect(snackText()).toBe('Moved 3 Ion Arc to Showcase.');
      expect(el(h).querySelector('.selection-bar')).toBeNull();
      document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
      await settle(h, 20);
      expect(await held()).toEqual(before);
      expect(await stores.decks.get(JINX)).toEqual(deck);
    });

    it('COLL-118 (h) (2) / SPEC-007 AC 56 / H-2196: Move all moves the deck copies too', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1 });
      await move(h, 'Card Inbox');
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      await answer(h, 'Move all');
      expect(await held()).toEqual([4, 0, 0, 0, 0]);
      expect(snackText()).toBe('Moved 3 Ion Arc to Card Inbox.');
      expect(el(h).querySelector('.selection-bar')).toBeNull();
    });

    it('COLL-118 (h) (3) / SPEC-007 AC 56 / H-2196: the lowered numbers stay the limit and copies outside decks count first; with two cards the notice counts both', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 2, gust: 2 });
      await move(h, 'Showcase', { 'Ion Arc': 3, Gust: 1 });
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      await answer(h, 'Skip cards in decks');
      expect(await held()).toEqual([0, 0, 2, 2, 0]); // 3 asked, 2 outside decks
      expect(await held('gust')).toEqual([0, 1, 1, 0, 0]);
      expect(snackText()).toBe('Moved 3 copies to Showcase.');
    });

    it('COLL-118 (h) (5) / COPY-024 (a) / H-2196: with a deck as To, Skip cards in decks gives it only what it needs, from outside decks', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1, kennen: 1, unlocked: true });
      const kennen = await stores.decks.get(KENNEN);
      await move(h, 'Jinx Aggro');
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      await answer(h, 'Skip cards in decks');
      expect(await held()).toEqual([0, 1, 0, 2, 1]);
      expect(await stores.decks.get(KENNEN)).toEqual(kennen);
      expect(snackText()).toBe('Moved 1 Ion Arc to Jinx Aggro.');
    });

    it('COLL-118 (h) (5) / SPEC-007 AC 56 / H-2196: a number that needs no deck copy asks nothing', async () => {
      const h = await open('/collection', { own: 3, binder: 2, jinx: 1 });
      await move(h, 'Card Inbox', { 'Ion Arc': 2 });
      expect(dialog()).toBeNull();
      expect(await held()).toEqual([2, 0, 0, 1, 0]);
      expect(el(h).querySelector('.selection-bar')).toBeNull();
    });

    it('COLL-118 (h) (4) / SPEC-007 AC 56 / H-2196: without copies outside decks (In decks), or with those already in the chosen place, it stays Cancel, Move', async () => {
      const d = await open('/collection?in=decks', { own: 4, binder: 2, jinx: 2 });
      await move(d, 'Card Inbox');
      expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe(DECKS);
      expect(labels()).toEqual(['Cancel', 'Move']);
      await answer(d, 'Move');
      expect(await held()).toEqual([2, 2, 0, 0, 0]);
      TestBed.inject(MatSnackBar).dismiss();
      TestBed.resetTestingModule();

      const m = await open('/collection', { own: 3, binder: 2, jinx: 1 });
      await move(m, 'Main binder');
      expect(labels()).toEqual(['Cancel', 'Move']);
      await answer(m, 'Move');
      expect(await held()).toEqual([0, 3, 0, 0, 0]);
    });

    it('COLL-118 (h) (1), (4) / COPY-024 (a) / H-2196: with locked copies too the note stays and Skip cards in decks leaves both decks alone; with only locked ones the question is the locked sentence with Cancel, Move', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1, kennen: 1 });
      await move(h, 'Showcase');
      expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe(DECKS);
      expect(dialog()!.querySelector('.confirm-note')?.textContent).toBe(LOCKED);
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      await answer(h, 'Skip cards in decks');
      expect(await held()).toEqual([0, 0, 2, 1, 1]);
      TestBed.inject(MatSnackBar).dismiss();
      TestBed.resetTestingModule();

      const l = await open('/collection', { own: 3, binder: 2, kennen: 1 });
      await move(l, 'Showcase');
      expect(dialog()!.querySelector('h2')?.textContent?.trim()).toBe(LOCKED);
      expect(labels()).toEqual(['Cancel', 'Move']);
    });

    it.each(['f', 'p', 'fp'] as const)('COLL-118 (h) (6) / COPY-108 (c) / H-2196: Skip cards in decks moves only the marked copies outside decks (%s)', async (mark) => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1, mark });
      const deck = await stores.decks.get(JINX);
      await move(h, 'Showcase', {}, (name) => /foil|promo/.test(name));
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      await answer(h, 'Skip cards in decks');
      expect(await held()).toEqual([0, 2, 1, 1, 0]);
      expect((await stores.folders.load())!.placementMarks).toEqual({ [SHOWCASE]: { [ION]: { [P]: { [mark]: 1 } } } });
      expect(await stores.decks.get(JINX)).toEqual(deck);
    });

    it('COLL-118 (h) (6) / H-2196: copies with no printing recorded follow the same rules', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1, unknown: true });
      await move(h, 'Showcase');
      expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
      await answer(h, 'Skip cards in decks');
      expect(await held()).toEqual([0, 0, 3, 1, 0]);
      expect((await stores.folders.load())!.placements[SHOWCASE]).toEqual({ [ION]: { u: 3 } });
    });

    it('COLL-118 (h) (7) / SPEC-007 AC 56 / H-2196: Cancel and Escape move nothing and keep the selection', async () => {
      const h = await open('/collection', { own: 4, binder: 2, jinx: 1 });
      const saves = [vi.spyOn(stores.folders, 'save'), vi.spyOn(stores.decks, 'update')];
      await move(h, 'Showcase');
      await answer(h, 'Cancel');
      for (const leave of ['Cancel', 'Escape']) {
        if (leave === 'Escape') {
          await moveSelected(h, 'Showcase');
          expect(labels()).toEqual(['Cancel', 'Skip cards in decks', 'Move all']);
          pressEscape(dialog()!);
          await settle(h, 20);
        }
        expect(dialog(), leave).toBeNull();
        expect(text(h, '.selection-count'), leave).toBe('1 card selected, 4 copies');
        expect(tiles(h)[0].getAttribute('aria-checked'), leave).toBe('true');
      }
      expect(saves.map((s) => s.mock.calls.length)).toEqual([0, 0]);
      expect(await held()).toEqual([1, 2, 0, 1, 0]);
      expect(snackText()).toBeNull();
    });
  });

  it('SPEC-007 COLL-113 (H-1211, idea B): a folder tab reads "Main binder | Collection | Rift Builder", Master reads "Collection | Rift Builder", and the count line has chips, no dot', async () => {
    const h = await setup(`/collection?in=${MAIN_BINDER}`, { folders: true });
    expect(TestBed.inject(Title).getTitle()).toBe('Main binder | Collection | Rift Builder');
    const line = el(h).querySelector('#count-line')!;
    expect(Array.from(line.querySelectorAll('app-meta-chip .t')).map((c) => c.textContent?.trim())).toContain('Used for decks');
    expect(line.textContent).not.toContain('·');
    expect(document.title).not.toContain('·');
    await h.navigateByUrl('/collection');
    await settle(h);
    expect(TestBed.inject(Title).getTitle()).toBe('Collection | Rift Builder');
  });

  it('FRND-045 (b) (H-833): deleting a hidden folder tombstones its entry; the folder Undo restores the folder and hides it again', async () => {
    const h = await setup(`/collection?in=${MAIN_BINDER}`, { folders: true });
    await stores.sharing.save({ schemaVersion: 1, updatedAt: '2026-12-05T10:00:00.000Z', hiddenDecks: {}, hiddenFolders: { [MAIN_BINDER]: { h: true, t: Date.now() - 1000 } }, hiddenCards: {} });
    el(h).querySelector<HTMLButtonElement>('button[aria-label="Folder actions for Main binder"]')!.click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).find((b) => b.textContent?.trim() === 'Delete folder')!.click();
    await settle(h);
    const dlg = document.querySelector('mat-dialog-container')!;
    Array.from(dlg.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Delete folder')!.click();
    await settle(h, 10);
    expect((await stores.folders.load())!.folders.some((f) => f.id === MAIN_BINDER)).toBe(false);
    expect((await stores.sharing.load())!.hiddenFolders).toEqual({});
    expect((await stores.log.load())!.sharing![`f:${MAIN_BINDER}`]).toMatchObject({ deleted: true });
    Array.from(document.querySelectorAll<HTMLButtonElement>('mat-snack-bar-container button')).find((b) => b.textContent?.trim() === 'Undo')!.click();
    await settle(h, 10);
    expect((await stores.folders.load())!.folders.some((f) => f.id === MAIN_BINDER)).toBe(true);
    expect((await stores.sharing.load())!.hiddenFolders[MAIN_BINDER]).toMatchObject({ h: true });
  });

  it('FRND-042 / FRND-046 (H-833): a folder’s ⋮ → Hide from friends marks the folder status line, with Undo', async () => {
    const h = await setup(`/collection?in=${MAIN_BINDER}`, { folders: true });
    el(h).querySelector<HTMLButtonElement>('button[aria-label="Folder actions for Main binder"]')!.click();
    await settle(h);
    const item = Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).find(
      (b) => b.textContent?.trim() === 'Hide from friends',
    )!;
    expect(item.getAttribute('title')).toBe("Friends won't see this folder or the cards in it.");
    item.click();
    await settle(h, 10);
    expect((await stores.sharing.load())!.hiddenFolders[MAIN_BINDER]).toMatchObject({ h: true });
    expect(snackText()).toBe('Hidden from friends.');
    expect(el(h).textContent).toContain('Hidden from friends');
    expect(Array.from(el(h).querySelectorAll('.deck-status')).map((e) => e.querySelector('.t')?.textContent?.trim())).toContain('Hidden from friends');
    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    await settle(h, 10);
    expect((await stores.sharing.load())!.hiddenFolders).toEqual({});
  });

  for (const [place, url] of [
    ['Master collection', '/collection'],
    ['Card Inbox', '/collection?in=none'],
    ['In decks', '/collection?in=decks'],
    ['folder Main binder', `/collection?in=${MAIN_BINDER}`],
  ] as const) {
    it(`SPEC-007 AC 58 / COLL-118 (k) desktop, ${place}: the one Select button sits in the search bar's filter row end (under Sort by), not in the page or place header; pressed it reads Done`, async () => {
      const h = await setup(url, { folders: true, binderCopy: true, desktop: true });
      const all = el(h).querySelectorAll('button.select-button');
      expect(all).toHaveLength(1);
      expect(all[0].closest('app-card-search .row--groups > .groups-end')).not.toBeNull();
      expect(el(h).querySelector('.page-header button.select-button')).toBeNull();
      expect(el(h).querySelector('.place-head button.select-button')).toBeNull();
      expect(selectButton(h)!.textContent?.trim()).toBe('Select');
      selectButton(h)!.click();
      await settle(h);
      expect([selectButton(h)!.textContent?.trim(), selectButton(h)!.getAttribute('aria-pressed')]).toEqual(['Done', 'true']);
      expect(el(h).querySelector('.selection-bar')).not.toBeNull();
    });
  }

  it('SPEC-007 AC 58 / COLL-118 (k) phone: Select stays in the heading row (unchanged), and the search bar has no filter row for it', async () => {
    for (const url of ['/collection', '/collection?in=none']) {
      const h = await setup(url, { phone: true });
      const all = el(h).querySelectorAll('button.select-button');
      expect(all).toHaveLength(1);
      expect(all[0].closest('.page-header .phone-tools')).not.toBeNull();
      expect(el(h).querySelector('app-card-search .groups-end')).toBeNull();
      TestBed.resetTestingModule();
    }
  });

  it('COLL-118 (e) phone: the count reads "<n> selected" with the "<c> copies" chip; Hide and Remove are 44 px icon buttons with names', async () => {
    const h = await setup('/collection?in=none', { phone: true });
    expect(selectButton(h)!.getAttribute('aria-label')).toBe('Select cards');
    await startSelecting(h, 1);
    expect(text(h, '.selection-count')).toMatch(/^1 selected, \d+ cop/);
    expect(el(h).querySelector('.selection-bar--phone')).not.toBeNull();
    expect(barButton(h, 'Hide from friends')!.classList).toContain('bar-icon');
    expect(barButton(h, 'Delete from collection…')!.classList).toContain('bar-icon');
    // COLL-027 (a) / AC 84 phone: Tags… is a 44 px icon button (`sell`) named "Tags…", between Hide and Move to….
    const tags = barButton(h, 'Tags…')!;
    expect(tags.classList).toContain('bar-icon');
    expect(tags.textContent?.trim()).toBe('');
    expect(tags.previousElementSibling).toBe(barButton(h, 'Hide from friends'));
    expect(tags.nextElementSibling).toBe(barButton(h, 'Move to…'));
  });
});

/**
 * H-1029 (SPEC-007 0.28 section P, COLL-126 to COLL-130; RJ 2026-12-09: "Bring the tag editor only to collection"; the
 * rest *default, proposed*): the Tags button, the Your tags dialog and the card dialog's Tags section on the page.
 */
describe('CollectionPage tag editor (H-1029)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  const tagsButton = (h: RouterTestingHarness) =>
    Array.from(el(h).querySelectorAll<HTMLButtonElement>('.page-header button')).find(
      (b) => b.textContent?.trim().endsWith('Tags') || b.getAttribute('aria-label') === 'Tags',
    ) ?? null;
  const overlay = () => document.querySelector<HTMLElement>('.cdk-overlay-container')!;
  const dialogNamed = (title: string) =>
    Array.from(document.querySelectorAll<HTMLElement>('mat-dialog-container')).find(
      (d) => d.querySelector('h2')?.textContent?.trim() === title,
    ) ?? null;
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const storedTags = () => JSON.parse(backend.get(STORAGE_KEYS.tags) ?? 'null');

  it('COLL-126 (c) / AC 62 desktop: a Tags text button beside Export CSV opens Your tags ("No tags yet."), aria-haspopup dialog', async () => {
    const h = await setup('/collection');
    const button = tagsButton(h)!;
    expect(button).not.toBeNull();
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.nextElementSibling?.textContent).toContain('Export CSV');
    button.click();
    await settle(h);
    const d = dialogNamed('Your tags')!;
    expect(d).not.toBeNull();
    expect(d.textContent).toContain('No tags yet.');
    expect(d.textContent).not.toContain('New tag'); // COLL-C5
    expect(d.querySelector('label')?.textContent?.trim()).toBe('Tag name');
    expect(d.textContent).toContain('Create tag');
    // COLL-082: the help text of the switch.
    expect(d.textContent).toContain("Doesn't count as owned in decks."); // C16
  });

  it('COLL-126 (c) / AC 62 phone: a 44 px icon button named "Tags" beside the Export CSV icon button', async () => {
    const h = await setup('/collection', { phone: true });
    const button = el(h).querySelector<HTMLButtonElement>('.phone-tools button[aria-label="Tags"]');
    expect(button).not.toBeNull();
    expect(button!.classList).toContain('more'); // the 44 px header icon button
    expect(button!.nextElementSibling?.getAttribute('aria-label')).toBe('Export CSV');
  });

  it('COLL-126 (c) / AC 62: no Tags button on the COLL-090 card-data banner, the COLL-071 banner, or with an unreadable tag store; shown on the empty collection', async () => {
    let h = await setup('/collection', { catalogError: true });
    expect(tagsButton(h)).toBeNull();
    TestBed.resetTestingModule();
    h = await setup('/collection', { corruptCollection: true });
    expect(tagsButton(h)).toBeNull();
    TestBed.resetTestingModule();
    h = await setup('/collection', { corruptTags: true });
    expect(el(h).querySelector('[data-entry]')).not.toBeNull();
    expect(tagsButton(h)).toBeNull();
    TestBed.resetTestingModule();
    h = await setup('/collection', { sample: null });
    expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty');
    expect(tagsButton(h)).not.toBeNull();
  });

  it('COLL-128 (f): with the tag store unreadable the card dialog has no Tags section', async () => {
    const h = await setup('/collection', { corruptTags: true });
    el(h).querySelector<HTMLElement>('[data-entry]')!.click();
    await settle(h);
    expect(document.querySelector('app-card-dialog')).not.toBeNull();
    expect(document.querySelector('app-card-tags')).toBeNull();
  });

  it('COLL-129 (a) / AC 72: create, assign and delete each write through TagStore.save (schemaVersion 3, a new updatedAt); the collection record is never written', async () => {
    const h = await setup('/collection');
    const save = vi.spyOn(stores.tags, 'save');
    const collectionSave = vi.spyOn(stores.collection, 'save');
    tagsButton(h)!.click();
    await settle(h);
    const d = dialogNamed('Your tags')!;
    type(d.querySelector<HTMLInputElement>('input')!, 'Trade Binder');
    d.querySelector<HTMLFormElement>('form.form')!.dispatchEvent(new Event('submit'));
    await settle(h);
    expect(save).toHaveBeenCalledTimes(1);
    const first = save.mock.calls[0][0];
    expect(first.schemaVersion).toBe(3);
    expect(first.tags.map((t) => t.label)).toEqual(['Trade Binder']);
    expect(d.textContent).toContain('No copies');
    // Close and open a tile: assign through the card dialog's Tags section.
    (d.querySelector<HTMLButtonElement>('button.done'))!.click();
    await settle(h);
    const tile = el(h).querySelector<HTMLElement>('[data-entry]')!;
    const entry = tile.getAttribute('data-entry')!;
    tile.click();
    await settle(h);
    const combo = overlay().querySelector<HTMLInputElement>('app-card-tags input[role="combobox"]')!;
    expect(combo.getAttribute('aria-expanded')).toBe('false');
    type(combo, 'tra');
    await settle(h);
    expect(combo.getAttribute('aria-expanded')).toBe('true');
    const options = Array.from(overlay().querySelectorAll<HTMLElement>('app-card-tags [role="option"]'));
    // COLL-128 (c): suggestions by key prefix, then "Create “…”" (the text is not an existing key).
    expect(options.map((o) => o.textContent?.trim())).toEqual(['Trade Binder', 'Create “tra”']);
    options[0].click();
    await settle(h);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1][0].assignments).toEqual({ [entry]: [first.tags[0].id] });
    expect(save.mock.calls[1][0].updatedAt >= first.updatedAt).toBe(true);
    expect(overlay().querySelector('app-card-tags [role="status"]')?.textContent?.trim()).toBe('Added tag “Trade Binder”.');
    // The chip with its remove button.
    expect(overlay().querySelector('app-card-tags button[aria-label="Remove tag Trade Binder"]')).not.toBeNull();
    expect(collectionSave).not.toHaveBeenCalled();
    expect(storedTags().assignments).toEqual({ [entry]: [first.tags[0].id] });
  });

  it('COLL-129 (e) / AC 72: a failed save shows "Your tags couldn\'t be saved." and the dialog shows the stored state', async () => {
    const h = await setup('/collection');
    const open = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    vi.spyOn(stores.tags, 'save').mockRejectedValue(new StorageFullError());
    tagsButton(h)!.click();
    await settle(h);
    const d = dialogNamed('Your tags')!;
    type(d.querySelector<HTMLInputElement>('input')!, 'Trade Binder');
    d.querySelector<HTMLFormElement>('form.form')!.dispatchEvent(new Event('submit'));
    await settle(h);
    expect(open.mock.calls.map((c) => c[0])).toContain("Your tags couldn't be saved.");
    expect(d.textContent).toContain('No tags yet.');
    expect(d.querySelector('li.row')).toBeNull();
  });
});

/**
 * H-1144 (SPEC-007 0.35 COLL-027, ACs 84 to 87; RJ 2026-12-10: "let's start the bulk tagging now"; the rest *default,
 * proposed*): Select mode's Tags… and the bulk Tags dialog on the page, in Card Inbox of the generated sample.
 */
describe('CollectionPage bulk tagging (COLL-027, H-1144)', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    vi.restoreAllMocks();
  });

  const tagRec = (id: string, label: string, excludeFromDecks = false): Tag => ({
    id,
    label,
    key: label.toLowerCase(),
    colour: null,
    excludeFromDecks,
    createdAt: '2026-12-01T00:00:00.000Z',
  });
  const recordOf = (tags: Tag[], assignments: Record<string, string[]>): StoredTags => ({
    schemaVersion: 3,
    updatedAt: '2026-12-01T00:00:00.000Z',
    tags,
    assignments,
  });
  const barButton = (h: RouterTestingHarness, label: string) =>
    Array.from(el(h).querySelectorAll<HTMLButtonElement>('.selection-bar button')).find(
      (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
    ) ?? null;
  const tiles = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button.tile'));
  const dialog = () => document.querySelector<HTMLElement>('app-bulk-tags-dialog');
  const primary = () => dialog()!.querySelector<HTMLButtonElement>('button.primary')!;
  const clean = (x: string | null | undefined) => (x ?? '').replace(/\s+/g, ' ').trim();
  const snackText = () =>
    document
      .querySelector('mat-snack-bar-container [matsnackbarlabel], mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')
      ?.textContent?.trim() ?? null;
  const storedTags = (): StoredTags => JSON.parse(backend.get(STORAGE_KEYS.tags) ?? 'null');
  const type = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const reasonOf = (b: HTMLButtonElement) => clean(document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent);

  /** Card Inbox with the first two tiles selected; returns their entry ids (the tag targets). */
  async function selectTwo(s: Parameters<typeof setup>[1] = {}) {
    const h = await setup('/collection?in=none', s);
    el(h).querySelector<HTMLButtonElement>('button.select-button')!.click();
    await settle(h);
    const two = tiles(h).slice(0, 2);
    for (const t of two) {
      t.click();
      await settle(h);
    }
    const entries = Array.from(el(h).querySelectorAll('[data-entry]'))
      .slice(0, 2)
      .map((e) => e.getAttribute('data-entry')!);
    return { h, entries };
  }
  /** The first two Card Inbox entries of the generated sample (to seed tags on them). */
  async function firstEntries(): Promise<string[]> {
    const h = await setup('/collection?in=none');
    const out = Array.from(el(h).querySelectorAll('[data-entry]'))
      .slice(0, 2)
      .map((e) => e.getAttribute('data-entry')!);
    TestBed.resetTestingModule();
    return out;
  }
  async function openDialog(h: RouterTestingHarness) {
    barButton(h, 'Tags…')!.click();
    await settle(h);
    expect(dialog()).not.toBeNull();
  }

  it('COLL-027 AC 84 desktop: Tags… opens "Tags for 2 cards"; Create “trade bait” picks without writing; Add to 2 cards writes once, notice with Undo, Select mode and focus stay; Undo removes it all', async () => {
    const { h, entries } = await selectTwo();
    const count = text(h, '.selection-count')!;
    const tags = barButton(h, 'Tags…')!;
    expect([tags.getAttribute('aria-disabled'), tags.getAttribute('aria-haspopup')]).toEqual([null, 'dialog']);
    const save = vi.spyOn(stores.tags, 'save');
    const collectionSave = vi.spyOn(stores.collection, 'save');
    await openDialog(h);
    const d = dialog()!;
    expect(clean(d.querySelector('h2')?.textContent)).toBe('Tags for 2 cards');
    expect(d.querySelector('.lead')).toBeNull(); // C17: the title says it
    expect(clean(d.textContent)).not.toContain('selected. A tag goes on');
    const radios = Array.from(d.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.map((r) => [clean(r.closest('label')?.textContent), r.checked])).toEqual([
      ['Add', true],
      ['Remove', false],
    ]);
    expect(clean(d.querySelector('legend')?.textContent)).toBe('What to do');
    const combo = d.querySelector<HTMLInputElement>('input[role="combobox"]')!;
    expect(clean(d.querySelector(`label[for="${combo.id}"]`)?.textContent)).toBe('Tag');
    expect(Array.from(d.querySelectorAll('button')).map((b) => clean(b.textContent))).toEqual(['Cancel', 'Add to 2 cards']);
    expect([primary().getAttribute('aria-disabled'), reasonOf(primary())]).toEqual(['true', 'Pick a tag.']);

    type(combo, 'trade bait');
    await settle(h);
    const options = Array.from(d.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(options.map((o) => clean(o.textContent))).toEqual(['Create “trade bait”']);
    options[0].click();
    await settle(h);
    expect(clean(d.querySelector('.chip-label')?.textContent)).toBe('trade bait');
    expect(clean(d.querySelector('.on')?.textContent)).toBe('On 0 of 2 selected cards.');
    expect(d.querySelector('button[aria-label="Clear tag"]')).not.toBeNull();
    expect(primary().getAttribute('aria-disabled')).toBeNull();
    expect(save).not.toHaveBeenCalled(); // choosing does not write

    primary().click();
    await settle(h, 10);
    expect(save).toHaveBeenCalledTimes(1);
    const written = save.mock.calls[0][0];
    expect(written.schemaVersion).toBe(3);
    expect(written.tags).toHaveLength(1);
    expect(written.tags[0]).toMatchObject({ label: 'trade bait', excludeFromDecks: false, colour: null });
    expect(written.tags[0].id).toMatch(/^t_[0-9A-Za-z]{6}$/);
    expect(written.assignments).toEqual({ [entries[0]]: [written.tags[0].id], [entries[1]]: [written.tags[0].id] });
    expect(collectionSave).not.toHaveBeenCalled();
    expect(dialog()).toBeNull();
    expect(snackText()).toBe('Tag “trade bait” added to 2 cards.');
    expect(clean(document.querySelector('mat-snack-bar-container button')?.textContent)).toBe('Undo');
    // COLL-027 (h): Select mode stays with the same selection; focus back on Tags….
    expect(text(h, '.selection-count')).toBe(count);
    await vi.waitFor(() => expect(document.activeElement).toBe(barButton(h, 'Tags…')));
    // (j): no tile shows a tag.
    expect(el(h).querySelector('app-collection-tile')?.textContent).not.toContain('trade bait');

    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    await settle(h, 10);
    expect(save).toHaveBeenCalledTimes(2);
    expect(storedTags()).toMatchObject({ tags: [], assignments: {} });
  });

  it('COLL-027 AC 85: Remove lists the selection\'s tags in key order; removing Trade bait writes once with "… removed from 1 card. 1 didn\'t have it."; Undo puts it back', async () => {
    const [a, b] = await firstEntries();
    const { h } = await selectTwo({
      tags: recordOf([tagRec('t_staple', 'Staples'), tagRec('t_trade0', 'Trade bait')], { [a]: ['t_staple', 't_trade0'], [b]: ['t_staple'] }),
    });
    await openDialog(h);
    const d = dialog()!;
    d.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
    await settle(h);
    const opts = Array.from(d.querySelectorAll<HTMLLabelElement>('label[data-tag]'));
    expect(opts.map((o) => spokenText(o))).toEqual(['Staples, on 2 of 2 cards', 'Trade bait, on 1 of 2 cards']);
    expect(clean(primary().textContent)).toBe('Remove from 2 cards');
    expect([primary().getAttribute('aria-disabled'), reasonOf(primary())]).toEqual(['true', 'Pick a tag.']);
    opts[1].querySelector('input')!.click();
    await settle(h);
    expect(primary().getAttribute('aria-disabled')).toBeNull();
    const save = vi.spyOn(stores.tags, 'save');
    primary().click();
    await settle(h, 10);
    expect(save).toHaveBeenCalledTimes(1);
    expect(storedTags().assignments).toEqual({ [a]: ['t_staple'], [b]: ['t_staple'] });
    expect(snackText()).toBe("Tag “Trade bait” removed from 1 card. 1 didn't have it.");
    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    await settle(h, 10);
    expect(storedTags().assignments).toEqual({ [a]: ['t_staple', 't_trade0'], [b]: ['t_staple'] });
  });

  it('COLL-027 AC 85: Add with a tag both have says "Already tagged."; Remove with no tags says "None of the selected cards has a tag."', async () => {
    const [a, b] = await firstEntries();
    let { h } = await selectTwo({ tags: recordOf([tagRec('t_staple', 'Staples')], { [a]: ['t_staple'], [b]: ['t_staple'] }) });
    await openDialog(h);
    let d = dialog()!;
    type(d.querySelector<HTMLInputElement>('input[role="combobox"]')!, 'sta');
    await settle(h);
    d.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(h);
    expect(clean(d.querySelector('.on')?.textContent)).toBe('On 2 of 2 selected cards.');
    expect([primary().getAttribute('aria-disabled'), reasonOf(primary())]).toEqual(['true', 'Already tagged.']);
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    TestBed.resetTestingModule();
    ({ h } = await selectTwo());
    await openDialog(h);
    d = dialog()!;
    d.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click();
    await settle(h);
    expect(clean(d.querySelector('.none')?.textContent)).toBe('None of the selected cards has a tag.');
    expect([primary().getAttribute('aria-disabled'), reasonOf(primary())]).toEqual(['true', 'None of the selected cards has a tag.']);
  });

  it('COLL-027 AC 86: a target at 20 tags is skipped ("1 already has 20 tags."); with both full nothing is written and the dialog says "Every selected card already has 20 tags."', async () => {
    const [a, b] = await firstEntries();
    const fill = Array.from({ length: 20 }, (_, i) => tagRec(`t_f${String(i).padStart(5, '0')}`, `fill ${i}`));
    const sell = tagRec('t_sell00', 'Sell');
    let { h } = await selectTwo({ tags: recordOf([...fill, sell], { [b]: fill.map((t) => t.id), [a]: [fill[0].id, fill[1].id] }) });
    await openDialog(h);
    let d = dialog()!;
    type(d.querySelector<HTMLInputElement>('input[role="combobox"]')!, 'sell');
    await settle(h);
    d.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(h);
    primary().click();
    await settle(h, 10);
    expect(storedTags().assignments[a]).toContain('t_sell00');
    expect(storedTags().assignments[b]).not.toContain('t_sell00');
    expect(snackText()).toBe('Tag “Sell” added to 1 card. 1 already has 20 tags.');
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    TestBed.resetTestingModule();

    ({ h } = await selectTwo({ tags: recordOf([...fill, sell], { [a]: fill.map((t) => t.id), [b]: fill.map((t) => t.id) }) }));
    const save = vi.spyOn(stores.tags, 'save');
    await openDialog(h);
    d = dialog()!;
    const combo = d.querySelector<HTMLInputElement>('input[role="combobox"]')!;
    type(combo, 'brand new');
    await settle(h);
    d.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(h);
    primary().click();
    await settle(h, 10);
    expect(save).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
    const alert = d.querySelector('[role="alert"]')!;
    expect(clean(alert.textContent)).toBe('Every selected card already has 20 tags.');
    expect(combo.getAttribute('aria-describedby')).toBe(alert.id);
    expect(storedTags().tags).toHaveLength(21); // no tag created
  });

  it('COLL-027 AC 86 mixed case: one target carries Sell and the other has 20 tags: the primary is enabled (on 1 of 2), pressing it writes nothing and shows "Can\'t add (20-tag limit)."', async () => {
    const [a, b] = await firstEntries();
    const fill = Array.from({ length: 20 }, (_, i) => tagRec(`t_f${String(i).padStart(5, '0')}`, `fill ${i}`));
    const sell = tagRec('t_sell00', 'Sell');
    const { h } = await selectTwo({ tags: recordOf([...fill, sell], { [a]: ['t_sell00'], [b]: fill.map((t) => t.id) }) });
    const save = vi.spyOn(stores.tags, 'save');
    await openDialog(h);
    const d = dialog()!;
    type(d.querySelector<HTMLInputElement>('input[role="combobox"]')!, 'sell');
    await settle(h);
    d.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(h);
    expect(d.textContent).toContain('On 1 of 2 selected cards.');
    expect(primary().getAttribute('aria-disabled')).not.toBe('true');
    primary().click();
    await settle(h, 10);
    expect(save).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
    expect(clean(d.querySelector('[role="alert"]')?.textContent)).toBe("Can't add (20-tag limit).");
    expect(storedTags().tags).toHaveLength(21);
  });

  it('COLL-027 AC 87: an excluded tag asks first ("… will no longer count in your decks.", Cancel focused, Add tag); Cancel writes nothing and keeps the dialog', async () => {
    const { h } = await selectTwo({ tags: recordOf([tagRec('t_sell00', 'Sell', true)], {}) });
    const save = vi.spyOn(stores.tags, 'save');
    await openDialog(h);
    const d = dialog()!;
    type(d.querySelector<HTMLInputElement>('input[role="combobox"]')!, 'sell');
    await settle(h);
    d.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(h);
    expect(d.textContent).toContain('Excluded from decks');
    primary().click();
    await settle(h);
    const confirm = document.querySelector<HTMLElement>('app-confirm-dialog')!;
    expect(confirm).not.toBeNull();
    expect(clean(confirm.textContent)).toMatch(/^\d+ cop(y|ies) of 2 cards will no longer count in your decks\./);
    const buttons = Array.from(confirm.querySelectorAll<HTMLButtonElement>('button'));
    expect(buttons.map((x) => clean(x.textContent))).toEqual(['Cancel', 'Add tag']);
    await vi.waitFor(() => expect(document.activeElement).toBe(buttons[0]));
    buttons[0].click();
    await settle(h, 10);
    expect(save).not.toHaveBeenCalled();
    expect(dialog()).not.toBeNull();
    primary().click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLButtonElement>('app-confirm-dialog button')).find((x) => clean(x.textContent) === 'Add tag')!.click();
    await settle(h, 10);
    expect(save).toHaveBeenCalledTimes(1);
    expect(snackText()).toBe('Tag “Sell” added to 2 cards.');
  });

  it('COLL-027 AC 87: a failed save shows "Your tags couldn\'t be saved." and the dialog stays open with the mode and the pick kept', async () => {
    const { h } = await selectTwo();
    const open = vi.spyOn(TestBed.inject(MatSnackBar), 'open');
    vi.spyOn(stores.tags, 'save').mockRejectedValue(new StorageFullError());
    await openDialog(h);
    const d = dialog()!;
    type(d.querySelector<HTMLInputElement>('input[role="combobox"]')!, 'trade bait');
    await settle(h);
    d.querySelector<HTMLElement>('[role="option"]')!.click();
    await settle(h);
    primary().click();
    await settle(h, 10);
    expect(open.mock.calls.map((c) => c[0])).toContain("Your tags couldn't be saved.");
    expect(open.mock.calls.map((c) => c[0])).not.toContain('Tag “trade bait” added to 2 cards.');
    expect(dialog()).not.toBeNull();
    expect(d.querySelector<HTMLInputElement>('input[type="radio"]')!.checked).toBe(true);
    expect(clean(d.querySelector('.chip-label')?.textContent)).toBe('trade bait');
  });

  it('COLL-027 (a) / AC 87: with the tag store unreadable (COLL-071) neither the header Tags nor Select mode\'s Tags… shows', async () => {
    const { h } = await selectTwo({ corruptTags: true });
    expect(el(h).querySelector('.selection-bar')).not.toBeNull();
    expect(barButton(h, 'Tags…')).toBeNull();
    expect(Array.from(el(h).querySelectorAll('.page-header button')).some((b) => clean(b.textContent).endsWith('Tags'))).toBe(false);
  });
});

describe('H-1106 Search for a card commits the list as an Add (SPEC-003 IMP-082 (c), ACs 60 to 63; SPEC-014 SEARCH-065 AC 23h)', () => {
  // AC 52's decks: Jinx Aggro (oldest) and Kennen Tempo, each needing 2 Ion Arc and holding none.
  const catalog = makeCatalog(['Ion Arc', 'Gust', 'Kennen, Heart of the Tempest']);
  const ionPrinting = catalog.cards['ion arc'].defaultPrintingId;
  const gustPrinting = catalog.cards['gust'].defaultPrintingId;
  const ion = { cardKey: 'ion arc', name: 'Ion Arc', qty: 2 };
  const decks = [
    { ...sampleDeck(1, 'Jinx Aggro', [ion]), createdAt: '2026-11-01T00:00:00.000Z' },
    { ...sampleDeck(2, 'Kennen Tempo', [ion]), createdAt: '2026-11-10T00:00:00.000Z' },
  ];

  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    document.documentElement.classList.remove('has-fab');
    vi.restoreAllMocks();
  });

  const search = () => document.querySelector<HTMLElement>('app-collection-add-dialog');
  const snackText = () =>
    document
      .querySelector('mat-snack-bar-container [matsnackbarlabel], mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')
      ?.textContent?.trim() ?? null;
  const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  function button(root: Element | null, label: string): HTMLButtonElement {
    const b = Array.from(root?.querySelectorAll<HTMLButtonElement>('button') ?? []).find((x) => clean(x.textContent) === label);
    if (!b) throw new Error(`no "${label}" button`);
    return b;
  }

  /** The empty state's button → the Add menu → Search for a card, then `taps` "Add 1" presses per printing. */
  async function openSearch(h: RouterTestingHarness, taps: [string, number][]) {
    el(h).querySelector<HTMLElement>('app-empty-state button, app-page-fab button')!.click();
    await settle(h);
    document.querySelector<HTMLElement>('app-add-menu [data-action="search"]')!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()).not.toBeNull();
    });
    for (const [printingId, n] of taps)
      for (let i = 0; i < n; i++) {
        search()!.querySelector<HTMLButtonElement>(`li.result[data-printing="${printingId}"] .half--add`)!.click();
        await settle(h);
      }
  }

  it('SPEC-003 AC 60 / IMP-082 (c) / IMP-081: Add 3 copies opens "Fill your decks?" inside the search (no review, no Add / Replace), nothing written before; Add and fill decks writes once with the notice and Undo', async () => {
    const h = await setup('/collection', { sample: { catalog, decks, locks: [] } });
    await openSearch(h, [[ionPrinting, 3]]);
    const before = backend.get(STORAGE_KEYS.collection);
    button(search(), 'Add 3 copies').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(clean(search()?.querySelector('.fill-heading')?.textContent)).toBe('Fill your decks?');
    });
    expect(document.querySelector('app-import-dialog')).toBeNull(); // no review step, no mode choice
    expect(clean(search()!.querySelector('.fill-total')?.textContent)).toBe('3 copies into 2 decks.');
    expect(
      Array.from(search()!.querySelectorAll('.fill-deck')).map((d) => [
        clean(d.querySelector('.fill-deck-name')?.textContent),
        spokenText(d.querySelector('.fill-rows li')),
      ]),
    ).toEqual([
      ['Jinx Aggro', 'Ion Arc, 2, from Card Inbox'],
      ['Kennen Tempo', 'Ion Arc, 1, from Card Inbox'],
    ]);
    expect(backend.get(STORAGE_KEYS.collection)).toBe(before); // nothing written before the answer
    button(search(), 'Add and fill decks').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()).toBeNull();
    });
    expect(snackText()).toBe('Added 3 copies of 1 card. 3 copies went into 2 decks.');
    expect(TestBed.inject(Location).path()).toBe('/collection');
    const saved = (await stores.collection.load())!;
    expect(saved.cards['ion arc']).toEqual({ quantity: 3, byPrinting: { [ionPrinting]: 3 } });
    await vi.waitFor(() => expect(document.activeElement?.closest('app-page-fab')).not.toBeNull());
  });

  it('SPEC-003 AC 62 / IMP-081 (c): Back returns to the list with every count kept and nothing written; Add without filling puts the copies in Card Inbox with "Added 3 copies of 1 card."', async () => {
    const h = await setup('/collection', { sample: { catalog, decks, locks: [] } });
    await openSearch(h, [[ionPrinting, 3]]);
    const before = backend.get(STORAGE_KEYS.collection);
    button(search(), 'Add 3 copies').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()?.querySelector('.fill-heading')).not.toBeNull();
    });
    button(search(), 'Back').click();
    await settle(h);
    expect(search()!.querySelector('.fill-heading')).toBeNull();
    expect(clean(search()!.querySelector(`li.result[data-printing="${ionPrinting}"] app-count-badge`)?.textContent)).toBe('×3');
    expect(clean(search()!.querySelector('.foot .totals')?.textContent)).toBe('3 copies of 1 card');
    expect(backend.get(STORAGE_KEYS.collection)).toBe(before);
    button(search(), 'Add 3 copies').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()?.querySelector('.fill-heading')).not.toBeNull();
    });
    button(search(), 'Add without filling').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()).toBeNull();
    });
    expect(snackText()).toBe('Added 3 copies of 1 card.');
    expect((await stores.collection.load())!.cards['ion arc']).toEqual({ quantity: 3, byPrinting: { [ionPrinting]: 3 } });
  });

  it('SPEC-003 AC 61 / SEARCH-065 AC 23h: with no short deck the list is written at once, each copy under its printing, "Added 3 copies of 2 cards." with Undo; Undo restores', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    await openSearch(h, [
      [ionPrinting, 2],
      [gustPrinting, 1],
    ]);
    button(search(), 'Add 3 copies').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()).toBeNull();
    });
    expect(snackText()).toBe('Added 3 copies of 2 cards.');
    const saved = (await stores.collection.load())!;
    expect(saved.cards['ion arc']).toEqual({ quantity: 2, byPrinting: { [ionPrinting]: 2 } });
    expect(saved.cards['gust']).toEqual({ quantity: 1, byPrinting: { [gustPrinting]: 1 } });
    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty');
    });
  });

  it('SPEC-003 AC 62 / IMP-072 / IMP-080: a failed write shows "Couldn\'t save your collection. It wasn\'t changed. Try again." in the search, keeps the list, no notice', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    await openSearch(h, [[ionPrinting, 3]]);
    const set = backend.set.bind(backend);
    vi.spyOn(backend, 'set').mockImplementation((k, v) => {
      if (k === STORAGE_KEYS.collection) throw new Error('write failed');
      set(k, v);
    });
    button(search(), 'Add 3 copies').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(clean(search()?.querySelector('.commit-error')?.textContent)).toBe("Couldn't save your collection. It wasn't changed. Try again.");
    });
    expect(clean(search()!.querySelector('.foot .totals')?.textContent)).toBe('3 copies of 1 card');
    expect(document.querySelector('mat-snack-bar-container')).toBeNull();
    expect(await stores.collection.load()).toBeNull();
  });

  /** The search adds 2 Ion Arc to the 1 owned (or to an empty collection) and is closed with Escape while the write is held open. */
  async function closeWhileSaving(o: { fails?: boolean; empty?: boolean } = {}) {
    const collection = makeCollection({ byPrinting: { 'Ion Arc': { [ionPrinting]: 1 } } });
    const h = await setup('/collection', { sample: o.empty ? { catalog } : { catalog, collection } });
    expect(text(h, '#count-line')).toBe(o.empty ? null : '1 copy of 1 card');
    const before = backend.get(STORAGE_KEYS.collection);
    await openSearch(h, [[ionPrinting, 2]]);
    const { spy, finish } = holdSave(o.fails);
    button(search(), 'Add 2 copies').click();
    await vi.waitFor(async () => {
      await settle(h);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(clean(search()?.querySelector('.commit')?.textContent)).toBe('Saving…');
    });
    pressEscape(search()!);
    await vi.waitFor(async () => {
      await settle(h);
      expect(search()).toBeNull();
      expect(document.activeElement?.closest(o.empty ? 'app-empty-state' : 'app-page-fab')).toBeTruthy();
    });
    expect(document.querySelector('app-confirm-dialog')).toBeNull();
    expect(snackText()).toBeNull();
    expect(backend.get(STORAGE_KEYS.collection)).toBe(before); // still being written
    return { h, spy, before, finish };
  }

  it('SEARCH-065 (e) / SPEC-014 AC 36: closed while it saves, the write runs once and "Added 2 copies of 1 card." shows with Undo; the page shows the 2 new copies', async () => {
    const { h, spy, finish } = await closeWhileSaving();
    finish();
    await vi.waitFor(async () => {
      await settle(h);
      expect(snackText()).toBe('Added 2 copies of 1 card.');
      expect(text(h, '#count-line')).toBe('3 copies of 1 card');
    });
    expect(noticeButtons()).toEqual(['Undo']);
    expect(spy).toHaveBeenCalledTimes(1);
    expect((await stores.collection.load())!.cards).toEqual({ 'ion arc': { quantity: 3, byPrinting: { [ionPrinting]: 3 } } });
  });

  it('SEARCH-065 (e) / SPEC-014 AC 36 / IMP-080: closed while it saves and the write then fails: the page shows its message as a notice with no Undo, and nothing is added', async () => {
    const { h, spy, before, finish } = await closeWhileSaving({ fails: true });
    finish();
    await vi.waitFor(async () => {
      await settle(h);
      expect(snackText()).toBe("Couldn't save your collection. It wasn't changed. Try again.");
    });
    expect(noticeButtons()).toEqual(['OK']);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(backend.get(STORAGE_KEYS.collection)).toBe(before);
    expect(text(h, '#count-line')).toBe('1 copy of 1 card');
  });

  it('SEARCH-065 (e) / SPEC-014 AC 36 (H-1956): closed while it saves on an empty collection: once the cards show, focus goes from the empty state\'s button to the floating button', async () => {
    const { h, finish } = await closeWhileSaving({ empty: true });
    finish();
    await vi.waitFor(async () => {
      await settle(h);
      expect(text(h, '#count-line')).toBe('2 copies of 1 card');
      expect(document.activeElement?.closest('app-page-fab')).toBeTruthy();
    });
  });

  for (const where of ['a field', '<body>'] as const) {
    it(`SEARCH-065 (e) / SPEC-014 AC 36 (H-1956): focus moved to ${where} before the cards show on an empty collection stays there`, async () => {
      const { h, finish } = await closeWhileSaving({ empty: true });
      const field = document.body.appendChild(document.createElement('input'));
      try {
        if (where === 'a field') field.focus();
        else (document.activeElement as HTMLElement).blur();
        const target = where === 'a field' ? field : document.body;
        expect(document.activeElement).toBe(target);
        finish();
        await vi.waitFor(async () => {
          await settle(h);
          expect(text(h, '#count-line')).toBe('2 copies of 1 card');
          expect(snackText()).toBe('Added 2 copies of 1 card.');
        });
        await settle(h, 50); // past any later reload
        expect(document.activeElement).toBe(target);
      } finally {
        field.remove();
      }
    });
  }
});

describe('H-1101 Set checklist from the Add menu (SPEC-007 COLL-134 (h), AC 116; SPEC-003 IMP-086, AC 90)', () => {
  const base = makeCatalog(['Ion Arc', 'Gust']);
  const catalog = { ...base, sets: [{ code: 'OGN', name: 'Origins', setOrder: 1, releaseStatus: 'released' as const, printingCount: 2 }] };
  const ion = catalog.cards['ion arc'].defaultPrintingId;
  const gust = catalog.cards['gust'].defaultPrintingId;
  const decks = [sampleDeck(1, 'Jinx Aggro', [{ cardKey: 'ion arc', name: 'Ion Arc', qty: 2 }])];

  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    document.documentElement.classList.remove('has-fab');
    vi.restoreAllMocks();
  });

  const list = () => document.querySelector<HTMLElement>('app-set-checklist-dialog');
  const snack = () =>
    document
      .querySelector('mat-snack-bar-container [matsnackbarlabel], mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')
      ?.textContent?.trim() ?? null;
  const press = (label: string) => {
    const b = Array.from(list()!.querySelectorAll<HTMLButtonElement>('button')).find((x) => x.textContent?.trim() === label);
    expect(b, label).toBeDefined();
    b!.click();
  };
  const until = (h: RouterTestingHarness, ok: () => void) =>
    vi.waitFor(async () => {
      await settle(h);
      ok();
    });

  async function choose(h: RouterTestingHarness) {
    el(h).querySelector<HTMLElement>('app-empty-state button, app-page-fab button')!.click();
    await settle(h);
    document.querySelector<HTMLElement>('app-add-menu [data-action="checklist"]')!.click();
  }
  async function tap(h: RouterTestingHarness, printingId: string, times: number) {
    for (let i = 0; i < times; i++) {
      list()!.querySelector<HTMLButtonElement>(`.set-grid li[data-printing="${printingId}"] .hit`)!.click();
      await settle(h);
    }
  }

  it('COLL-134 (h) / AC 116: Set checklist opens titled "Set checklist"; nothing is written; closing returns focus to the button that opened it', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    await choose(h);
    await until(h, () => expect(list()?.querySelector('h2')?.textContent?.trim()).toBe('Set checklist'));
    expect(await stores.collection.load()).toBeNull();
    list()!.querySelector<HTMLElement>('.close-button')!.click();
    await until(h, () => {
      expect(list()).toBeNull();
      expect(document.activeElement?.textContent?.trim()).toBe('Add to your collection');
    });
  });

  it('SEARCH-075 (b) / AC 29: the set picked is kept in the view state beside the search, opens next time, and is gone once this device is cleared (sign-out, SYNC-091)', async () => {
    const two = {
      ...catalog,
      sets: [...catalog.sets, { ...catalog.sets[0], code: 'RAD', name: 'Radiance', setOrder: 2 }],
      printings: { ...catalog.printings, [gust]: { ...catalog.printings[gust], setCode: 'RAD' } },
    };
    const shown = () => list()?.querySelector('.set-grid')?.getAttribute('aria-label');
    const close = async (h: RouterTestingHarness) => {
      list()!.querySelector<HTMLElement>('.close-button')!.click();
      await until(h, () => expect(list()).toBeNull());
    };
    const h = await setup('/collection', { sample: { catalog: two } });
    await stores.viewState.save({ schemaVersion: 2, updatedAt: '2026-12-25T00:00:00.000Z', query: { tags: { ids: [], mode: 'any' }, text: 'ion' } });
    await choose(h);
    await until(h, () => expect(shown()).toBe('Origins'));
    list()!.querySelector<HTMLElement>('.set-select .mat-mdc-select-trigger')!.click();
    await settle(h);
    Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find((o) => o.textContent?.includes('Radiance'))!.click();
    await until(h, () => expect(shown()).toBe('Radiance'));
    await vi.waitFor(async () => expect(await stores.viewState.load()).toMatchObject({ checklistSet: 'RAD', query: { text: 'ion' } }));
    await close(h);
    await choose(h);
    await until(h, () => expect(shown()).toBe('Radiance'));
    await close(h);
    await stores.raw.clearAll();
    expect(await stores.viewState.load()).toBeNull();
    await choose(h);
    await until(h, () => expect(shown()).toBe('Origins'));
  });

  it('SEARCH-075 (b) / SEARCH-071: saving a search keeps the checklist\'s set', async () => {
    const h = await setup('/collection');
    await stores.viewState.save({ schemaVersion: 2, updatedAt: '2026-12-25T00:00:00.000Z', query: { tags: { ids: [], mode: 'any' } }, checklistSet: 'RAD' });
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'ash';
    input.dispatchEvent(new Event('input'));
    await settle(h, 200);
    await vi.waitFor(async () => expect(await stores.viewState.load()).toMatchObject({ checklistSet: 'RAD', query: { text: 'ash' } }));
  });

  it('COLL-134 (h) / AC 116: card data that does not load shows the error notice and no screen', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    vi.spyOn(TestBed.inject(CardData), 'loadSnapshotCatalog').mockResolvedValue({ status: 'error' });
    await choose(h);
    await until(h, () => expect(snack()).toBe(COMMIT_TEXT.catalogError));
    expect(list()).toBeNull();
  });

  it('IMP-086 / AC 90: Add 4 copies asks "Fill your decks?" in the checklist; Back keeps the counts; Add and fill decks writes once, "Added 4 copies of 2 cards. 2 copies went into 1 deck."; Undo restores', async () => {
    const h = await setup('/collection', { sample: { catalog, decks, locks: [] } });
    await choose(h);
    await until(h, () => expect(list()).not.toBeNull());
    await tap(h, ion, 3);
    await tap(h, gust, 1);
    press('Add 4 copies');
    await until(h, () => expect(list()!.querySelector('.fill-heading')?.textContent?.trim()).toBe('Fill your decks?'));
    expect(await stores.collection.load()).toBeNull();
    press('Back');
    await settle(h);
    expect(list()!.querySelector(`li[data-printing="${ion}"] .badge`)?.textContent?.trim()).toBe('×3');
    press('Add 4 copies');
    await until(h, () => expect(list()!.querySelector('.fill-heading')).not.toBeNull());
    press('Add and fill decks');
    await until(h, () => expect(list()).toBeNull());
    expect(snack()).toBe('Added 4 copies of 2 cards. 2 copies went into 1 deck.');
    const saved = (await stores.collection.load())!;
    expect(saved.cards['ion arc']).toEqual({ quantity: 3, byPrinting: { [ion]: 3 } });
    expect(saved.cards['gust']).toEqual({ quantity: 1, byPrinting: { [gust]: 1 } });
    document.querySelector<HTMLButtonElement>('mat-snack-bar-container button')!.click();
    await until(h, () => expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty'));
  });

  it('SEARCH-076 (c), CARD-088, IMP-086: "Own" on a stand-in counts the copies under its old id too; an added one is saved under the stand-in\'s id', async () => {
    const OLD = 'SFD-R99';
    const view = withStandIns(REAL, listDoc({ was: { [OLD]: R01 } })).view;
    const ids = [...view.cards[FURY].printingIds, OLD];
    const one = {
      ...view,
      sets: view.sets.filter((s) => s.code === 'SFD'),
      cards: { [FURY]: view.cards[FURY] },
      printings: Object.fromEntries(ids.map((id) => [id, view.printings[id]])),
    };
    const collection = { ...makeCollection({}), cards: { [FURY]: { quantity: 3, byPrinting: { [OLD]: 2, [R01]: 1 } } } };
    const h = await setup('/collection', { sample: { catalog: one, collection } });
    await choose(h);
    await until(h, () => expect(list()).not.toBeNull());
    const tile = () => list()!.querySelector(`.set-grid li[data-printing="${R01}"]`)!;
    expect(tile().querySelector('.own')?.textContent).toContain('Own 3');
    expect(list()!.querySelector(`li[data-printing="${OLD}"]`)).toBeNull();
    await tap(h, R01, 1);
    press('Add 1 copy');
    await until(h, () => expect(list()).toBeNull());
    expect((await stores.collection.load())!.cards[FURY]).toEqual({ quantity: 4, byPrinting: { [OLD]: 2, [R01]: 2 } });
  });

  it('SEARCH-078 (e): a failed write says so in the checklist and keeps the list; nothing is written', async () => {
    const h = await setup('/collection', { sample: { catalog } });
    await choose(h);
    await until(h, () => expect(list()).not.toBeNull());
    await tap(h, ion, 2);
    const set = backend.set.bind(backend);
    vi.spyOn(backend, 'set').mockImplementation((k, v) => {
      if (k === STORAGE_KEYS.collection) throw new Error('write failed');
      set(k, v);
    });
    press('Add 2 copies');
    await until(h, () => expect(list()!.querySelector('.commit-error')?.textContent).toContain(COMMIT_TEXT.failed));
    expect(list()!.querySelector(`li[data-printing="${ion}"] .badge`)?.textContent?.trim()).toBe('×2');
    expect(await stores.collection.load()).toBeNull();
  });

  /** An empty collection; 2 Ion Arc on the list, and the checklist is closed with Escape while the write is held open. */
  async function closeWhileSaving(fails = false) {
    const h = await setup('/collection', { sample: { catalog } });
    await choose(h);
    await until(h, () => expect(list()).not.toBeNull());
    await tap(h, ion, 2);
    const { spy, finish } = holdSave(fails);
    press('Add 2 copies');
    await until(h, () => {
      expect(spy).toHaveBeenCalledTimes(1);
      expect(list()?.querySelector('.commit')?.textContent?.trim()).toBe('Saving…');
    });
    pressEscape(list()!);
    await until(h, () => {
      expect(list()).toBeNull();
      expect(document.activeElement?.closest('app-empty-state')).toBeTruthy();
    });
    expect(document.querySelector('app-confirm-dialog')).toBeNull();
    expect(snack()).toBeNull();
    return { h, spy, finish };
  }

  it('SEARCH-078 (d) / SPEC-014 AC 33: closed while it saves, the write runs once and "Added 2 copies of 1 card." shows with Undo; the page shows the copies', async () => {
    const { h, spy, finish } = await closeWhileSaving();
    finish();
    await until(h, () => {
      expect(snack()).toBe('Added 2 copies of 1 card.');
      expect(text(h, '#count-line')).toBe('2 copies of 1 card');
    });
    expect(noticeButtons()).toEqual(['Undo']);
    expect(spy).toHaveBeenCalledTimes(1);
    expect((await stores.collection.load())!.cards).toEqual({ 'ion arc': { quantity: 2, byPrinting: { [ion]: 2 } } });
  });

  it('SEARCH-078 (d) / SPEC-014 AC 33 (H-1956): closed while it saves on an empty collection: once the cards show, focus goes from the empty state\'s button to the floating button', async () => {
    const { h, finish } = await closeWhileSaving();
    finish();
    await until(h, () => {
      expect(text(h, '#count-line')).toBe('2 copies of 1 card');
      expect(document.activeElement?.closest('app-page-fab')).toBeTruthy();
    });
  });

  it('SEARCH-078 (d) / SPEC-014 AC 33 / IMP-080: closed while it saves and the write then fails: the page shows its message as a notice with no Undo, and nothing is added', async () => {
    const { h, spy, finish } = await closeWhileSaving(true);
    finish();
    await until(h, () => expect(snack()).toBe(COMMIT_TEXT.failed));
    expect(noticeButtons()).toEqual(['OK']);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(await stores.collection.load()).toBeNull();
    expect(text(h, 'app-empty-state h2')).toBe('Your collection is empty');
  });
});

describe('SPEC-007 COLL-124 withdrawn (v0.42, H-1421, C3): no "Card data as of" line', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));
  const LIVE = '0.3+2026-12-07T17:46:38.192749+00:00';

  it('C3: neither the list nor the empty state shows "Card data as of", with a live catalogVersion', async () => {
    const h = await setup('/collection', { catalogVersion: LIVE });
    expect(el(h).querySelector('app-collection-tile')).not.toBeNull();
    expect(el(h).querySelector('.data-as-of')).toBeNull();
    expect(el(h).textContent).not.toContain('Card data as of');
    TestBed.resetTestingModule();
    const empty = await setup('/collection', { sample: null, catalogVersion: LIVE });
    expect(el(empty).querySelector('app-empty-state')).not.toBeNull();
    expect(el(empty).textContent).not.toContain('Card data as of');
  });
});

describe('UI sweep 2026-12-13 Collection fixes (H-1421)', () => {
  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    vi.restoreAllMocks();
  });

  const snackText = () =>
    document
      .querySelector('mat-snack-bar-container [matsnackbarlabel], mat-snack-bar-container .mat-mdc-simple-snack-bar > :first-child')
      ?.textContent?.trim() ?? null;
  const snackButton = (label: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('mat-snack-bar-container button')).find((b) => b.textContent?.trim() === label) ?? null;
  const folderMore = (h: RouterTestingHarness) =>
    el(h).querySelector<HTMLButtonElement>('button[aria-label="Folder actions for Main binder"]')!;
  const menuItem = (label: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('.mat-mdc-menu-panel [mat-menu-item]')).find((b) => b.textContent?.trim() === label)!;
  const dialogButton = (label: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('mat-dialog-container button')).find((b) => b.textContent?.trim() === label)!;
  const total = async () => Object.values((await stores.collection.load())!.cards).reduce((s, c) => s + c.quantity, 0);

  for (const [label, cancel] of [
    ['Rename', 'Cancel'],
    ['Change icon', 'Cancel'],
    ['Delete folder', 'Cancel'],
  ] as const) {
    it(`finding 1 (WCAG 2.4.3): folder ⋮ → ${label} → ${cancel} puts focus back on "Folder actions for Main binder", not <body>`, async () => {
      const h = await setup(`/collection?in=${MAIN_BINDER}`, { folders: true });
      folderMore(h).focus();
      folderMore(h).click();
      await settle(h);
      menuItem(label).click();
      await settle(h, 10);
      expect(document.querySelector('mat-dialog-container')).not.toBeNull();
      dialogButton(cancel).click();
      await settle(h, 10);
      expect(document.querySelector('mat-dialog-container')).toBeNull();
      expect(document.activeElement).toBe(folderMore(h));
    });
  }

  it('finding 1: Escape in the Edit folder dialog also returns focus to the folder ⋮', async () => {
    const h = await setup(`/collection?in=${MAIN_BINDER}`, { folders: true });
    folderMore(h).click();
    await settle(h);
    menuItem('Rename').click();
    await settle(h, 10);
    document
      .querySelector('mat-dialog-container')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await settle(h, 10);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(document.activeElement).toBe(folderMore(h));
  });

  it('finding 2 / COLL-C9: deleting the last copy of a printing from its card dialog says "Deleted 1 copy of <card>." with Undo (not "no longer in your collection"); Undo restores the copy', async () => {
    const s = generateLargeSample(3);
    const h = await setup('/collection?in=none', { sample: { ...s, decks: [], locks: [] } });
    const before = await total();
    const tile = Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button.tile')).find((b) =>
      /, 1 copy\b/.test(b.getAttribute('aria-label') ?? ''),
    )!;
    const name = tile.getAttribute('aria-label')!.split(', ')[0];
    tile.click();
    await settle(h);
    dialogButton('Delete from collection…').click();
    await settle(h, 10);
    dialogButton('Delete').click();
    await settle(h, 30);
    expect(document.querySelector('app-card-dialog')).toBeNull(); // the printing is gone, so its dialog closed
    expect(await total()).toBe(before - 1);
    expect(snackText()).toBe(`Deleted 1 copy of ${name}.`);
    expect(snackButton('Undo')).not.toBeNull();
    expect(snackButton('OK')).toBeNull();
    snackButton('Undo')!.click();
    await settle(h, 30);
    expect(await total()).toBe(before);
  });

  it('H-2060: deleting the last copy of a printing from its details puts the focus on exactly the tile that took its position', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const h = await setup('/collection?in=none', { sample: { ...generateLargeSample(30), decks: [], locks: [] } });
    const tiles = () => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile button.tile'));
    const entries = () => tiles().map((b) => b.dataset['entry']);
    const at = tiles().findIndex((b, i) => i > 3 && /, 1 copy$/.test(b.getAttribute('aria-label') ?? ''));
    expect(at).toBeGreaterThan(3); // neither the first tile nor its neighbours, so no other way leads to it
    const [gone, next] = entries().slice(at, at + 2);
    tiles()[at].focus(); // as a press does
    tiles()[at].click();
    await settle(h);
    dialogButton('Delete from collection…').click();
    await settle(h, 10);
    dialogButton('Delete').click();
    await settle(h, 30);
    expect(document.querySelector('app-card-dialog')).toBeNull();
    expect(entries()).not.toContain(gone);
    expect(entries()[at]).toBe(next);
    expect((document.activeElement as HTMLElement).dataset['entry']).toBe(next);
  });

  it('finding 3: the filtered count line counts distinct cards like the plain one ("Showing x of 10 cards" next to "… copies of 10 cards")', async () => {
    const h = await setup('/collection');
    expect(text(h, '#count-line')).toMatch(/ copies of 10 cards$/);
    const input = el(h).querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'ashen warden 1';
    input.dispatchEvent(new Event('input'));
    await settle(h, 200);
    // "Ashen Warden 1" has three printings (three tiles), one card.
    expect(el(h).querySelectorAll('app-collection-tile').length).toBe(3);
    expect(text(h, '#count-line')).toBe('Showing 1 of 10 cards');
  });

  describe('a copy excluded by a tag in a deck folder', () => {
    const TAG: Tag = { id: 't1', label: 'Trade', key: 'trade', colour: null, excludeFromDecks: true, createdAt: '2026-12-01T00:00:00.000Z' };
    async function withExcludedCopy() {
      const first = await setup(`/collection?in=${MAIN_BINDER}`, { folders: true, binderCopy: true });
      const entry = el(first).querySelector('[data-entry]')!.getAttribute('data-entry')!;
      TestBed.resetTestingModule();
      const tags: StoredTags = { schemaVersion: 3, updatedAt: '2026-12-01T00:00:00.000Z', tags: [TAG], assignments: { [entry]: ['t1'] } };
      return setup(`/collection?in=${MAIN_BINDER}`, { folders: true, binderCopy: true, tags });
    }

    it('finding 11 / C11: the tag line reads "1 copy excluded by a tag." with "Show it"; once pressed the line goes and the "Excluded from decks" chip shows', async () => {
      const h = await withExcludedCopy();
      expect(text(h, '.tag-line span')).toBe('1 copy excluded by a tag.');
      const show = el(h).querySelector<HTMLButtonElement>('.tag-line button')!;
      expect(show.textContent?.trim()).toBe('Show it');
      show.click();
      await settle(h);
      expect(el(h).querySelector('.tag-line')).toBeNull();
      expect(el(h).querySelector('.extra-chips button')?.getAttribute('aria-label')).toBe('Remove filter: Excluded from decks');
      el(h).querySelector<HTMLButtonElement>('.extra-chips button')!.click();
      await settle(h);
      expect(el(h).querySelector('.tag-line')).not.toBeNull();
    });

    it('finding 9 / COLL-C4: the card dialog has no "not counted in your decks" line; the Where row keeps "Not used for decks: tagged Trade"', async () => {
      const h = await withExcludedCopy();
      el(h).querySelector<HTMLButtonElement>('app-collection-tile button.tile')!.click();
      await settle(h);
      const dlg = document.querySelector('app-card-dialog')!;
      expect(dlg.textContent).not.toContain('not counted in your decks');
      expect(dlg.textContent).toContain('Not used for decks: tagged Trade');
    });
  });
});
