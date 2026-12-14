/**
 * H-728 (SPEC-016 WISH-004, WISH-005, WISH-020, WISH-022, WISH-030, WISH-032, WISH-080…083; ACs 3, 14, 19): the
 * Wishlist page on the generated test catalog with the gate open. The real-browser checks (tabs, sheet, dialog,
 * Add cards) are `e2e/wishlist.e2e.ts`.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { routes } from '../../app.routes';
import { CardData, CatalogResult } from '../../core/cards/card-data';
import { BrowserStores, createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { STORAGE_KEYS } from '../../core/storage/local-stores';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { provideOpenGate } from '../../core/sync/testing/open-gate';
import { generateLargeSample } from '../../shared/collection/sample-data';
import type { WishlistEntry } from '../../shared/storage/records';

const sample = generateLargeSample(30);
const cards = Object.values(sample.catalog.cards);

interface Setup {
  entries?: number;
  catalogError?: boolean;
  unreadable?: boolean;
  /** 'phone' (< 40rem), 'tablet' (40–64rem) or 'desktop' (≥ 64rem, the default). */
  width?: 'phone' | 'tablet' | 'desktop';
  /** R-06 (H-788): the catalog read waits for this promise (the page stays loading until it settles). */
  hold?: Promise<void>;
}

let stores: BrowserStores;
let backend: MemoryBackend;
/** Tracked writes (each one schedules one debounced sync, SYNC-121). */
let changes = 0;

async function setup(s: Setup = {}): Promise<RouterTestingHarness> {
  backend = new MemoryBackend();
  changes = 0;
  stores = createBrowserStores(backend, { now: () => Date.now(), changed: () => changes++, readOnly: () => false });
  await stores.raw.collection.save(sample.collection);
  for (const d of sample.decks ?? []) await stores.raw.decks.put(d);
  if (s.entries) {
    const entries: WishlistEntry[] = cards.slice(0, s.entries).map((c, i) => {
      const at = new Date(Date.UTC(2026, 11, 1, 12, 0, 0) - i * 60_000).toISOString();
      return { id: `w_spec0${i}`, cardKey: c.cardKey, printingId: c.defaultPrintingId, anyPrinting: true, want: i + 1, fromDecks: {}, createdAt: at, updatedAt: at };
    });
    await stores.raw.wishlist.save({ schemaVersion: 1, updatedAt: entries[0].updatedAt, entries });
  }
  if (s.unreadable) backend.set(STORAGE_KEYS.wishlist, JSON.stringify({ schemaVersion: 2, updatedAt: '', entries: [] }));
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    loadCatalog: async (): Promise<CatalogResult> => {
      if (s.hold) await s.hold;
      return s.catalogError ? { status: 'error' } : { status: 'ok', catalog: sample.catalog };
    },
    reload: async (): Promise<CatalogResult> => ({ status: 'ok', catalog: sample.catalog }),
    loadBans: async () => null,
  };
  const width = s.width ?? 'desktop';
  const matches = (q: string) => (q.includes('max-width') ? width === 'phone' : q.includes('min-width') ? width === 'desktop' : false);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      { provide: CardData, useValue: cardData },
      provideOpenGate(),
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: matches } },
    ],
  });
  const harness = await RouterTestingHarness.create('/wishlist');
  await settle(harness);
  return harness;
}

