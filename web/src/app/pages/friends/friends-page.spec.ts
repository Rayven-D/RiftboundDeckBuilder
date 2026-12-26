import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import type { CollectionCatalogView } from '../../core/decks';
import { FriendsBadge } from '../../core/friends/friends-badge';
import { FakeFriendsRemote, fakeSync, provideFakeFriends, settle, type FakeSync } from '../../core/friends/testing/fake-friends';
import { FakeTradesRemote, tradeRow, withTrades } from '../../core/trades/testing/fake-trades';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import type { FriendView } from '../../shared/friends/friend-view';
import { fixtureCard } from '../../shared/search/search-fixtures';
import { FriendsGate } from './friends-gate';
import { FriendsPage, type FriendsTab } from './friends-page';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

const LEGENDS = ['L1', 'L2'].map((n) => fixtureCard(n, { category: 'legend', type: 'Legend' }));
const CATALOG: CollectionCatalogView = {
  catalogVersion: 'fixture',
  sets: [],
  cards: Object.fromEntries(LEGENDS.map((l) => [l.card.cardKey, l.card])),
  printings: Object.fromEntries(LEGENDS.flatMap((l) => l.printings).map((p) => [p.printingId, p])),
};
const viewOf = (uid: string, over: Partial<FriendView> = {}): FriendView => ({
  uid, username: uid, collection: {}, folders: [], decks: [], wishlist: [], partial: false, asOf: '2026-12-25T00:00:00.000Z', ...over,
});
const deckOf = (legend: string): FriendView['decks'][number] => ({
  id: legend, name: legend, format: 'standard', legend: { cardKey: legend.toLowerCase(), name: legend, qty: 1 }, champion: null,
  main: [], sideboard: [], runes: [], battlefields: [], copies: {}, locked: false, hiddenCount: 0,
});

/** The browser's observer: the test says which tiles are on screen. */
class FakeObserver {
  static all: FakeObserver[] = [];
  target: Element | null = null;
  constructor(private readonly cb: (e: { isIntersecting: boolean }[]) => void, readonly options?: IntersectionObserverInit) {
    FakeObserver.all.push(this);
  }
  observe(el: Element) {
    this.target = el;
  }
  disconnect() {
    this.target = null;
  }
  static show(el: Element, on = true) {
    FakeObserver.all.find((o) => o.target === el)?.cb([{ isIntersecting: on }]);
  }
}

