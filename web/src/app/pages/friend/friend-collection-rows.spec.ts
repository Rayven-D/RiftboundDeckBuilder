/**
 * SPEC-018 FRND-093 / AC 50 (H-2060): a long friend's Collection draws only the rows near the view, in the page, on the
 * generated test catalog with a fake `getFriendView` (as friend-queries.spec.ts). jsdom has no layout and doesn't scroll:
 * here every element starts at the top of the page and is empty, the window is as high as `innerHeight` says, the rows
 * stand on their computed height, and `scrollTo` moves the page. The real heights, the bars and Back in a browser are in e2e/friend-collection-h2060.emu.ts.
 */
import { BreakpointObserver } from '@angular/cdk/layout';
import { Location } from '@angular/common';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of } from 'rxjs';
import { buildFriendView } from '@shared/friend-view';
import { routes } from '../../app.routes';
import { CardData, type CatalogResult } from '../../core/cards/card-data';
import type { CollectionCatalogView } from '../../core/decks';
import { FakeFriendsRemote, fakeSync, provideFakeFriends } from '../../core/friends/testing/fake-friends';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { FakeTradesRemote, withTrades } from '../../core/trades/testing/fake-trades';
import { generateLargeSample } from '../../shared/collection/sample-data';
import { resetListScroll } from '../../shared/list-scroll';
import { searchBarIn } from '../../shared/search/testing/no-match';

const { catalog } = generateLargeSample(600); // 200 cards, about four times what is drawn at the start
const CARDS = Object.values(catalog.cards);
const ALL = CARDS.length;
const idOf = (i: number) => `p:${CARDS.at(i)!.defaultPrintingId}`;

let remote: FakeFriendsRemote;
let sourceChanged: Subject<void>;
let shownCatalog: CollectionCatalogView;
let y = 0;
/** Every `scrollTo` of the app. */
let scrolls: ScrollToOptions[];

/** The friend has one copy of each of the 200 cards. */
async function setup(path: string): Promise<RouterTestingHarness> {
  remote = new FakeFriendsRemote();
  remote.viewReply = (uid) => ({
    ok: true,
    view: buildFriendView(
      {
        uid,
        username: uid === 'uB' ? 'Zoë' : 'Ana',
        collection: { cards: Object.fromEntries(CARDS.map((c) => [c.cardKey, { quantity: 1, byPrinting: { [c.defaultPrintingId]: 1 } }])) },
        folders: { folders: [], placements: {} },
        decks: [],
        locks: { locks: [] },
        wishlist: { entries: [] },
        sharing: { hiddenDecks: {}, hiddenFolders: {}, hiddenCards: {} },
      },
      '2026-12-05T14:32:00.000Z',
    ),
  });
  remote.emitFriends([]);
  const sync = withTrades(fakeSync(remote, { username: 'RJ Smith', uid: 'uA' }), new FakeTradesRemote());
  const stores = createBrowserStores(new MemoryBackend(), { now: () => Date.now(), changed: () => undefined, readOnly: () => false });
  shownCatalog = catalog;
  sourceChanged = new Subject<void>();
  const result = async (): Promise<CatalogResult> => ({ status: 'ok', catalog: shownCatalog });
  const cardData: Partial<CardData> = {
    sourceChanged,
    checkPrintings: () => undefined,
    loadCatalog: result,
    reload: result,
    loadBans: async () => null,
    loadLegalityData: async () => null,
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      provideTestStores(stores),
      ...provideFakeFriends(sync, signal(true)),
      { provide: CardData, useValue: cardData },
      { provide: BreakpointObserver, useValue: { observe: (q: string) => of({ matches: q.includes('min-width'), breakpoints: {} }), isMatched: () => false } },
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
/** Settles until `check` holds (a row drawn after a scroll takes a few frames). */
const until = (h: RouterTestingHarness, check: () => void) =>
  vi.waitFor(
    async () => {
      await settle(h);
      check();
    },
    { timeout: 3000, interval: 5 },
  );

const el = (h: RouterTestingHarness) => h.routeNativeElement as HTMLElement;
const txt = (e: Element | null | undefined) => (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
const overlay = () => document.querySelector('.cdk-overlay-container') as HTMLElement;
const hosts = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLElement>('app-collection-tile'));
const tiles = (h: RouterTestingHarness) => Array.from(el(h).querySelectorAll<HTMLButtonElement>('app-collection-tile [data-entry]'));
const drawn = (h: RouterTestingHarness) => tiles(h).map((t) => t.dataset['entry']);
const focused = () => (document.activeElement as HTMLElement | null)?.dataset['entry'];
const viewCalls = () => remote.calls.filter((c) => c.name === 'friendView').length;
const key = (k: string, ctrlKey = false) =>
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, ctrlKey, bubbles: true, cancelable: true }));
const tabStops = (h: RouterTestingHarness) => tiles(h).filter((t) => t.tabIndex === 0).map((t) => t.dataset['entry']);

