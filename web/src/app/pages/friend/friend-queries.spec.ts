/**
 * SPEC-018 FRND-058 (b) to (f) (H-1880, H-1881): the search, filters, sorts and no-match blocks of a friend's Collection,
 * Wishlist and Decks, in the page, on the generated test catalog with a fake `getFriendView` (as friend-space.spec.ts).
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { buildFriendView, type FriendView, type FriendViewInput } from '@shared/friend-view';
import { routes } from '../../app.routes';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import { FakeFriendsRemote, fakeSync, provideFakeFriends } from '../../core/friends/testing/fake-friends';
import { createBrowserStores, type BrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { FakeTradesRemote, withTrades } from '../../core/trades/testing/fake-trades';
import { generateLargeSample } from '../../shared/collection/sample-data';
import { emptyFilters, withGroupValues } from '../../shared/search/card-search';
import { noMatchState, pressNoMatch, searchBarIn } from '../../shared/search/testing/no-match';

const sample = generateLargeSample(30);
const keys = Object.keys(sample.catalog.cards);
const [kA, kB, kC, kD] = keys;
const pA = sample.catalog.cards[kA].defaultPrintingId;
const pB = sample.catalog.cards[kB].defaultPrintingId;
const pC = sample.catalog.cards[kC].defaultPrintingId;
const nameOf = (k: string) => sample.catalog.cards[k].name;
const DECK = '11111111-1111-4111-8111-111111111111';
const LOCKED = '22222222-2222-4222-8222-222222222222';
const ASOF = '2026-12-05T14:32:00.000Z';

/** Zoë: A ×3 (1 Card Inbox, 2 in "Open Deck"), B ×2 in the locked deck, C ×1 (Card Inbox); D hidden (listed ×2). */
function zoe(edit?: (input: FriendViewInput) => void): FriendView {
  const input: FriendViewInput = {
    uid: 'uB',
    username: 'Zoë',
    collection: {
      cards: {
        [kA]: { quantity: 3, byPrinting: { [pA]: 3 } },
        [kB]: { quantity: 2, byPrinting: { [pB]: 2 } },
        [kC]: { quantity: 1, byPrinting: { [pC]: 1 } },
        [kD]: { quantity: 1, byPrinting: {} },
      },
    },
    folders: { folders: [], placements: {} },
    decks: [
      {
        id: DECK,
        name: 'Open Deck',
        format: 'standard',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-03T00:00:00.000Z',
        legend: null,
        champion: null,
        main: [
          { cardKey: kA, name: nameOf(kA), qty: 3 },
          { cardKey: kD, name: nameOf(kD), qty: 2 },
        ],
        sideboard: [],
        runes: [],
        battlefields: [],
        copies: { [kA]: { [pA]: 2 }, [kD]: { u: 1 } },
      },
      {
        id: LOCKED,
        name: 'Locked Deck',
        format: 'standard',
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
        legend: null,
        champion: null,
        main: [{ cardKey: kB, name: nameOf(kB), qty: 2 }],
        sideboard: [],
        runes: [],
        battlefields: [],
        copies: { [kB]: { [pB]: 2 } },
      },
    ],
    locks: { locks: [{ deckId: LOCKED }] },
    wishlist: {
      entries: [
        { id: 'w_aaaaaa', cardKey: kA, printingId: pA, anyPrinting: true, want: 2, createdAt: '2026-12-02T00:00:00.000Z' },
        { id: 'w_bbbbbb', cardKey: kC, printingId: pC, anyPrinting: true, want: 1, createdAt: '2026-12-01T00:00:00.000Z' },
      ],
    },
    sharing: { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: { [kD]: { h: true, t: 1 } } },
  };
  edit?.(input);
  return buildFriendView(input, ASOF);
}

let stores: BrowserStores;

/** `phone`: the bars' phone layout and no rail; else the desktop with the rail. */
async function setup(path: string, opts: { phone?: boolean } = {}): Promise<RouterTestingHarness> {
  const remote = new FakeFriendsRemote();
  remote.viewReply = (uid) => ({ ok: true, view: zoe((i) => void (i.uid = uid)) });
  remote.emitFriends([]);
  const sync = withTrades(fakeSync(remote, { username: 'RJ Smith', uid: 'uA' }), new FakeTradesRemote());
  stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  // The viewer owns 2 of A and none of C.
  await stores.raw.collection.save({ schemaVersion: 1, updatedAt: ASOF, catalogVersion: '', cards: { [kA]: { quantity: 2, byPrinting: { [pA]: 2 } } } });
  const result: CatalogResult = { status: 'ok', catalog: sample.catalog };
  const cardData: Partial<CardData> = {
    sourceChanged: new Subject<void>(),
    checkPrintings: () => undefined,
    loadCatalog: async () => result,
    reload: async () => result,
    loadBans: async () => null,
    loadLegalityData: async () => null,
  };
  const matches = (q: string) => q.includes(opts.phone ? 'max-width' : 'min-width');
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      ...provideFakeFriends(sync, signal(true)),
      { provide: CardData, useValue: cardData },
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: matches(q), breakpoints: {} }), isMatched: () => opts.phone ?? false } },
    ],
  });
  const h = await RouterTestingHarness.create(path);
  await settle(h);
  return h;
}