describe('Friends page (SPEC-018 FRND-004, FRND-005, H-832)', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal('IntersectionObserver', FakeObserver);
  });
  afterEach(() => vi.unstubAllGlobals());

  let remote: FakeFriendsRemote;
  let sync: FakeSync;
  let notices: string[];
  let tradesRemote: FakeTradesRemote;
  let catalog: CollectionCatalogView;
  let sourceChanged: Subject<void>;
  let catalogLoads: number;

  async function render(opts: { username?: string | null; tab?: FriendsTab } = {}) {
    remote = new FakeFriendsRemote();
    tradesRemote = new FakeTradesRemote();
    sync = withTrades(fakeSync(remote, { username: opts.username }), tradesRemote); // H-834: the Trades tab lists trades
    notices = [];
    catalog = CATALOG;
    sourceChanged = new Subject<void>();
    catalogLoads = 0;
    const loadCatalog: CardData['loadCatalog'] = async () => {
      catalogLoads++;
      return { status: 'ok', catalog };
    };
    TestBed.configureTestingModule({
      imports: [FriendsPage],
      providers: [
        provideRouter([]),
        ...provideFakeFriends(sync),
        provideTestStores(createBrowserStores(new MemoryBackend(), { now: () => 0, changed: () => undefined, readOnly: () => false })),
        { provide: CardData, useValue: { loadCatalog, sourceChanged } satisfies Partial<CardData> },
      ],
    });
    vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
      notices.push(m);
      return {} as never;
    });
    const fixture = TestBed.createComponent(FriendsPage);
    fixture.componentRef.setInput('tab', opts.tab ?? 'friends');
    await fixture.whenStable();
    await settle();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  async function update(fixture: { whenStable(): Promise<unknown> }) {
    await settle();
    await fixture.whenStable();
  }

  it('FRND-004 / AC 6 no username: only the line and Add username under the header; no listener runs', async () => {
    const { el } = await render({ username: null });
    expect(text(el.querySelector('h1'))).toBe('Friends');
    expect(text(el.querySelector('app-empty-state'))).toContain('Choose a username so friends can find you.');
    expect(Array.from(el.querySelectorAll('button')).map(text)).toEqual(['Add username']);
    expect(el.querySelector('.friends-tabs')).toBeNull();
    expect(remote.incoming.length + remote.outgoing.length + remote.friendLists.length).toBe(0);
  });

  it('FRND-004 / AC 6 when a name is saved the page shows its sections without a reload', async () => {
    const { fixture, el } = await render({ username: null });
    sync.username.set('Dee');
    await update(fixture);
    expect(el.querySelector('.friends-tabs')).not.toBeNull();
    expect(text(el.querySelector('.your-name'))).toContain('Your username: Dee');
  });

  it('FRND-005 (a), (b), (c) / AC 23 header: Add friend, your username with Copy, tab links with counts', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([
      { uid: 'uB', name: 'Zoë', createdAt: 1 },
      { uid: 'uC', name: 'Kai', createdAt: 2 },
    ]);
    remote.emitOutgoing([]);
    TestBed.inject(FriendsBadge).trades.set(1);
    await update(fixture);
    expect(text(el.querySelector('.add-friend'))).toBe('Add friend');
    expect(text(el.querySelector('.your-name strong'))).toBe('RJ Smith');
    expect(el.querySelector('.copy')?.getAttribute('aria-label')).toBe('Copy your username');
    const tabs = Array.from(el.querySelectorAll<HTMLAnchorElement>('.friends-tab'));
    expect(tabs.map((t) => text(t.querySelector('.tab-count')))).toEqual(['2', '1']);
    expect(tabs.map((t) => t.getAttribute('href'))).toEqual(['/friends', '/friends/trades']);
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
    expect(tabs[1].getAttribute('aria-current')).toBeNull();
    expect(text(tabs[0])).toBe('Friends, 2 waiting2'); // visible "Friends 2" (gap), name "Friends, 2 waiting" (hidden text in flow, H-1219)
  });

  it('FRND-005 (c) / AC 23 no counts at 0', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    await update(fixture);
    expect(Array.from(el.querySelectorAll('.friends-tab')).map(text)).toEqual(['Friends', 'Trades']);
  });

  it('FRND-005 (b) / AC 23 Copy puts the display name on the clipboard: "Username copied."', async () => {
    const { el } = await render();
    const write = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    el.querySelector<HTMLButtonElement>('.copy')?.click();
    await settle();
    expect(write).toHaveBeenCalledWith('RJ Smith');
    expect(notices).toEqual(['Username copied.']);
  });

  it('FRND-005 (d) / AC 1 requests: incoming with Decline and Accept, then outgoing "Waiting for {name}" with Cancel request', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([{ uid: 'uA', name: 'RJ Smith', createdAt: 1 }]);
    remote.emitOutgoing([{ uid: 'uC', name: 'Kai', createdAt: 2 }]);
    await update(fixture);
    expect(text(el.querySelector('#requests-heading'))).toBe('Requests');
    const incoming = el.querySelector('[data-list="incoming"] li');
    expect(text(incoming?.querySelector('.who'))).toBe('RJ Smithwants to be friends');
    expect(Array.from(incoming!.querySelectorAll('button')).map(text)).toEqual(['Decline', 'Accept']);
    expect(incoming!.querySelector('[data-action="accept"]')?.getAttribute('aria-label')).toBe('Accept RJ Smith’s request');
    const outgoing = el.querySelector('[data-list="outgoing"] li');
    expect(text(outgoing)).toContain('Waiting for Kai');
    expect(Array.from(outgoing!.querySelectorAll('button')).map(text)).toEqual(['Cancel request']);
  });

  it('FRND-005 (d) the Requests section is left out when both lists are empty; the empty friends line shows', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([]);
    await update(fixture);
    expect(el.querySelector('#requests-heading')).toBeNull();
    const block = el.querySelector('app-empty-state')!;
    expect(text(block.querySelector('h2'))).toBe('No friends yet.');
    expect(Array.from(block.querySelectorAll('button')).map(text)).toEqual(['Add friend']); // FRND-074 (a)
  });

  it('FRND-021 (a), (b) / AC 34 (H-1882) an empty answer from the cache: the placeholders stay, never "No friends yet."', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([], false);
    remote.emitOutgoing([], false);
    remote.emitFriends([], false);
    await update(fixture);
    expect(el.textContent).not.toContain('No friends yet.');
    // FRND-075 (f): three skeleton tiles; the words are heard, not shown.
    expect(el.querySelectorAll('.skeleton-delayed .skeleton-tile')).toHaveLength(3);
    expect(text(el.querySelector('.loading-text.visually-hidden[role="status"]'))).toBe('Loading your friends…');
    expect(el.querySelector('.load-failed')).toBeNull();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    expect(text(el.querySelector('.loading-text'))).toBe('');
  });

  it('FRND-021 (c), (d) / AC 34 (H-1882) the list fails: the banner with Try again; a later answer shows the list and takes the banner away', async () => {
    const { fixture, el } = await render();
    // The 10 s limit sets the same state: listener-state.spec.ts.
    remote.friendLists[0].error();
    await update(fixture);
    const banner = el.querySelector('.load-failed')!;
    expect(banner.getAttribute('role')).toBe('alert');
    expect(text(banner.querySelector('p'))).toBe("Couldn't load your friends. Check your connection and try again.");
    expect(text(banner.querySelector('button'))).toBe('Try again');
    expect(el.querySelector('.skeleton-delayed')).toBeNull();
    expect(el.textContent).not.toContain('No friends yet.');
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(el.querySelectorAll('[data-list="friends"] > li')).toHaveLength(1);
  });

  it('FRND-074 (c) / AC 39 (H-1887) Try again keeps focus while it runs; once the list is there, focus is on the h1', async () => {
    const { fixture, el } = await render();
    remote.friendLists[0].error();
    await update(fixture);
    const button = el.querySelector<HTMLElement>('.load-failed button')!;
    button.focus();
    button.click();
    await update(fixture);
    expect(document.activeElement).toBe(button);
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([]);
    await update(fixture);
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(document.activeElement).toBe(el.querySelector('h1'));
  });

  it('FRND-021 (e) / AC 34 (H-1882) offline: "You\'re offline." with the last known list; with nothing known the block "Offline."', async () => {
    const { fixture, el } = await render();
    sync.online.set(false);
    await update(fixture);
    expect(text(el.querySelector('app-empty-state h2'))).toBe('Offline.');
    expect(el.querySelector('.offline-alert, .load-failed, .skeleton-delayed')).toBeNull();
    expect(el.textContent).not.toContain('No friends yet.');
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }], false);
    await update(fixture);
    const banner = el.querySelector('.offline-alert')!;
    expect(banner.getAttribute('role')).toBe('status');
    expect(text(banner)).toBe("You're offline.");
    expect(el.querySelectorAll('[data-list="friends"] > li')).toHaveLength(1);
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('FRND-005 (d) / FRND-021 friends sorted by name, each with a ⋮ "More for {name}"', async () => {
    const { fixture, el } = await render();
    remote.emitFriends([
      { uid: 'uB', username: 'Zoë' },
      { uid: 'uC', username: 'Kai' },
    ]);
    await update(fixture);
    const rows = Array.from(el.querySelectorAll('[data-list="friends"] li'));
    expect(rows.map((r) => text(r.querySelector('.name')))).toEqual(['Kai', 'Zoë']);
    expect(rows[0].querySelector('.more')?.getAttribute('aria-label')).toBe('More for Kai');
  });

  it('FRND-C2 (H-1423) with no requests the Friends h2 is dropped but the list section keeps the name "Friends"', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([]);
    remote.emitOutgoing([]);
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    expect(el.querySelector('#friends-heading')).toBeNull();
    const section = el.querySelector('[data-list="friends"]')!.closest('section')!;
    expect(section.getAttribute('aria-label')).toBe('Friends');
    expect(section.getAttribute('aria-labelledby')).toBeNull();
    remote.emitIncoming([{ uid: 'uC', name: 'Kai', createdAt: 1 }]);
    await update(fixture);
    expect(text(el.querySelector('#friends-heading'))).toBe('Friends');
    expect(el.querySelector('[data-list="friends"]')!.closest('section')!.getAttribute('aria-labelledby')).toBe('friends-heading');
  });

  it('FRND-C1 (H-1423) the username line shows on the Friends tab only, not on Trades', async () => {
    const { el } = await render({ tab: 'trades' });
    expect(el.querySelector('.your-name')).toBeNull();
    expect(el.querySelector('.copy')).toBeNull();
  });

  it('FRND-022 / H-1423 Friends finding 1: Remove friend, then Cancel puts focus back on the row\'s More button (restoreFocus), nothing removed', async () => {
    const { fixture, el } = await render();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    const more = el.querySelector<HTMLElement>('[data-list="friends"] > li[data-uid="uB"] [data-action="more"]')!;
    expect(more).not.toBeNull();
    const dialog = TestBed.inject(MatDialog);
    let config: Record<string, unknown> | undefined;
    vi.spyOn(dialog, 'open').mockImplementation(((_c: unknown, c: Record<string, unknown>) => {
      config = c;
      return { afterClosed: () => of(false) };
    }) as never);
    (document.activeElement as HTMLElement | null)?.blur();
    const page = fixture.componentInstance as unknown as { remove(f: unknown, i: number): Promise<void> };
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    expect(config?.['restoreFocus']).toBe(more);
    expect(document.activeElement).toBe(more);
    expect(remote.calls).toEqual([]);
  });

  it('FRND-013 Accept calls acceptFriendRequest with the sender uid', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([{ uid: 'uA', name: 'RJ Smith', createdAt: 1 }]);
    remote.emitOutgoing([]);
    await update(fixture);
    remote.reply = () => ({ ok: true, name: 'RJ Smith' });
    el.querySelector<HTMLButtonElement>('[data-action="accept"]')?.click();
    await update(fixture);
    expect(remote.calls).toEqual([{ name: 'accept', arg: 'uA' }]);
    expect(notices).toEqual(["You're now friends with RJ Smith."]);
  });

  it('FRND-013 a failed call keeps the row with an inline error', async () => {
    const { fixture, el } = await render();
    remote.emitIncoming([{ uid: 'uA', name: 'RJ Smith', createdAt: 1 }]);
    remote.emitOutgoing([]);
    await update(fixture);
    remote.reply = () => ({ ok: false, code: 'internal' });
    el.querySelector<HTMLButtonElement>('[data-action="decline"]')?.click();
    await update(fixture);
    expect(text(el.querySelector('.row-error'))).toBe("Couldn't decline the request. Try again.");
  });

  it('FRND-022 / AC 8 Remove friend asks "Remove {name}?" with the spec text, then removes', async () => {
    const { fixture } = await render();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    const dialog = TestBed.inject(MatDialog);
    let data: Record<string, unknown> | undefined;
    vi.spyOn(dialog, 'open').mockImplementation(((_c: unknown, config: { data: Record<string, unknown> }) => {
      data = config.data;
      return { afterClosed: () => of(true) };
    }) as never);
    const page = fixture.componentInstance as unknown as { remove(f: unknown, i: number): Promise<void> };
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    expect(data).toMatchObject({
      title: 'Remove Zoë?',
      body: "You'll stop seeing each other's collections, decks and wishlists.", // F5 (H-1423)
      confirm: 'Remove',
      danger: true,
    });
    expect(data?.['note']).toBeUndefined(); // no open trades (SPEC-019 not built yet)
    expect(remote.calls).toEqual([{ name: 'remove', arg: 'uB' }]);
    expect(notices).toEqual(['Zoë was removed from your friends.']);
  });

  it('FRND-022 with open trades the dialog adds "Your open trades with {name} will be cancelled."', async () => {
    const { fixture } = await render();
    const dialog = TestBed.inject(MatDialog);
    let data: Record<string, unknown> | undefined;
    vi.spyOn(dialog, 'open').mockImplementation(((_c: unknown, config: { data: Record<string, unknown> }) => {
      data = config.data;
      return { afterClosed: () => of(false) };
    }) as never);
    const page = fixture.componentInstance as unknown as {
      friendsSvc: { openTrades: { set(v: Map<string, number>): void } };
      remove(f: unknown, i: number): Promise<void>;
    };
    page.friendsSvc.openTrades.set(new Map([['uB', 1]]));
    await page.remove({ uid: 'uB', username: 'Zoë' }, 0);
    expect(data?.['note']).toBe('Your open trades with Zoë will be cancelled.');
    expect(remote.calls).toEqual([]); // Cancel: nothing removed
  });

  it('TRADE-004 (a) / TRADE-111 (H-834) each friend tile has "Trade" (aria-label "Trade with {name}") opening /friends/trades/new?with=<uid>', async () => {
    const { fixture, el } = await render();
    remote.emitFriends([{ uid: 'uB', username: 'Zoë' }]);
    await update(fixture);
    const trade = el.querySelector('[data-list="friends"] li a.trade')!;
    expect(text(trade)).toBe('Trade');
    expect(trade.getAttribute('aria-label')).toBe('Trade with Zoë');
    expect(trade.getAttribute('href')).toBe('/friends/trades/new?with=uB');
  });

  it('FRND-005 (e) / TRADE-111 (H-834) the Trades tab shows the trades list (its empty state when there are none) and marks Trades current; the tab has id trades-tab (TRADE-110a focus)', async () => {
    const { fixture, el } = await render({ tab: 'trades' });
    tradesRemote.emitOpen([]);
    await update(fixture);
    expect(el.querySelector('app-trades-list')).not.toBeNull();
    expect(el.querySelector('.friends-tab#trades-tab')).not.toBeNull();
    const tabs = Array.from(el.querySelectorAll('.friends-tab'));
    expect(tabs[1].getAttribute('aria-current')).toBe('page');
    expect(el.querySelector('.page-more')?.getAttribute('aria-label')).toBe('More actions'); // FRND-078 (a) / AC 43: on both tabs
    expect(text(el.querySelector('app-empty-state'))).toContain('No trades yet');
    expect(el.querySelector('#friends-heading')).toBeNull();
  });

  describe('FRND-075 to FRND-077 friend tiles (H-1883)', () => {
    const tile = (el: HTMLElement, uid: string) => el.querySelector<HTMLElement>(`[data-list="friends"] > li[data-uid="${uid}"]`)!;
    const counts = (li: Element) => Array.from(li.querySelectorAll('.counts > span')).map((s) => text(s).replace(/,$/, ''));
    const images = (li: Element) => Array.from(li.querySelectorAll<HTMLImageElement>('app-card-thumb img:not(.dimmed)'));
    const calls = () => remote.calls.filter((c) => c.name === 'friendView').map((c) => c.arg);

    it('FRND-005 (d), FRND-075 (b), (d) / AC 40 one link "View {name}" to the Collection, then the chip, Trade and ⋮; no View button; no control inside another', async () => {
      const { fixture, el } = await render();
      remote.emitFriends([{ uid: 'uB', username: 'Bo' }]);
      tradesRemote.emitOpen([tradeRow({ id: 't1', parties: ['uB', 'uA'], partyNames: { uA: 'RJ Smith', uB: 'Bo' }, initiator: 'uB', proposer: 'uB', awaiting: 'uA' })]);
      await update(fixture);
      const li = tile(el, 'uB');
      const controls = Array.from(li.querySelectorAll('a, button'));
      expect(controls.map((c) => c.getAttribute('aria-label'))).toEqual(['View Bo', 'Trade waiting for you from Bo', 'Trade with Bo', 'More for Bo']);
      expect(controls[0].getAttribute('href')).toBe('/friends/uB/collection');
      expect(text(controls[0])).toBe('Bo');
      expect(li.querySelector('a a, a button, button a, button button')).toBeNull();
      expect(text(li)).not.toContain('View');
    });

    it('FRND-075 (c), (d), FRND-076 (b) / AC 40, AC 41 the view arrives: the counts describe the link, the Legends are decorative; before it the initial and no counts', async () => {
      const { fixture, el } = await render();
      remote.viewReply = () => ({
        ok: true,
        view: viewOf('uB', { decks: [deckOf('L1'), deckOf('L2'), deckOf('L1')], collection: { l1: { x: 306 } }, wishlist: [{ id: 'w', cardKey: 'l1', printingId: 'p', anyPrinting: true, want: 7 }] }),
      });
      remote.emitFriends([{ uid: 'uB', username: 'Bo' }]);
      await update(fixture);
      const li = tile(el, 'uB');
      const link = li.querySelector('a.name')!;
      expect(text(li.querySelector('.letter'))).toBe('B');
      expect(counts(li)).toEqual([]);
      expect(link.getAttribute('aria-describedby')).toBeNull();
      FakeObserver.show(li);
      await update(fixture);
      expect(counts(li)).toEqual(['3 decks', '306 copies', '7 wanted']);
      expect(text(li.querySelector('#' + link.getAttribute('aria-describedby')!))).toBe('3 decks, 306 copies, 7 wanted');
      expect(images(li).map((i) => i.getAttribute('src'))).toEqual(LEGENDS.map((l) => l.printings[0].art.thumbnailUrl));
      expect(images(li).every((i) => i.alt === '')).toBe(true);
      expect(li.querySelector('.pictures')!.getAttribute('aria-hidden')).toBe('true');
      expect(li.querySelector('.letter')).toBeNull();
    });

    it('FRND-076 (b), CARD-092 the stand-in list arrives after the tiles: their pictures follow; with no friends to show nothing is read', async () => {
      const { fixture, el } = await render();
      sourceChanged.next();
      await update(fixture);
      expect(catalogLoads).toBe(0);
      const { l1 } = CATALOG.cards;
      catalog = { ...CATALOG, cards: { l1 } }; // the second Legend is not known yet
      remote.viewReply = () => ({ ok: true, view: viewOf('uB', { decks: [deckOf('L1'), deckOf('L2')] }) });
      remote.emitFriends([{ uid: 'uB', username: 'Bo' }]);
      await update(fixture);
      FakeObserver.show(tile(el, 'uB'));
      await update(fixture);
      expect(images(tile(el, 'uB'))).toHaveLength(1);
      catalog = CATALOG;
      sourceChanged.next();
      await update(fixture);
      expect(images(tile(el, 'uB')).map((i) => i.getAttribute('src'))).toEqual(LEGENDS.map((l) => l.printings[0].art.thumbnailUrl));
    });

    it('FRND-075 (c), FRND-076 (c) / AC 40, AC 41 nothing shared: "Nothing shared yet." and the initial', async () => {
      const { fixture, el } = await render();
      remote.viewReply = (uid) => ({ ok: true, view: viewOf(uid) });
      remote.emitFriends([{ uid: 'uK', username: 'Kai' }]);
      await update(fixture);
      FakeObserver.show(tile(el, 'uK'));
      await update(fixture);
      expect(counts(tile(el, 'uK'))).toEqual(['Nothing shared yet.']);
      expect(text(tile(el, 'uK').querySelector('.letter'))).toBe('K');
    });

    it('FRND-077 (a), (d) / AC 42 only tiles within 200 px of the screen load; a failed one shows the initial and no counts, with no message, and is not called again', async () => {
      const { fixture, el } = await render();
      remote.viewReply = () => ({ ok: false, code: 'internal' });
      remote.emitFriends(['a', 'b', 'c'].map((n) => ({ uid: n, username: n })));
      await update(fixture);
      expect(FakeObserver.all.map((o) => o.options?.rootMargin)).toEqual(['200px', '200px', '200px']);
      expect(calls()).toEqual([]);
      const li = tile(el, 'b');
      FakeObserver.show(li);
      await update(fixture);
      FakeObserver.show(li, false);
      FakeObserver.show(li);
      await update(fixture);
      expect(calls()).toEqual(['b']);
      expect(text(li.querySelector('.letter'))).toBe('B');
      expect(counts(li)).toEqual([]);
      expect(el.querySelector('[role="alert"], app-banner')).toBeNull();
      expect(notices).toEqual([]);
    });

    it('FRND-069 / FRND-077 the friend accepts my trade while their tile is on screen: the tile loads their cards once more and is not left empty', async () => {
      const { fixture, el } = await render();
      let copies = 306;
      remote.viewReply = (uid) => ({ ok: true, view: viewOf(uid, { collection: { l1: { x: copies } } }) });
      remote.emitFriends([{ uid: 'uB', username: 'Bo' }, { uid: 'uC', username: 'Cy' }]);
      tradesRemote.emitOpen([tradeRow({ id: 't1' })]);
      await update(fixture);
      FakeObserver.show(tile(el, 'uB'));
      await update(fixture);
      expect(counts(tile(el, 'uB'))).toContain('306 copies');
      copies = 304;
      tradesRemote.stored.set('t1', tradeRow({ id: 't1', status: 'accepted', awaiting: null, closedAt: 3_000 }));
      tradesRemote.emitOpen([]);
      await update(fixture);
      await update(fixture);
      expect(counts(tile(el, 'uB'))).toContain('304 copies');
      expect(calls()).toEqual(['uB', 'uB']); // Cy's tile is not on screen
    });

    it('FRND-075 (f) offline the tiles still open; only Remove friend waits', async () => {
      const { fixture, el } = await render();
      remote.emitFriends([{ uid: 'uB', username: 'Bo' }]);
      sync.online.set(false);
      await update(fixture);
      expect(tile(el, 'uB').querySelector('a.name')!.getAttribute('href')).toBe('/friends/uB/collection');
    });
  });

  describe('FRND-005 (f) / AC 25 "Trade waiting for you" chip (H-1125)', () => {
    // A = uA ("RJ Smith"); friends B (Zoë), C (Kai), D (Dee).
    const FRIENDS = [
      { uid: 'uB', username: 'Zoë' },
      { uid: 'uC', username: 'Kai' },
      { uid: 'uD', username: 'Dee' },
    ];
    const fromB = (id: string, updatedAt: number) =>
      tradeRow({ id, parties: ['uB', 'uA'], partyNames: { uA: 'RJ Smith', uB: 'Zoë' }, initiator: 'uB', proposer: 'uB', awaiting: 'uA', updatedAt });
    const toC = () => tradeRow({ id: 'tc', parties: ['uA', 'uC'], partyNames: { uA: 'RJ Smith', uC: 'Kai' }, awaiting: 'uC' });
    const row = (el: HTMLElement, name: string) =>
      Array.from(el.querySelectorAll('[data-list="friends"] > li')).find((li) => text(li.querySelector('.name')) === name)!;

    it(`AC 25 one trade from B waiting for A: chip on B's tile only (outlined, swap_horiz), named "Trade waiting for you from Zoë", links to /friends/trades/t1; C (waiting for C) and D show none`, async () => {
      const { fixture, el } = await render();
      remote.emitFriends(FRIENDS);
      tradesRemote.emitOpen([fromB('t1', 2_000), toC()]);
      await update(fixture);
      const chip = row(el, 'Zoë').querySelector<HTMLAnchorElement>('a.trade-chip')!;
      expect(text(chip)).toBe('Trade waiting for you');
      expect(chip.querySelector('app-icon')?.getAttribute('name')).toBe('swap_horiz');
      expect(chip.getAttribute('aria-label')).toBe('Trade waiting for you from Zoë');
      expect(chip.getAttribute('href')).toBe('/friends/trades/t1');
      expect(row(el, 'Kai').querySelector('.trade-chip')).toBeNull();
      expect(row(el, 'Dee').querySelector('.trade-chip')).toBeNull();
    });

    it('AC 25 two trades from B: "2 trades waiting for you" links to /friends/trades?with=uB; declining both removes the chip', async () => {
      const { fixture, el } = await render();
      remote.emitFriends(FRIENDS);
      tradesRemote.emitOpen([fromB('t2', 3_000), fromB('t1', 2_000), toC()]);
      await update(fixture);
      const chip = row(el, 'Zoë').querySelector<HTMLAnchorElement>('a.trade-chip')!;
      expect(text(chip)).toBe('2 trades waiting for you');
      expect(chip.getAttribute('aria-label')).toBe('2 trades waiting for you from Zoë');
      expect(chip.getAttribute('href')).toBe('/friends/trades?with=uB');
      // A declines t1 and t2: the listener drops them.
      tradesRemote.emitOpen([toC()]);
      await update(fixture);
      expect(el.querySelector('.trade-chip')).toBeNull();
    });

    it('AC 25 / FRND-075 (d) the chip is outside the tile link and adds nothing to the Trades tab count', async () => {
      const { fixture, el } = await render();
      remote.emitFriends(FRIENDS);
      tradesRemote.emitOpen([fromB('t1', 2_000)]);
      TestBed.inject(FriendsBadge).trades.set(1);
      await update(fixture);
      expect(row(el, 'Zoë').querySelector('a.trade-chip')!.parentElement!.closest('a')).toBeNull();
      expect(text(el.querySelectorAll('.friends-tab')[1].querySelector('.tab-count'))).toBe('1');
    });
  });
});

describe('Friends gate (SPEC-018 FRND-001, H-832)', () => {
  it('FRND-001 / AC 7 signed out: the heading and the sign-in panel, no page and no listener', async () => {
    const remote = new FakeFriendsRemote();
    const sync = fakeSync(remote);
    TestBed.configureTestingModule({
      imports: [FriendsGate],
      providers: [provideRouter([]), ...provideFakeFriends(sync, signal(false))],
    });
    const fixture = TestBed.createComponent(FriendsGate);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(text(el.querySelector('h1'))).toBe('Friends');
    expect(el.querySelector('app-sign-in-panel')).not.toBeNull();
    expect(el.querySelector('app-friends-page')).toBeNull();
  });
});