async function settle(harness: RouterTestingHarness) {
  for (let i = 0; i < 4; i++) {
    await harness.fixture.whenStable();
    harness.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('WishlistPage (H-728)', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));

  it('R-06 (H-788): while loading, 8 skeleton tiles with the 200 ms CSS reveal and aria-busy; then the tiles fade in (skeleton-replaced)', async () => {
    let release!: () => void;
    const hold = new Promise<void>((r) => (release = r));
    const h = await setup({ entries: 3, hold });
    const skeleton = el(h).querySelector('.skeleton.skeleton-delayed[aria-busy="true"]')!;
    expect(skeleton).not.toBeNull();
    expect(skeleton.querySelectorAll('.skeleton-tile.skeleton-block')).toHaveLength(8);
    expect(txt(skeleton.querySelector('.visually-hidden'))).toBe('Loading your wishlist…');
    release();
    await settle(h);
    expect(el(h).querySelector('.skeleton')).toBeNull();
    expect(el(h).querySelector('ul.grid.skeleton-replaced')).not.toBeNull();
    expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(3);
  });

  it('WISH-080 / AC 19: no entries → "Your wishlist is empty" with Add cards; no count line, no search bar, no sidebar', async () => {
    const h = await setup();
    const e = el(h);
    expect(txt(e.querySelector('app-empty-state h2'))).toBe('Your wishlist is empty');
    expect(txt(e.querySelector('app-empty-state p'))).toBe("Add cards or a deck's missing cards.");
    expect(txt(e.querySelector('app-empty-state button'))).toBe('Add cards');
    expect(e.querySelector('#wish-count')).toBeNull();
    expect(e.querySelector('app-card-search')).toBeNull();
    expect(e.querySelector('aside')).toBeNull();
    // WISH-004 (a): no floating button.
    expect(e.querySelector('app-page-fab')).toBeNull();
  });

  it('WISH-083 / AC 19: an unreadable record (schemaVersion 2) → the banner, no tiles, Add cards unavailable; nothing written', async () => {
    const h = await setup({ unreadable: true });
    const e = el(h);
    expect(txt(e.querySelector('[role="alert"]'))).toContain("Your wishlist couldn't be read.");
    expect(e.querySelector('app-wishlist-tile')).toBeNull();
    expect(e.querySelector('button.add-cards')!.getAttribute('aria-disabled')).toBe('true');
    // Never overwritten.
    expect(JSON.parse(backend.get(STORAGE_KEYS.wishlist)!)).toEqual({ schemaVersion: 2, updatedAt: '', entries: [] });
  });

  it('SPEC-016 AC 24 / WISH-028 (H-978): one "Add 1" tap is exactly one local save of the wishlist and one debounced sync; "Remove 1" too; Close just closes', async () => {
    const h = await setup();
    el(h).querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    await settle(h);
    const dlg = document.querySelector<HTMLElement>('mat-dialog-container')!;
    const first = dlg.querySelector<HTMLElement>('li.result')!;
    const save = vi.spyOn(stores.wishlist, 'save');
    changes = 0;
    first.querySelector<HTMLButtonElement>('button.half--add')!.click();
    await settle(h);
    expect(save).toHaveBeenCalledTimes(1);
    expect(changes).toBe(1);
    expect((await stores.wishlist.load())!.entries.map((e) => [e.want, e.anyPrinting])).toEqual([[1, true]]);
    expect(txt(first.querySelector('app-count-badge'))).toBe('×1');
    first.querySelector<HTMLButtonElement>('button.half--remove')!.click();
    await settle(h);
    expect(save).toHaveBeenCalledTimes(2);
    expect(changes).toBe(2);
    expect((await stores.wishlist.load())!.entries).toEqual([]);
    expect(dlg.textContent).not.toMatch(/Add \d+ cards/);
    dlg.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click();
    await settle(h);
    expect(document.querySelector('mat-dialog-container')).toBeNull();
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('WISH-082 (a) / WISH-022: card data not loaded → the card-data banner; Add cards gives the COLL-090 reason', async () => {
    const h = await setup({ entries: 2, catalogError: true });
    const e = el(h);
    expect(txt(e.querySelector('[role="alert"]'))).toContain("Card data couldn't load.");
    expect(e.querySelector('app-wishlist-tile')).toBeNull();
    const add = e.querySelector('button.add-cards')!;
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(add.getAttribute('title')).toBe("Card data didn't load.");
  });

  it('SPEC-016 AC 28 / WISH-022 (H-995): card data not loaded → Add cards is aria-disabled with the COLL-090 reason, and pressing it shows no Add 1 / Remove 1 overlay', async () => {
    const reason = "Card data didn't load.";
    // Both Add cards controls: the title row (with entries) and the empty state (WISH-080).
    for (const entries of [2, 0]) {
      const h = await setup({ entries, catalogError: true });
      const add = el(h).querySelector<HTMLButtonElement>(entries ? 'button.add-cards' : 'app-empty-state button')!;
      expect(add.getAttribute('aria-disabled')).toBe('true');
      expect(add.getAttribute('title')).toBe(reason);
      add.click();
      await settle(h);
      // No dialog, so no result overlay and no Add 1 / Remove 1 halves anywhere.
      expect(document.querySelector('mat-dialog-container')).toBeNull();
      expect(document.querySelector('app-wishlist-add-dialog, li.result, .overlay, button.half--add, button.half--remove')).toBeNull();
      expect(document.body.textContent).not.toMatch(/Add 1|Remove 1/);
      // The press gives the COLL-090 reason instead.
      expect(txt(document.querySelector('.cdk-overlay-container'))).toContain(reason);
      document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
      TestBed.resetTestingModule();
    }
  });

  it('WISH-004 / WISH-005 / WISH-032 (b) / AC 14: desktop: count line (polite status), tiles, first entry selected in the sidebar', async () => {
    const h = await setup({ entries: 3 });
    const e = el(h);
    const count = e.querySelector('#wish-count')!;
    expect(txt(count)).toBe('3 cards, 6 copies wanted');
    expect(count.getAttribute('role')).toBe('status');
    const tiles = Array.from(e.querySelectorAll('app-wishlist-tile button.tile'));
    expect(tiles).toHaveLength(3);
    expect(tiles[0].getAttribute('aria-label')).toBe(`${cards[0].name}, any printing, want 1`);
    expect(tiles[0].getAttribute('aria-current')).toBe('true');
    const aside = e.querySelector('aside')!;
    expect(aside.getAttribute('aria-label')).toBe('Card details');
    // SEARCH-010 / SPEC-014 AC 18 (H-998): the Wishlist page's card search box reads "Search".
    const search = e.querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
    expect(search.placeholder).toBe('Search');
    expect(search.getAttribute('aria-label')).toBe('Search');
    expect(aside.getAttribute('role')).toBeNull(); // complementary by element; not a dialog
    expect(txt(aside.querySelector('h2'))).toBe(cards[0].name);
    const heads = Array.from(aside.querySelectorAll('h3')).map(txt);
    // W6 (H-1423): "Needed for" is left out when no deck needs the card (the sample decks don't).
    expect(heads).toEqual(['Want', 'Printing', heads[2], 'Card']);
    expect(heads[2]).toMatch(/^You (own \d|don't own any yet)/);
    // WISH-C3 (H-1423): the stepper shows just the number; its accessible text stays "Want n".
    const value = aside.querySelector('.value')!;
    expect(txt(value)).toBe('Want 1'); // the exact accessible text
    expect(txt(value.querySelector('.visually-hidden'))).toBe('Want'); // only the number shows
    // ✕ clears to a blank panel (W2, H-1423: no hint), hidden from screen readers.
    (aside.querySelector('button.clear') as HTMLButtonElement).click();
    h.fixture.detectChanges();
    expect(e.querySelector('aside .blank')).not.toBeNull();
    expect(e.querySelector('aside')!.getAttribute('aria-hidden')).toBe('true');
    expect(txt(e.querySelector('aside'))).toBe('');
  });

  it('WISH-040 / H-757: a Want press is heard once: the desktop sidebar value is not live (the count line speaks)',async () => {
    const h = await setup({ entries: 3 });
    const side = el(h).querySelector('aside app-wishlist-stepper .value')!;
    expect(side.getAttribute('aria-live')).toBeNull();
    const plus = el(h).querySelector('aside button[aria-label="Want one more"]') as HTMLButtonElement;
    plus.click();
    // H-1014: the page reloads on the next animation frame after the write, so wait for that reload, not a fixed settle.
    await vi.waitFor(async () => {
      await settle(h);
      expect(txt(el(h).querySelector('#wish-count'))).toBe('3 cards, 7 copies wanted');
    });
    // Only the count line is a live region that changed: the sidebar holds none.
    expect(el(h).querySelector('aside [aria-live]')).toBeNull();
  });

  it('H-757: the sidebar body is the scroll region (overflow auto) so its focusable controls scroll it by keyboard', async () => {
    const h = await setup({ entries: 3 });
    const body = el(h).querySelector('aside .sidebar-body') as HTMLElement;
    expect(body).not.toBeNull();
    expect(body.querySelectorAll('button, select, a[href]').length).toBeGreaterThan(0);
  });

  it('WISH-030: tablet and phone have no sidebar (a tile opens the dialog / sheet instead)', async () => {
    const h = await setup({ entries: 2, width: 'tablet' });
    expect(el(h).querySelector('aside')).toBeNull();
    expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(2);
  });

  it('WISH-020 / WISH-081 (b): a name search narrows the tiles and the count; text-only no match shows the text message with Clear search', async () => {
    const h = await setup({ entries: 3 });
    await h.navigateByUrl(`/wishlist?q=${encodeURIComponent(cards[1].name)}`);
    await settle(h);
    expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(1);
    expect(txt(el(h).querySelector('#wish-count'))).toBe('1 card, 2 copies wanted');
    await h.navigateByUrl('/wishlist?q=zzzz-no-such-card');
    await settle(h);
    expect(el(h).querySelector('app-wishlist-tile')).toBeNull();
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe('No matches.');
    // WISH-C1 (H-1423): no visible count at 0; the live region reads "No matches." (screen-reader text only).
    expect(el(h).querySelector('#wish-count .chip-row')).toBeNull();
    expect(txt(el(h).querySelector('#wish-count .visually-hidden'))).toBe('No matches.');
  });

  // ---- H-1080: WISH-081 / Wishlist AC 33 (SEARCH-052): text only → Clear search; a filter on → Clear all.

  const emptyButtons = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-empty-state button')).map(txt);
  const emptyButton = (h: RouterTestingHarness, label: string) =>
    Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-empty-state button')).find((b) => txt(b) === label)!;
  const field = (h: RouterTestingHarness) => el(h).querySelector<HTMLInputElement>('app-card-search input[type="search"]')!;
  const urlQuery = () => new URLSearchParams(TestBed.inject(Location).path().split('?')[1] ?? '');
  const FILTERS_MSG = 'No matches.';

  it('WISH-081 (b), (c) / AC 33a: ?q=zzzz shows the trimmed text message with Clear search and no Clear all; Clear search empties the box, drops q, shows every entry, focus on the field', async () => {
    const h = await setup({ entries: 3 });
    await h.navigateByUrl(`/wishlist?q=${encodeURIComponent('  zzzz ')}`);
    await settle(h);
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe('No matches.');
    expect(emptyButtons(h)).toEqual(['Clear search']);
    // WISH-C1 (H-1423): no visible count at 0; the live region reads "No matches." (screen-reader text only).
    expect(el(h).querySelector('#wish-count .chip-row')).toBeNull();
    expect(txt(el(h).querySelector('#wish-count .visually-hidden'))).toBe('No matches.');
    emptyButton(h, 'Clear search').click();
    await until(h, () => expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(3));
    expect(field(h).value).toBe('');
    expect(urlQuery().has('q')).toBe(false);
    expect(document.activeElement).toBe(field(h));
    expect(el(h).querySelector('app-empty-state')).toBeNull();
  });

  it('WISH-081 (a), (c) / AC 33b: a filter only (Not owned; every entry is owned) shows the filters message with Clear all; Clear all shows every entry, focus on the field', async () => {
    const h = await setup({ entries: 3 });
    await h.navigateByUrl('/wishlist?owned=not-owned');
    await settle(h);
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe(FILTERS_MSG);
    expect(emptyButtons(h)).toEqual(['Clear all']);
    emptyButton(h, 'Clear all').click();
    await until(h, () => expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(3));
    expect(urlQuery().has('owned')).toBe(false);
    expect(document.activeElement).toBe(field(h));
  });

  it('WISH-081 (a) / AC 33c: text + a filter shows the filters message and Clear all; Clear all keeps the text, so the text-only state shows next', async () => {
    const h = await setup({ entries: 3 });
    await h.navigateByUrl('/wishlist?q=zzzz&owned=not-owned');
    await settle(h);
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe(FILTERS_MSG);
    expect(emptyButtons(h)).toEqual(['Clear all']);
    emptyButton(h, 'Clear all').click();
    await until(h, () => expect(txt(el(h).querySelector('app-empty-state h2'))).toBe('No matches.'));
    expect(field(h).value).toBe('zzzz');
    expect(emptyButtons(h)).toEqual(['Clear search']);
    expect(document.activeElement).toBe(field(h));
    // A name that matches + a filter it fails: the same filters message; Clear all brings the card back.
    await h.navigateByUrl(`/wishlist?q=${encodeURIComponent(cards[0].name)}&set=GNB`);
    await settle(h);
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe(FILTERS_MSG);
    emptyButton(h, 'Clear all').click();
    await until(h, () => expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(1));
    expect(field(h).value).toBe(cards[0].name);
  });

  it('WISH-081 (b) / AC 33d / SEARCH-052 (c): text with only Include rules text on is the text state; after Clear search the toggle is still on', async () => {
    const h = await setup({ entries: 3 });
    await h.navigateByUrl('/wishlist?q=zzzz&rules=1');
    await settle(h);
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe('No matches.');
    expect(emptyButtons(h)).toEqual(['Clear search']);
    emptyButton(h, 'Clear search').click();
    await until(h, () => expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(3));
    expect(urlQuery().get('rules')).toBe('1');
    expect(urlQuery().has('q')).toBe(false);
  });


  it('WISH-006: ?sort=name orders by card name; an unknown sort falls back to Recently added', async () => {
    const h = await setup({ entries: 3 });
    await h.navigateByUrl('/wishlist?sort=name');
    await settle(h);
    const names = Array.from(el(h).querySelectorAll('app-wishlist-tile .name')).map(txt);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })));
    await h.navigateByUrl('/wishlist?sort=bogus');
    await settle(h);
    expect(Array.from(el(h).querySelectorAll('app-wishlist-tile .name')).map(txt)).toEqual(cards.slice(0, 3).map((c) => c.name));
  });
  // ---- H-1050 (a), (b), (c), (e): focus never falls to <body> (WCAG 2.4.3)

  const tileOf = (h: RouterTestingHarness, i: number) =>
    el(h).querySelector<HTMLElement>(`app-wishlist-tile button.tile[aria-label^="${cards[i].name},"]`);
  const snackAction = () => document.querySelector<HTMLButtonElement>('mat-snack-bar-container button');
  const focused = () => document.activeElement as HTMLElement | null;
  const until = async (h: RouterTestingHarness, check: () => void) =>
    vi.waitFor(async () => {
      await settle(h);
      check();
    });

  it('WISH-040 / WISH-042 / H-1050 (a): the sidebar stepper Remove at Want 1 moves focus to the next tile, not <body>', async () => {
    const h = await setup({ entries: 3 });
    const remove = el(h).querySelector<HTMLButtonElement>(`aside button[aria-label="Remove ${cards[0].name} from wishlist"]`)!;
    remove.focus();
    remove.click();
    await until(h, () => {
      expect(focused()).toBe(tileOf(h, 1));
      expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(2);
      expect(focused()).not.toBe(document.body);
    });
  });

  it('WISH-042 / H-1050 (a): Remove from wishlist on the last shown tile moves focus to the previous tile; with none shown, to the search field', async () => {
    const h = await setup({ entries: 3 });
    // The last tile in the order: select it, then Remove from wishlist in the sidebar.
    tileOf(h, 2)!.click();
    await settle(h);
    el(h).querySelector<HTMLButtonElement>('aside button.remove')!.click();
    await until(h, () => expect(focused()).toBe(tileOf(h, 1)));
    // A search shows one card only: removing it leaves no tile, so focus goes to the search field.
    await h.navigateByUrl(`/wishlist?q=${encodeURIComponent(cards[0].name)}`);
    await settle(h);
    expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(1);
    tileOf(h, 0)!.click();
    await settle(h);
    el(h).querySelector<HTMLButtonElement>('aside button.remove')!.click();
    await until(h, () => expect(focused()).toBe(el(h).querySelector('app-card-search input[type="search"]')));
  });

  it('WISH-042 / H-1050 (b): Undo in the "Removed …" notice puts focus on the restored tile and selects it again', async () => {
    const h = await setup({ entries: 3 });
    el(h).querySelector<HTMLButtonElement>('aside button.remove')!.click();
    await until(h, () => {
      expect(snackAction()).not.toBeNull();
      expect(el(h).querySelector('aside .blank')).not.toBeNull(); // WISH-032 (g), W2: blank, no hint
    });
    snackAction()!.focus();
    snackAction()!.click();
    await until(h, () => {
      expect(focused()).toBe(tileOf(h, 0));
      expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(3);
      expect(tileOf(h, 0)!.getAttribute('aria-current')).toBe('true');
      expect(txt(el(h).querySelector('aside h2'))).toBe(cards[0].name);
    });
  });

  it('WISH-042 / H-1050 (b): phone: Undo in the "Removed …" notice puts focus on the restored tile', async () => {
    const h = await setup({ entries: 2, width: 'phone' });
    tileOf(h, 1)!.click();
    await settle(h);
    document.querySelector<HTMLButtonElement>('mat-dialog-container button.remove')!.click();
    await until(h, () => expect(snackAction()).not.toBeNull());
    await until(h, () => expect(document.querySelector('mat-dialog-container')).toBeNull());
    snackAction()!.focus();
    snackAction()!.click();
    await until(h, () => expect(focused()).toBe(tileOf(h, 1)));
  });

  it('WISH-042 / H-1423 Wishlist finding 1: phone sheet Remove focuses the next tile in the shown order, not the first tile', async () => {
    const h = await setup({ entries: 3, width: 'phone' });
    tileOf(h, 1)!.click();
    await settle(h);
    document.querySelector<HTMLButtonElement>('mat-dialog-container button.remove')!.click();
    await until(h, () => expect(document.querySelector('mat-dialog-container')).toBeNull());
    await until(h, () => {
      expect(el(h).querySelectorAll('app-wishlist-tile')).toHaveLength(2);
      expect(tileOf(h, 1)).toBeNull();
      expect(focused()).toBe(tileOf(h, 2)); // the next one, not tileOf(h, 0)
    });
  });

  it('WISH-032 (d) / H-1050 (c): ✕ Clear selection moves focus to the tile that was selected', async () => {
    const h = await setup({ entries: 3 });
    tileOf(h, 1)!.click();
    await settle(h);
    const clear = el(h).querySelector<HTMLButtonElement>('aside button.clear')!;
    clear.focus();
    clear.click();
    await settle(h);
    expect(el(h).querySelector('aside .blank')).not.toBeNull();
    expect(focused()).toBe(tileOf(h, 1));
  });

  it('WISH-080 / H-1050 (e): phone sheet Remove of the last entry moves focus to the empty state\'s Add cards', async () => {
    const h = await setup({ entries: 1, width: 'phone' });
    tileOf(h, 0)!.click();
    await settle(h);
    document.querySelector<HTMLButtonElement>('mat-dialog-container button.remove')!.click();
    await until(h, () => expect(focused()).toBe(el(h).querySelector('app-empty-state button.empty-add')));
    expect(txt(el(h).querySelector('app-empty-state h2'))).toBe('Your wishlist is empty');
  });

  // ---- H-1056 (11), (12)

  it('WISH-032 / H-1056 (11): a search that hides the selected card selects the first shown entry, not the hint', async () => {
    const h = await setup({ entries: 3 });
    tileOf(h, 2)!.click();
    await settle(h);
    expect(txt(el(h).querySelector('aside h2'))).toBe(cards[2].name);
    await h.navigateByUrl(`/wishlist?q=${encodeURIComponent(cards[1].name)}`);
    await settle(h);
    expect(el(h).querySelector('aside .blank')).toBeNull();
    expect(txt(el(h).querySelector('aside h2'))).toBe(cards[1].name);
    expect(tileOf(h, 1)!.getAttribute('aria-current')).toBe('true');
    // No match: no sidebar content (WISH-032 (b)).
    await h.navigateByUrl('/wishlist?q=zzzz-no-such-card');
    await settle(h);
    expect(el(h).querySelector('aside h2')).toBeNull();
  });

  it('WISH-033 (f) / H-1056 (12): Details say "You own" once: the "You own n" lead is the section heading', async () => {
    const h = await setup({ entries: 3 });
    const aside = el(h).querySelector('aside')!;
    const own = Array.from(aside.querySelectorAll('section')).find((x) => /You (own|don't own)/.test(txt(x)))!;
    expect(txt(own.querySelector('h3'))).toMatch(/^You (own \d+( of this printing, \d+ in all)?|don't own any yet)$/);
    expect(txt(own).match(/You own|You don't own/g)).toHaveLength(1);
  });

  // ---- H-1053

  it('WISH-022 / WISH-085 / H-1053: the empty-state Add cards shares the title-row disabled look and icon gap', async () => {
    const h = await setup({ catalogError: true });
    const add = el(h).querySelector<HTMLButtonElement>('app-empty-state button')!;
    expect(add.classList).toContain('empty-add');
    expect(add.getAttribute('aria-disabled')).toBe('true');
    const style = getComputedStyle(add);
    expect(style.opacity).toBe('0.6');
    expect(style.cursor).toBe('not-allowed');
    // The title-row .button--outlined gap (jsdom does not compute `gap`, so read the page's rule).
    const css = Array.from(document.querySelectorAll('style')).map((x) => x.textContent).join(' ');
    expect(css).toMatch(/\.empty-add\[_ngcontent-[^\]]+\]\s*\{[^}]*gap:\s*var\(--space-2\)/);
    TestBed.resetTestingModule();
    const t = await setup({ entries: 2, catalogError: true });
    const title = getComputedStyle(el(t).querySelector('button.add-cards')!);
    expect([title.opacity, title.cursor]).toEqual(['0.6', 'not-allowed']);
  });
});