async function settle(h: RouterTestingHarness) {
  for (let i = 0; i < 6; i++) {
    await h.fixture.whenStable();
    h.fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
  }
}

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const address = () => TestBed.inject(Location).path();
const overlay = () => document.querySelector('.cdk-overlay-container') as HTMLElement;
const cardTiles = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile [data-entry]'));
const cardNames = (h: RouterTestingHarness) => cardTiles(h).map((b) => (b.getAttribute('aria-label') ?? '').split(',')[0]);
const wishes = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('.wish-cell app-wishlist-tile button'));
const wishNames = (h: RouterTestingHarness) => wishes(h).map((b) => (b.getAttribute('aria-label') ?? '').split(',')[0]);
const decks = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll('app-deck-tile a[href]')).map((a) => a.getAttribute('href')!.split('/').at(-1));
const setOf = (k: string) => sample.catalog.printings[sample.catalog.cards[k].defaultPrintingId].setCode;

/** Types in the page's search field and waits out its 150 ms. */
async function search(h: RouterTestingHarness, text: string) {
  const box = el(h).querySelector<HTMLInputElement>('.search input')!;
  box.value = text;
  box.dispatchEvent(new Event('input'));
  await new Promise((r) => setTimeout(r, 180));
  await settle(h);
}
async function act(h: RouterTestingHarness, run: () => void) {
  run();
  await settle(h);
}