function moveTo(top: number) {
  y = Math.max(0, top);
  document.documentElement.scrollTop = y;
  document.dispatchEvent(new Event('scroll'));
}

/** Ends a scroll restore that is still running (up to 30 frames), as a user's wheel does: it would move the page of what comes next. */
const endRestore = () => window.dispatchEvent(new Event('wheel'));

describe('A long friend\'s Collection (SPEC-018 FRND-093, AC 50)', () => {
  beforeEach(() => {
    document.querySelectorAll('.cdk-overlay-container').forEach((n) => (n.innerHTML = ''));
    moveTo(0);
    scrolls = [];
    // The rows are drawn for this height; jsdom says 0, while the keys go by `innerHeight`.
    Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: innerHeight });
    vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => y);
    vi.spyOn(window, 'scrollTo').mockImplementation(((o: ScrollToOptions) => {
      scrolls.push(o);
      moveTo(o.top ?? y);
    }) as never);
    vi.spyOn(window, 'scrollBy').mockImplementation(((o: ScrollToOptions) => moveTo(y + (o.top ?? 0))) as never);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ x: 0, y: -y, left: 0, right: 0, top: -y, bottom: -y, width: 0, height: 0 }) as DOMRect,
    );
  });
  afterEach(() => {
    endRestore();
    vi.restoreAllMocks();
    resetListScroll();
    document.documentElement.scrollTop = 0;
    delete (document.documentElement as { clientHeight?: number }).clientHeight; // jsdom's own again
  });

  it('FRND-093 (a), (b), (c) / AC 50: only the rows near the view are drawn; every tile says its place among all of them and the count line counts all cards', async () => {
    const h = await setup('/friends/uB/collection');
    expect(hosts(h).length).toBeGreaterThan(0);
    expect(hosts(h).length).toBeLessThan(ALL / 2);
    expect(hosts(h).map((t) => t.getAttribute('aria-setsize'))).toEqual(hosts(h).map(() => String(ALL)));
    expect(hosts(h).map((t) => t.getAttribute('aria-posinset'))).toEqual(hosts(h).map((_, i) => String(i + 1)));
    expect(txt(el(h).querySelector('#count-line'))).toBe(`${ALL} copies of ${ALL} cards`);
    const list = el(h).querySelector('app-friend-collection [role="list"]')!;
    expect([list.getAttribute('aria-label'), list.getAttribute('aria-describedby')]).toEqual(['Master collection', 'count-line']);
    expect(tabStops(h)).toEqual([idOf(0)]);
  });

  it('FRND-093 (c) / AC 50: Ctrl+End, Ctrl+Home and the arrow keys reach tiles that are not drawn', async () => {
    const h = await setup('/friends/uB/collection');
    expect(drawn(h)).not.toContain(idOf(-1));
    tiles(h)[0].focus();
    key('End', true);
    await until(h, () => expect(focused()).toBe(idOf(-1)));
    expect(tabStops(h)).toEqual([idOf(-1)]);
    expect(document.activeElement!.closest('app-collection-tile')!.getAttribute('aria-posinset')).toBe(String(ALL));
    expect(drawn(h)).not.toContain(idOf(0));
    key('Home', true);
    await until(h, () => expect(focused()).toBe(idOf(0)));
    const first = drawn(h).length;
    for (let i = 1; i <= first; i++) {
      key('ArrowRight');
      await until(h, () => expect(focused()).toBe(idOf(i)));
    }
    expect(viewCalls()).toBe(1);
  }, 30_000); // about 40 key presses, each rendered

  it('FRND-093 (d), FRND-071 (b), (f) / AC 50: Next steps to a card that is not drawn; closing puts the focus on its tile, with no new call', async () => {
    const h = await setup('/friends/uB/collection');
    const calls = viewCalls();
    expect(drawn(h)).not.toContain(idOf(59));
    tiles(h)[4].focus();
    tiles(h)[4].click();
    await settle(h);
    const button = (name: string) => overlay().querySelector<HTMLButtonElement>(`.head-actions button[aria-label="${name}"]`)!;
    for (let i = 5; i <= 60; i++) {
      button('Next card').click();
      await settle(h);
    }
    button('Previous card').click();
    await settle(h);
    expect(txt(overlay().querySelector('h2'))).toBe(CARDS[59].name);
    overlay().querySelector<HTMLButtonElement>('.close-button')!.click();
    await until(h, () => expect(focused()).toBe(idOf(59)));
    expect(document.activeElement!.closest('app-collection-tile')!.getAttribute('aria-posinset')).toBe('60');
    expect(viewCalls()).toBe(calls);
  }, 30_000); // 57 steps, each rendered

  it('FRND-093 (c), COLL-093 (d): after a new sort the Tab stop is the first tile again, not one that is not drawn', async () => {
    const h = await setup('/friends/uB/collection');
    tiles(h)[0].focus();
    key('End', true);
    await until(h, () => expect(focused()).toBe(idOf(-1)));
    moveTo(0);
    searchBarIn(el(h)).sort.set('name');
    await until(h, () => expect(hosts(h)[0].getAttribute('aria-posinset')).toBe('1'));
    expect(tabStops(h)).toEqual([drawn(h)[0]]);
  });

  it('FRND-093 (e), COLL-093 (e) / AC 50: Back restores the position of that friend only, and makes no new call', async () => {
    const h = await setup('/friends/uB/collection');
    TestBed.inject(Router).setUpLocationChangeListener(); // the testing harness doesn't listen for Back
    const restored = () => scrolls.filter((o) => o.behavior === 'instant').map((o) => o.top);
    moveTo(2000);
    await h.navigateByUrl('/friends/uC/collection');
    await settle(h);
    expect(restored()).toEqual([]); // a link to another friend is not a Back
    moveTo(300);
    await h.navigateByUrl('/friends/uC/decks');
    await settle(h);
    const calls = viewCalls();
    moveTo(0);
    TestBed.inject(Location).back();
    await until(h, () => expect(restored()).toEqual([300]));
    expect(TestBed.inject(Router).url).toBe('/friends/uC/collection');
    endRestore();
    TestBed.inject(Location).back();
    await until(h, () => expect(restored()).toEqual([300, 2000]));
    expect(TestBed.inject(Router).url).toBe('/friends/uB/collection');
    expect(viewCalls()).toBe(calls);
  });

  it('FRND-093 (b), PRICE-145: when the card data changes the order, a focused tile that moves to another row keeps the focus', async () => {
    const h = await setup('/friends/uB/collection');
    // The first card's number puts it last in its set's order: every tile after it moves up one place, across the rows.
    const p = CARDS[0].defaultPrintingId;
    const perSet = CARDS.filter((c) => catalog.printings[c.defaultPrintingId].setCode === catalog.printings[p].setCode).length;
    const cols = 7; // 1,152 px, the width without a layout
    expect(perSet).toBeGreaterThan(cols + 1);
    const moved = idOf(cols);
    tiles(h)[cols].focus();
    expect(focused()).toBe(moved);
    shownCatalog = { ...catalog, printings: { ...catalog.printings, [p]: { ...catalog.printings[p], collectorNumber: '099' } } };
    sourceChanged.next();
    await until(h, () => expect(drawn(h)[0]).toBe(idOf(1)));
    expect(drawn(h)[cols - 1]).toBe(moved);
    expect(focused()).toBe(moved);
  });
});