describe('A friend\'s search, filters and sorts (SPEC-018 FRND-058)', () => {
  beforeEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = '')));
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.removeItem('riftPrices.tcgplayer');
  });

  describe('(c) Collection', () => {
    it('FRND-058 (b), (c), AC 31: search, filter and sort narrow and order the tiles, set the count line and live in the address', async () => {
      const h = await setup('/friends/uB/collection');
      expect(cardNames(h)).toHaveLength(3);
      expect(txt(el(h).querySelector('#count-line'))).toBe('6 copies of 3 cards');
      await act(h, () => searchBarIn(el(h)).filters.set(withGroupValues(emptyFilters(), 'set', [setOf(kC)])));
      expect(cardNames(h)).toEqual([nameOf(kC)]);
      expect(txt(el(h).querySelector('#count-line'))).toBe('Showing 1 of 3 cards');
      expect(address()).toBe(`/friends/uB/collection?set=${setOf(kC)}`);
      await act(h, () => searchBarIn(el(h)).clearAll());
      await act(h, () => searchBarIn(el(h)).sort.set('copies'));
      expect(cardNames(h)[0]).toBe(nameOf(kA)); // ×3
      expect(address()).toBe('/friends/uB/collection?sort=copies');
      await search(h, nameOf(kB));
      expect(cardNames(h)).toEqual([nameOf(kB)]);
      expect(address()).toContain('sort=copies');
    });

    it('FRND-058 (b): a reload or a copied link opens with the same search, filter and sort', async () => {
      const h = await setup(`/friends/uB/collection?set=${setOf(kA)}&sort=name`);
      expect(cardNames(h)).toEqual([nameOf(kA), nameOf(kB)].sort());
      expect(searchBarIn(el(h)).sort()).toBe('name');
    });

    it('FRND-058 (c), AC 33: no Your tags group, no price filter or price sort while prices aren\'t shown', async () => {
      const h = await setup('/friends/uB/collection?sort=price-asc&tag=x');
      const bar = searchBarIn(el(h));
      expect(bar.groups().map((g) => g.id)).not.toContain('tag');
      expect(bar.sorts().map((s) => s.value)).toEqual(['set', 'name', 'copies']);
      expect(bar.sort()).toBe('set');
      expect(bar.price()).toBeNull();
      expect(cardNames(h)).toHaveLength(3);
    });

    it('FRND-058 (c), AC 33, PRICE-131, COLL-141, COLL-142: with prices shown, the price sorts put a chip on the tiles and the range filters', async () => {
      // Invented prices.
      const doc = { schemaVersion: 1, enabled: true, buildAt: '2026-12-14T20:06:31.000Z', p: { [pA]: { id: 900101, n: 3, f: 9 }, [pB]: { id: 900102, n: 1, f: 9 }, [pC]: { id: 900103, n: 2, f: 9 } } };
      localStorage.setItem('riftPrices.tcgplayer', JSON.stringify({ readAt: Date.now(), doc }));
      const h = await setup('/friends/uB/collection');
      expect(el(h).querySelector('app-price-chip')).toBeNull();
      await act(h, () => searchBarIn(el(h)).sort.set('price-asc'));
      expect(cardNames(h)).toEqual([nameOf(kB), nameOf(kC), nameOf(kA)]);
      expect(el(h).querySelectorAll('app-price-chip')).toHaveLength(3);
      expect(document.querySelector('a[href*="tcgplayer.com"]')).toBeNull(); // plain text here too
      expect([...el(h).querySelectorAll('button.tile')].map((b) => b.getAttribute('aria-label')!.match(/, price .+$/)?.[0])).toEqual([', price $1.00', ', price $2.00', ', price $3.00']);
      await act(h, () => searchBarIn(el(h)).priceChange.emit({ min: null, max: 100, noPrice: false }));
      expect(cardNames(h)).toEqual([nameOf(kB)]);
      expect(address()).toContain('priceMax=1');
    });

    it('FRND-058 (f), AC 31: only text typed: "No cards match …" with Clear search; a filter on: Clear all, which keeps the text; the bar stays', async () => {
      const h = await setup('/friends/uB/collection');
      await search(h, 'zzz');
      expect(noMatchState(el(h))).toEqual({ heading: 'No cards match “zzz”.', buttons: ['Clear search'] });
      expect(el(h).textContent).not.toContain('No cards match your search.');
      await act(h, () => searchBarIn(el(h)).filters.set(withGroupValues(emptyFilters(), 'set', [setOf(kC)])));
      expect(noMatchState(el(h))).toEqual({ heading: 'No cards match these filters.', buttons: ['Clear all'] });
      expect(el(h).querySelector('app-card-search')).not.toBeNull();
      await act(h, () => pressNoMatch(el(h), 'Clear all'));
      expect(address()).toBe('/friends/uB/collection?q=zzz');
      await act(h, () => pressNoMatch(el(h), 'Clear search'));
      expect(cardNames(h)).toHaveLength(3);
      expect(address()).toBe('/friends/uB/collection');
    });

    it('FRND-058 (b), H-902: the place (?in=) stays while filtering, and the filter stays when the place changes', async () => {
      const h = await setup('/friends/uB/collection?in=none');
      await act(h, () => searchBarIn(el(h)).filters.set(withGroupValues(emptyFilters(), 'set', [setOf(kC)])));
      expect(address()).toBe(`/friends/uB/collection?in=none&set=${setOf(kC)}`);
      expect(cardNames(h)).toEqual([nameOf(kC)]);
      await act(h, () => el(h).querySelector<HTMLAnchorElement>('a.place-link[href="/friends/uB/collection?in=decks"]')!.click());
      expect(new URLSearchParams(address().split('?')[1]).get('in')).toBe('decks');
      expect(new URLSearchParams(address().split('?')[1]).get('set')).toBe(setOf(kC));
      expect(noMatchState(el(h)).buttons).toEqual(['Clear all', 'Search Master collection']);
      await act(h, () => pressNoMatch(el(h), 'Search Master collection'));
      expect(address()).toBe(`/friends/uB/collection?set=${setOf(kC)}`);
      expect(cardNames(h)).toEqual([nameOf(kC)]);
    });

    it('FRND-058 (c), COLL-121: on a phone the place is a switcher button in the heading; its sheet has the places and no folder action', async () => {
      const h = await setup('/friends/uB/collection', { phone: true });
      expect(el(h).querySelector('select')).toBeNull();
      const button = el(h).querySelector<HTMLButtonElement>('h2 .place-switcher')!;
      expect(button.getAttribute('aria-label')).toBe('Location: Master collection');
      await act(h, () => button.click());
      const links = Array.from(overlay().querySelectorAll<HTMLAnchorElement>('app-place-sheet a.place-link'));
      expect(links.length).toBeGreaterThan(1);
      expect(txt(overlay())).not.toContain('New folder');
      links.find((a) => txt(a).includes('Card Inbox'))!.click();
      await vi.waitFor(async () => {
        await settle(h);
        expect(el(h).querySelector('.place-switcher')!.getAttribute('aria-label')).toBe('Location: Card Inbox');
      });
      expect(address()).toBe('/friends/uB/collection?in=none');
    });

    it('FRND-071 (f), FRND-058 (b): Previous and Next in the card details step over the filtered and sorted tiles', async () => {
      const h = await setup(`/friends/uB/collection?set=${setOf(kA)}&sort=copies`);
      expect(cardNames(h)).toEqual([nameOf(kA), nameOf(kB)]); // C is filtered out
      await act(h, () => cardTiles(h)[0].click());
      const button = (label: string) => overlay().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
      expect(button('Previous card').disabled).toBe(true);
      await act(h, () => button('Next card').click());
      expect(txt(overlay().querySelector('h2'))).toContain(nameOf(kB));
      expect(button('Next card').disabled).toBe(true);
    });

    it('PRICE-131 (c): the grid is one Tab stop; arrow keys move between tiles', async () => {
      const h = await setup('/friends/uB/collection');
      expect(cardTiles(h).map((b) => b.tabIndex)).toEqual([0, -1, -1]);
      cardTiles(h)[0].focus();
      await act(h, () => cardTiles(h)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
      expect(document.activeElement).toBe(cardTiles(h)[1]);
      expect(cardTiles(h).map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
    });
  });

  describe('(e) Wishlist', () => {
    it('FRND-058 (b), (e), AC 31: search and sort narrow and order the entries; no Deck sort; the count is of the entries shown', async () => {
      const h = await setup('/friends/uB/wishlist');
      expect(wishNames(h)).toEqual([nameOf(kA), nameOf(kC)]);
      expect(txt(el(h).querySelector('#wish-count'))).toContain('3 copies wanted');
      expect(searchBarIn(el(h)).sorts().map((s) => s.value)).toEqual(['recent', 'name', 'set']);
      await act(h, () => searchBarIn(el(h)).sort.set('name'));
      expect(wishNames(h)).toEqual([nameOf(kA), nameOf(kC)].sort());
      await search(h, nameOf(kC));
      expect(wishNames(h)).toEqual([nameOf(kC)]);
      expect(txt(el(h).querySelector('#wish-count'))).toContain('1 copy wanted');
      expect(address()).toContain('sort=name');
    });

    it('FRND-058 (e), FRND-056, AC 31: the Owned filter reads your own collection (you own A, not C)', async () => {
      const h = await setup('/friends/uB/wishlist?owned=owned');
      expect(wishNames(h)).toEqual([nameOf(kA)]);
      await act(h, () => searchBarIn(el(h)).filters.set({ ...emptyFilters(), owned: 'not-owned' }));
      expect(wishNames(h)).toEqual([nameOf(kC)]);
    });

    it('FRND-058 (f), WISH-081: "No matches." with Clear search for text, Clear all with a filter on', async () => {
      const h = await setup('/friends/uB/wishlist');
      await search(h, 'zzz');
      expect(noMatchState(el(h))).toEqual({ heading: 'No matches.', buttons: ['Clear search'] });
      await act(h, () => pressNoMatch(el(h), 'Clear search'));
      expect(wishNames(h)).toHaveLength(2);
      await search(h, nameOf(kA));
      await act(h, () => searchBarIn(el(h)).filters.set({ ...emptyFilters(), owned: 'not-owned' }));
      expect(noMatchState(el(h))).toEqual({ heading: 'No matches.', buttons: ['Clear all'] });
      await act(h, () => pressNoMatch(el(h), 'Clear all'));
      expect(wishNames(h)).toEqual([nameOf(kA)]);
    });

    it('FRND-071 (f), FRND-058 (b): the details step over the filtered entries only', async () => {
      const h = await setup('/friends/uB/wishlist?owned=owned', { phone: true });
      await act(h, () => wishes(h)[0].click());
      const steps = Array.from(overlay().querySelectorAll<HTMLButtonElement>('button[aria-label^="Next"], button[aria-label^="Previous"]'));
      expect(steps.length).toBeGreaterThan(0);
      expect(steps.every((b) => b.disabled)).toBe(true);
    });
  });

  describe('(d) Decks', () => {
    it('FRND-058 (b), (d), AC 32: search, Lock and sort as on your own Decks, counted, in the address; no Source, no "Date added"', async () => {
      const h = await setup('/friends/uB/decks');
      expect(decks(h)).toEqual([DECK, LOCKED]);
      expect(txt(el(h).querySelector('#count-line'))).toBe('2 decks');
      await search(h, 'locked');
      expect(decks(h)).toEqual([LOCKED]);
      expect(txt(el(h).querySelector('#count-line'))).toBe('Showing 1 of 2 decks');
      expect(address()).toBe('/friends/uB/decks?q=locked');
      expect(el(h).querySelectorAll('.own-chip')).toHaveLength(4);
      await act(h, () => el(h).querySelector<HTMLButtonElement>('.menu-control')!.click());
      expect(txt(overlay())).toContain('Legality');
      expect(txt(overlay())).not.toContain('Source');
    });

    it('FRND-058 (d): the address opens the filtered and sorted list; a source or "added" in it does nothing', async () => {
      const h = await setup('/friends/uB/decks?sort=name&lock=unlocked');
      expect(decks(h)).toEqual([DECK]);
      TestBed.resetTestingModule();
      expect(decks(await setup('/friends/uB/decks?sort=name'))).toEqual([LOCKED, DECK]);
      TestBed.resetTestingModule();
      expect(decks(await setup('/friends/uB/decks?source=tournament&sort=added'))).toEqual([DECK, LOCKED]);
    });

    it('FRND-058 (d), FRND-053 (b), AC 32: the deck with hidden cards matches none of the three legality filters', async () => {
      for (const legality of ['legal', 'illegal', 'incomplete']) {
        TestBed.resetTestingModule();
        const h = await setup(`/friends/uB/decks?legality=${legality}`);
        expect(decks(h), legality).not.toContain(DECK);
      }
    });

    it('FRND-058 (f), OWN-008, AC 32: "No decks match these filters" with Clear filters; the toolbar and its chips stay above', async () => {
      const h = await setup('/friends/uB/decks?lock=locked');
      await search(h, 'zzz');
      expect(noMatchState(el(h))).toEqual({ heading: 'No decks match these filters', buttons: ['Clear filters'] });
      expect(el(h).querySelector('.deck-toolbar')).not.toBeNull();
      expect(txt(el(h).querySelector('.active-filters-reveal.open .filter-chip'))).toContain('Locked');
      await act(h, () => pressNoMatch(el(h), 'Clear filters'));
      expect(decks(h)).toHaveLength(2);
      expect(address()).toBe('/friends/uB/decks');
    });
  });

  it.each([
    ['collection', '.toolbar', 'toolbar--stuck'],
    ['wishlist', '.toolbar', 'toolbar--stuck'],
    ['decks', '.deck-toolbar', 'deck-toolbar--stuck'],
  ])('FRND-058 (b): on the %s page the bar is marked once it is stuck under the header', async (page, bar, stuck) => {
    const seen: ((e: { isIntersecting: boolean }[]) => void)[] = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
          seen.push(cb);
        }
        observe = () => undefined;
        unobserve = () => undefined;
        disconnect = () => undefined;
      },
    );
    const h = await setup(`/friends/uB/${page}`);
    const classes = () => (el(h).querySelector(bar) ?? el(h).querySelector('app-card-search'))!.classList;
    expect(classes()).not.toContain(stuck);
    await act(h, () => seen.forEach((cb) => cb([{ isIntersecting: false }])));
    expect(classes()).toContain(stuck);
  });

  it('FRND-058 (b), COLL-060, SEARCH-071, AC 31: your own saved view is never read and never written', async () => {
    const h = await setup('/friends/uB/collection');
    const load = vi.spyOn(stores.viewState, 'load');
    const save = vi.spyOn(stores.viewState, 'save');
    await act(h, () => searchBarIn(el(h)).sort.set('copies'));
    await act(h, () => searchBarIn(el(h)).filters.set(withGroupValues(emptyFilters(), 'set', [setOf(kA)])));
    await h.navigateByUrl('/friends/uB/wishlist');
    await settle(h);
    await act(h, () => searchBarIn(el(h)).sort.set('name'));
    await h.navigateByUrl('/friends/uB/decks');
    await settle(h);
    await search(h, 'open');
    expect(load).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it.each(['collection', 'wishlist', 'decks'])('FRND-058 (b): another friend\'s %s starts fresh, and Back brings the search back', async (page) => {
    const h = await setup(`/friends/uB/${page}`);
    TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
    await search(h, 'zzz');
    expect(noMatchState(el(h)).heading).not.toBe('');
    await h.navigateByUrl(`/friends/uC/${page}`);
    await settle(h);
    expect(el(h).querySelector<HTMLInputElement>('.search input')!.value).toBe('');
    expect(TestBed.inject(Router).url).toBe(`/friends/uC/${page}`);
    TestBed.inject(Location).back();
    await vi.waitFor(async () => {
      await settle(h);
      expect(el(h).querySelector<HTMLInputElement>('.search input')!.value).toBe('zzz');
    });
    expect(address()).toBe(`/friends/uB/${page}?q=zzz`);
  });
});
