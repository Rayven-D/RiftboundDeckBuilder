/**
 * H-834 SPEC-019 the Trades tab: TRADE-110, TRADE-111, TRADE-065 from a tile, AC 14 (groups, tiles, History), and the
 * tiles themselves (TRADE-111a, AC 36, H-1883).
 * Ari = uA is signed in; Bea = uB, Cy = uC.
 */
import { Location } from '@angular/common';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { CardData } from '../../core/cards/card-data';
import type { CollectionCatalogView } from '../../core/decks';
import { FakeFriendsRemote, fakeSync, provideFakeFriends } from '../../core/friends/testing/fake-friends';
import { FakeTradesRemote, tradeRow, withTrades } from '../../core/trades/testing/fake-trades';
import { createBrowserStores } from '../../core/storage/browser-stores';
import { MemoryBackend } from '../../core/storage/kv-backend';
import { provideTestStores } from '../../core/storage/testing/test-stores';
import { FURY, R01, REAL, listDoc } from '../../shared/cards/testing/stand-in-fixtures';
import { withStandIns } from '../../shared/cards/stand-ins';
import { fixtureCard } from '../../shared/search/search-fixtures';
import { forgetPress } from '../../shared/second-press';
import type { TradeHistoryCursor, TradeLine, TradeRow } from '../../shared/trades/trades';
import { TradesList } from './trades-list';
import { clearOverlay, overlay, txt } from './testing/trade-harness';

const line = (cardKey: string, copyKey: string, count: number): TradeLine => ({ cardKey, copyKey, count });
const NOW = Date.now();

/** Bea asks Ari to answer: Ari gets 1, gives 2 (Bea proposed Lightning Rush ×1 for Ion Arc ×2). */
const fromBea = (): TradeRow =>
  tradeRow({ id: 't-bea', proposer: 'uB', awaiting: 'uA', initiator: 'uB', sending: [line('Lightning Rush', 'OGN-030', 1)], receiving: [line('Ion Arc', 'OGN-012', 2)], updatedAt: NOW - 5 * 60_000 });
/** Ari's gift to Cy, waiting for Cy. */
const giftToCy = (): TradeRow =>
  tradeRow({
    id: 't-cy',
    parties: ['uA', 'uC'],
    partyNames: { uA: 'Ari', uC: 'Cy' },
    awaiting: 'uC',
    sending: [line('Ion Arc', 'OGN-012', 1)],
    receiving: [],
    emptySide: 'receiving',
    updatedAt: NOW - 60 * 60_000,
  });
/** Ari's round-2 counter to Bea, waiting for Bea. */
const counterToBea = (): TradeRow => tradeRow({ id: 't-bea2', revision: 2, updatedAt: NOW - 2 * 60_000 });
const closed = (id: string, status: TradeRow['status'], closedAt: number, over: Partial<TradeRow> = {}): TradeRow =>
  tradeRow({ id, status, awaiting: null, closedAt, updatedAt: closedAt, ...over });

async function render(opts: { open?: TradeRow[] | 'fail' | 'none'; history?: { rows: TradeRow[]; more: boolean }[]; historyFails?: boolean; url?: string; friends?: { uid: string; username: string }[]; catalog?: CollectionCatalogView | 'loading' } = {}) {
  clearOverlay();
  const friendsRemote = new FakeFriendsRemote();
  const trades = new FakeTradesRemote();
  if (opts.history) trades.historyPages = opts.history;
  trades.historyFails = !!opts.historyFails;
  const sync = withTrades(fakeSync(friendsRemote, { username: 'Ari', uid: 'uA' }), trades);
  const catalog = opts.catalog ?? { catalogVersion: '', sets: [], cards: {}, printings: {} };
  const loadCatalog: CardData['loadCatalog'] = () => (catalog === 'loading' ? new Promise(() => undefined) : Promise.resolve({ status: 'ok', catalog }));
  TestBed.configureTestingModule({
    imports: [TradesList],
    providers: [provideRouter([{ path: '**', children: [] }]), { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, ...provideFakeFriends(sync),
      provideTestStores(createBrowserStores(new MemoryBackend(), { now: () => 0, changed: () => undefined, readOnly: () => false })),
      { provide: CardData, useValue: { loadCatalog, sourceChanged: new Subject<void>() } satisfies Partial<CardData> },
    ],
  });
  const notices: string[] = [];
  vi.spyOn(TestBed.inject(MatSnackBar), 'open').mockImplementation((m: string) => {
    notices.push(m);
    return {} as never;
  });
  if (opts.url) await TestBed.inject(Router).navigateByUrl(opts.url);
  const fixture = TestBed.createComponent(TradesList);
  const el = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    for (let i = 0; i < 5; i++) {
      await fixture.whenStable();
      fixture.detectChanges();
      await new Promise((r) => setTimeout(r));
    }
  };
  await settle();
  if (opts.friends) friendsRemote.emitFriends(opts.friends);
  if (opts.open === 'fail') trades.openListeners.forEach((l) => l.error());
  else if (opts.open !== 'none') trades.emitOpen(opts.open ?? []);
  await settle();
  return { fixture, el, trades, sync, notices, settle, friendsRemote };
}

const rows = (el: HTMLElement, list: string) => Array.from(el.querySelectorAll(`[data-list="${list}"] > li`));
/** A tile's sides in words, as shown: "You give 2". */
const sides = (tile: Element) => Array.from(tile.querySelectorAll('.side-label')).map((l) => Array.from(l.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent!.trim()).join(''));
/** What a screen reader hears after the tile link's name. */
const described = (tile: Element) =>
  (tile.querySelector('a[aria-describedby]')!.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => {
      const part = tile.querySelector(`[id="${id}"]`)!.cloneNode(true) as Element;
      part.querySelectorAll('[aria-hidden="true"]').forEach((e) => e.remove());
      return txt(part);
    })
    .join(' ');
const heads = (el: HTMLElement) => Array.from(el.querySelectorAll('section h2')).map(txt);

describe('SPEC-019 the Trades tab (H-834)', () => {
  it('TRADE-111 / AC 14 groups in order: "Waiting for you" (Review), "Waiting for friends" (View, Cancel trade), "History"', async () => {
    const { el } = await render({ open: [giftToCy(), fromBea(), counterToBea()], history: [{ rows: [closed('t-old', 'accepted', NOW - 86_400_000)], more: false }] });
    expect(heads(el)).toEqual(['Waiting for you', 'Waiting for friends', 'History']);
    expect(rows(el, 'trades-you')).toHaveLength(1);
    expect(rows(el, 'trades-friends')).toHaveLength(2);
    expect(rows(el, 'trades-history')).toHaveLength(1);
    const you = rows(el, 'trades-you')[0];
    expect(txt(you.querySelector('.review'))).toBe('Review');
    expect(you.querySelector('.review')!.getAttribute('href')).toBe('/friends/trades/t-bea');
    const friend = rows(el, 'trades-friends')[0];
    expect(Array.from(friend.querySelectorAll('.actions a, .actions button')).map(txt)).toEqual(['View', 'Cancel trade']);
  });

  it('TRADE-111 / AC 14 / finding 9 a tile: the friend, "New trade" or "Counter-offer", a relative time, and "You give a" then "You get b" (the editor\'s order)', async () => {
    const { el } = await render({ open: [fromBea(), counterToBea()] });
    const you = rows(el, 'trades-you')[0];
    expect(txt(you.querySelector('.who-name'))).toBe('Bea');
    expect(txt(you.querySelector('time'))).toBe('5 min ago');
    expect(txt(you.querySelector('.round .t'))).toBe('New trade');
    expect(sides(you)).toEqual(['You give 2', 'You get 1']);
    // H-1222: no hidden separator is a flex item beside the time (it would push the time off the right edge).
    expect(you.querySelectorAll('.head > .sr-zero').length).toBe(0);
    expect(you.querySelector('time')!.getAttribute('datetime')).toBe(new Date(fromBea().updatedAt).toISOString());
    expect(txt(rows(el, 'trades-friends')[0].querySelector('.round .t'))).toBe('Counter-offer');
  });

  it('TRADE-014a / TRADE-111 / FRND-C14 / finding 7 a one-sided tile: "You give 1", "You get 0" and one kind chip, "Gift" (no second One-sided tag)', async () => {
    const { el } = await render({ open: [giftToCy()] });
    const r = rows(el, 'trades-friends')[0];
    expect(sides(r)).toEqual(['You give 1', 'You get 0']);
    expect(Array.from(r.querySelectorAll('app-meta-chip .t')).map(txt)).toEqual(['New trade', 'Gift']);
  });

  it('TRADE-111 / AC 14 History: closed trades newest first with their status ("Accepted", "Declined", "You cancelled"); 20 at a time with "Show older trades"', async () => {
    const page1 = [
      closed('h3', 'accepted', NOW - 60_000),
      closed('h2', 'declined', NOW - 120_000, { history: [{ revision: 1, by: 'uB', action: 'declined', at: NOW - 120_000 }] }),
    ];
    const page2 = [closed('h1', 'cancelled', NOW - 86_400_000 * 3, { cancelReason: 'byProposer', history: [{ revision: 1, by: 'uA', action: 'cancelled', at: 0 }] })];
    const { el, trades, settle } = await render({ history: [{ rows: page1, more: true }, { rows: page2, more: false }] });
    expect(rows(el, 'trades-history').map((r) => txt(r.querySelector('.closed-status .t')))).toEqual(['Accepted', 'Declined']);
    // The status element reads exactly its status; the hidden ", " sits outside it (H-1219).
    const first = rows(el, 'trades-history')[0];
    expect(first.querySelector('.closed-status')!.textContent).toBe('Accepted');
    expect(txt(first.querySelector('.chips'))).toBe('Accepted,');
    expect(rows(el, 'trades-history')[0].querySelector('a')!.getAttribute('href')).toBe('/friends/trades/h3');
    expect(trades.historyCalls).toEqual([null]);
    (el.querySelector('.show-older') as HTMLElement).click();
    await settle();
    expect(trades.historyCalls).toHaveLength(2);
    expect(trades.historyCalls[1]).not.toBeNull(); // the cursor of page 1
    expect(rows(el, 'trades-history').map((r) => txt(r.querySelector('.closed-status .t')))).toEqual(['Accepted', 'Declined', 'You cancelled']);
    expect(el.querySelector('.show-older')).toBeNull();
  });

  it('TRADE-111 / H-2143 "Show older trades" pressed twice: the trade that comes up in its place stays shut; a press elsewhere opens it', async () => {
    const { el, settle } = await render({ history: [{ rows: [closed('h2', 'accepted', NOW - 60_000)], more: true }, { rows: [closed('h1', 'accepted', NOW - 120_000)], more: false }] });
    const press = (e: Element, y: number, ms: number) => {
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 100, clientY: y });
      Object.defineProperty(click, 'timeStamp', { value: ms });
      e.dispatchEvent(click);
    };
    forgetPress();
    try {
      press(el.querySelector('.show-older')!, 700, 0);
      await settle();
      const link = rows(el, 'trades-history')[1].querySelector('a')!;
      const opened = vi.fn((e: Event) => e.preventDefault());
      link.addEventListener('click', opened);
      press(link, 700, 130);
      expect(opened).not.toHaveBeenCalled();
      press(link, 400, 130);
      expect(opened).toHaveBeenCalledTimes(1);
    } finally {
      forgetPress();
    }
  });

  it('TRADE-111 / H-2146 (WCAG 2.4.3) "Show older trades" keeps the focus while there are more; after the last page it goes to the first trade that was added', async () => {
    const at = (n: number) => closed(`h${n}`, 'accepted', NOW - n * 60_000);
    const { el, settle } = await render({ history: [{ rows: [at(1)], more: true }, { rows: [at(2)], more: true }, { rows: [at(3), at(4)], more: false }] });
    const older = () => el.querySelector<HTMLElement>('.show-older');
    older()!.focus();
    older()!.click();
    await settle();
    expect(document.activeElement).toBe(older());
    older()!.click();
    await settle();
    expect(older()).toBeNull();
    expect(document.activeElement?.getAttribute('href')).toBe('/friends/trades/h3');
  });

  it('TRADE-111 / H-2146 the last page: focus the user has moved meanwhile stays; with nothing added it goes to the "History" heading', async () => {
    const page1 = { rows: [closed('h1', 'accepted', NOW - 60_000)], more: true };
    const a = await render({ history: [page1, { rows: [closed('h2', 'accepted', NOW - 120_000)], more: false }] });
    a.el.querySelector<HTMLElement>('.show-older')!.click();
    const first = rows(a.el, 'trades-history')[0].querySelector('a')!;
    first.focus();
    await a.settle();
    expect(document.activeElement).toBe(first);
    TestBed.resetTestingModule();
    const b = await render({ history: [page1, { rows: [], more: false }] });
    b.el.querySelector<HTMLElement>('.show-older')!.focus();
    b.el.querySelector<HTMLElement>('.show-older')!.click();
    await b.settle();
    expect(document.activeElement?.id).toBe('trades-history-heading');
  });

  describe('TRADE-111 / H-2145 leaving the tab and coming back', () => {
    const at = (n: number) => closed(`h${n}`, 'accepted', NOW - n * 60_000);
    afterEach(() => void vi.restoreAllMocks());

    /** h1 to h21: a page of 20, and one more. */
    const ALL = Array.from({ length: 21 }, (_, i) => at(i + 1));
    const IDS = ALL.map((t) => t.id);

    /** All 21 are listed, the page is scrolled to 900, and h21 is open. History is then read by hand. */
    async function leave() {
      vi.spyOn(window, 'scrollY', 'get').mockReturnValue(900);
      vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      const t = await render({ url: '/friends/trades', history: [{ rows: ALL.slice(0, 20), more: true }, { rows: ALL.slice(20), more: false }] });
      const router = TestBed.inject(Router);
      router.setUpLocationChangeListener();
      t.el.querySelector<HTMLElement>('.show-older')!.click();
      await t.settle();
      const reads: { limit: number | undefined; answer: (rows: TradeRow[]) => Promise<void> }[] = [];
      t.trades.history = (_uid, _cursor, limit) =>
        new Promise((done) =>
          reads.push({
            limit,
            answer: async (r) => {
              done({ rows: r, cursor: null });
              await settle();
            },
          }),
        );
      let shown: ComponentFixture<TradesList> = t.fixture;
      const settle = async () => {
        for (let i = 0; i < 5; i++) {
          TestBed.tick();
          shown.detectChanges();
          await new Promise((r) => setTimeout(r));
        }
      };
      await router.navigateByUrl('/friends/trades/h21');
      t.fixture.destroy();
      /** The tab again, as the router makes it; what it lists. */
      const show = async () => {
        shown = TestBed.createComponent(TradesList);
        await settle();
      };
      const listed = () => rows(shown.nativeElement as HTMLElement, 'trades-history').map((r) => r.querySelector('a')!.getAttribute('href')!.split('/').pop());
      const back = async () => {
        TestBed.inject(Location).back();
        await vi.waitFor(() => expect(router.url).toBe('/friends/trades'));
        await show();
      };
      return { ...t, router, reads, scrollTo, show, listed, back, close: () => shown.destroy() };
    }

    it('Back shows every loaded trade at once, in the same place; as many are read again, with what changed meanwhile', async () => {
      const t = await leave();
      await t.back();
      expect(t.listed()).toEqual(IDS);
      expect(t.scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'instant' });
      expect(t.reads.map((r) => r.limit)).toEqual([40]);
      await t.reads[0].answer([at(0), ...ALL]); // h0 was answered meanwhile
      expect(t.listed()).toEqual(['h0', ...IDS]);
    });

    it('a new visit starts with the newest 20 at the top, also after a Back', async () => {
      const t = await leave();
      await t.back();
      t.scrollTo.mockClear();
      await t.router.navigateByUrl('/decks');
      t.close();
      await t.router.navigateByUrl('/friends/trades');
      await t.show();
      expect(t.listed()).toEqual([]);
      expect(t.reads.at(-1)!.limit).toBe(20);
      expect(t.scrollTo).not.toHaveBeenCalled();
    });

    it('signing out in between forgets them', async () => {
      const t = await leave();
      t.sync.uid.set(null);
      TestBed.tick();
      t.sync.uid.set('uA');
      TestBed.tick();
      await t.back();
      expect(t.listed()).toEqual([]);
      expect(t.reads.at(-1)!.limit).toBe(20);
    });
  });

  describe('TRADE-111 "Show older trades" while History is read again', () => {
    interface Page {
      rows: TradeRow[];
      cursor: TradeHistoryCursor | null;
    }
    const at = (n: number) => closed(`h${n}`, 'accepted', NOW - (10 - n) * 60_000);
    const cursor = () => ({ __tradeHistoryCursor: true }) as TradeHistoryCursor;

    /** h2 is listed with older ones to come; from here on the test answers each read itself. */
    async function start() {
      const t = await render({ open: [giftToCy()], history: [{ rows: [at(2)], more: true }] });
      const reads: { cursor: TradeHistoryCursor | null; answer: (p: Page | null) => void }[] = [];
      t.trades.history = (_uid, c) => new Promise((answer) => reads.push({ cursor: c, answer }));
      const older = async () => {
        (t.el.querySelector('.show-older') as HTMLElement).click();
        await t.settle();
      };
      /** Cancelling a trade reads History again. */
      const cancel = async () => {
        (rows(t.el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
        await t.settle();
        (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
        await t.settle();
      };
      const answer = async (i: number, page: Page | null) => {
        reads[i].answer(page);
        await t.settle();
      };
      const listed = () => rows(t.el, 'trades-history').map((r) => r.querySelector('a')!.getAttribute('href')!.split('/').pop());
      const isBusy = () => t.el.querySelector('.show-older')!.getAttribute('aria-busy');
      return { ...t, reads, older, cancel, answer, listed, isBusy };
    }

    it('older trades asked for before it are dropped and the button is free again: no trade goes missing', async () => {
      const t = await start();
      await t.older();
      expect(t.isBusy()).toBe('true');
      await t.cancel();
      expect(t.isBusy()).toBeNull();
      const end = cursor();
      await t.answer(1, { rows: [at(3)], cursor: end }); // the newest page now ends before h2
      await t.answer(0, { rows: [at(1)], cursor: null }); // what came after h2
      expect(t.listed()).toEqual(['h3']);
      await t.older();
      expect(t.reads[2].cursor).toBe(end);
      await t.answer(2, { rows: [at(2), at(1)], cursor: null });
      expect(t.listed()).toEqual(['h3', 'h2', 'h1']);
    });

    it('pressed during it, the button waits and goes on from the new page', async () => {
      const t = await start();
      await t.cancel();
      await t.older();
      expect(t.isBusy()).toBe('true');
      expect(t.reads).toHaveLength(1);
      const end = cursor();
      await t.answer(0, { rows: [at(3)], cursor: end });
      expect(t.reads[1].cursor).toBe(end);
      await t.answer(1, { rows: [at(2), at(1)], cursor: null });
      expect(t.listed()).toEqual(['h3', 'h2', 'h1']);
    });
  });

  it('TRADE-111 History is read only once the account is known (a cold load restores the session first), and again after a switch', async () => {
    const { el, sync, trades, settle } = await render({ history: [{ rows: [closed('h1', 'accepted', NOW - 60_000)], more: false }, { rows: [], more: false }] });
    expect(trades.historyCalls).toEqual([null]);
    sync.uid.set(null); // signed out: nothing is read, the rows go
    await settle();
    expect(trades.historyCalls).toHaveLength(1);
    expect(rows(el, 'trades-history')).toHaveLength(0);
    expect(el.querySelector('.load-failed')).toBeNull(); // never "Couldn't load your trade history" while the account is unknown
    sync.uid.set('uA');
    await settle();
    expect(trades.historyCalls).toEqual([null, null]);
  });

  it('TRADE-111 / T9 an empty tab: the heading "No trades yet" only', async () => {
    const { el } = await render();
    const empty = el.querySelector('app-empty-state')!;
    expect(txt(empty.querySelector('h2, h3, .heading'))).toBe('No trades yet');
    expect(txt(empty)).toBe('No trades yet');
    expect(el.querySelector('section.friends-section')).toBeNull();
  });

  it('TRADE-111 loading: the skeleton (aria-hidden), no empty state', async () => {
    const { el } = await render({ open: 'none' });
    expect(el.querySelector('.skeleton-delayed')!.getAttribute('aria-hidden')).toBe('true');
    // TRADE-111a (f): three skeleton tiles; the words are heard, not shown.
    expect(el.querySelectorAll('.skeleton-tile')).toHaveLength(3);
    expect(txt(el.querySelector('.loading-text.visually-hidden[role="status"]'))).toBe('Loading your trades…');
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('TRADE-111 / AC 33 (H-1882) an empty answer from the cache: the placeholders stay, never "No trades yet"; the server\'s empty answer shows it', async () => {
    const { el, trades, settle } = await render({ open: 'none' });
    trades.emitOpen([], false);
    await settle();
    expect(el.querySelector('.skeleton-delayed')).not.toBeNull();
    expect(el.textContent).not.toContain('No trades yet');
    trades.emitOpen([]);
    await settle();
    expect(txt(el.querySelector('app-empty-state h2'))).toBe('No trades yet');
  });

  it('TRADE-111 / AC 33 (H-1882) the listener fails: the banner, no "No trades yet"; a later answer shows the row without Try again', async () => {
    const { el, trades, settle } = await render({ open: 'fail' });
    expect(txt(el.querySelector('.load-failed p'))).toBe("Couldn't load your trades. Check your connection and try again.");
    expect(el.textContent).not.toContain('No trades yet');
    trades.emitOpen([fromBea()]);
    await settle();
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(rows(el, 'trades-you')).toHaveLength(1);
  });

  it('TRADE-111 (H-1882) History that can\'t be read never reads as "No trades yet"', async () => {
    const { el } = await render({ historyFails: true });
    expect(el.querySelector('.load-failed')).not.toBeNull();
    expect(el.textContent).not.toContain('No trades yet');
  });

  it('TRADE-111 / AC 33 (H-1882) offline: "You\'re offline." with the last known list; with nothing known the block "Offline."', async () => {
    const { el, sync, trades, settle } = await render({ open: 'none', historyFails: true });
    sync.online.set(false);
    await settle();
    expect(txt(el.querySelector('app-empty-state h2'))).toBe('Offline.');
    expect(el.querySelector('.offline-alert, .load-failed')).toBeNull();
    trades.emitOpen([fromBea()], false);
    await settle();
    expect(txt(el.querySelector('.offline-alert'))).toBe("You're offline.");
    expect(rows(el, 'trades-you')).toHaveLength(1);
    expect(el.querySelector('app-empty-state')).toBeNull();
  });

  it('TRADE-111 (H-1882) back online, a History read that failed runs again by itself', async () => {
    const { el, sync, trades, settle } = await render({ historyFails: true });
    sync.online.set(false);
    await settle();
    trades.historyFails = false;
    sync.online.set(true);
    await settle();
    expect(trades.historyCalls).toHaveLength(2);
    expect(el.querySelector('.load-failed')).toBeNull();
  });

  it('TRADE-110 the listener fails: "Couldn\'t load your trades…" (role alert) with Try again, which restarts it', async () => {
    const { el, trades, settle } = await render({ open: 'fail' });
    const alert = el.querySelector('.load-failed')!;
    expect(alert.getAttribute('role')).toBe('alert');
    expect(txt(alert.querySelector('p'))).toBe("Couldn't load your trades. Check your connection and try again.");
    const before = trades.openListeners.length;
    (alert.querySelector('button') as HTMLElement).click();
    await settle();
    expect(trades.openListeners.length).toBe(before); // the old one stopped, a new one started
    trades.emitOpen([fromBea()]);
    await settle();
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(rows(el, 'trades-you')).toHaveLength(1);
  });

  it('TRADE-111 History fails: "Couldn\'t load your trade history…" with Try again, which reads it again', async () => {
    const { el, trades, settle } = await render({ historyFails: true });
    expect(txt(el.querySelector('.load-failed p'))).toBe("Couldn't load your trade history. Check your connection and try again.");
    trades.historyFails = false;
    trades.historyPages = [{ rows: [], more: false }, { rows: [closed('h1', 'accepted', NOW - 60_000)], more: false }]; // call 1 failed
    (el.querySelector('.load-failed button') as HTMLElement).click();
    await settle();
    expect(el.querySelector('.load-failed')).toBeNull();
    expect(rows(el, 'trades-history')).toHaveLength(1);
  });

  it('TRADE-065 / TRADE-111 Cancel trade from a row: the confirm "Cancel this trade?" / "Cy won\'t be able to accept it."; Cancel trade → cancelTrade and "Trade cancelled."', async () => {
    const { el, trades, notices, settle } = await render({ open: [giftToCy()] });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    const d = overlay()!.querySelector('app-confirm-dialog')!;
    expect(txt(d.querySelector('h2'))).toBe('Cancel this trade?');
    expect(txt(d.querySelector('.confirm-body'))).toBe("Cy won't be able to accept it.");
    expect([txt(d.querySelector('.cancel')), txt(d.querySelector('.confirm'))]).toEqual(['Keep trade', 'Cancel trade']);
    (d.querySelector('.confirm') as HTMLElement).click();
    await settle();
    expect(trades.calls).toEqual([{ name: 'cancel', input: { tradeId: 't-cy', expectedRevision: 1 } }]);
    expect(notices).toEqual(['Trade cancelled.']);
  });

  it('TRADE-065 / H-1423 Trades finding 2: after Cancel trade removes a row, focus goes to the "Waiting for friends" heading (never the page body)', async () => {
    const { el, settle, trades } = await render({ open: [giftToCy(), counterToBea()] });
    const cy = rows(el, 'trades-friends').find((r) => txt(r.querySelector('.name')).startsWith('Cy'))!;
    (cy.querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    await settle();
    trades.emitOpen([counterToBea()]); // the watch drops the cancelled trade
    await settle();
    expect(rows(el, 'trades-friends')).toHaveLength(1);
    expect(document.activeElement).toBe(el.querySelector('#trades-friends-heading'));
  });

  it('TRADE-065 / H-1423 Trades finding 2: cancelling the last "Waiting for friends" row moves focus to the next group heading', async () => {
    const { el, settle, trades } = await render({ open: [giftToCy(), fromBea()] });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    await settle();
    trades.emitOpen([fromBea()]);
    await settle();
    expect(el.querySelector('#trades-friends-heading')).toBeNull();
    const id = (document.activeElement as HTMLElement | null)?.id ?? '';
    expect(['trades-history-heading', 'trades-you-heading']).toContain(id);
  });

  it('TRADE-065 Keep trade sends nothing', async () => {
    const { el, trades, settle } = await render({ open: [giftToCy()] });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .cancel') as HTMLElement).click();
    await settle();
    expect(trades.calls).toEqual([]);
  });

  it('TRADE-065 / TRADE-150 a refused cancel shows its message under the row (role alert)', async () => {
    const { el, trades, notices, settle } = await render({ open: [giftToCy()] });
    trades.reply = () => ({ ok: false, code: 'failed-precondition', details: { reason: 'TRADE_CLOSED', status: 'accepted' } });
    (rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement).click();
    await settle();
    (overlay()!.querySelector('app-confirm-dialog .confirm') as HTMLElement).click();
    await settle();
    const err = rows(el, 'trades-friends')[0].querySelector('.row-error')!;
    expect(err.getAttribute('role')).toBe('alert');
    expect(txt(err)).not.toBe('');
    expect(notices).toEqual([]);
  });

  it('TRADE-101 offline: Cancel trade is aria-disabled and opens nothing', async () => {
    const { el, sync, trades, settle } = await render({ open: [giftToCy()] });
    sync.online.set(false);
    await settle();
    const b = rows(el, 'trades-friends')[0].querySelector('.cancel-trade') as HTMLElement;
    expect(b.getAttribute('aria-disabled')).toBe('true');
    b.click();
    await settle();
    expect(overlay()?.querySelector('app-confirm-dialog') ?? null).toBeNull();
    expect(trades.calls).toEqual([]);
  });
});

describe('SPEC-019 TRADE-111a trade tiles (H-1883)', () => {
  const cards = [
    fixtureCard('Ion Arc', {}, [{ set: 'OGN', number: '012' }]),
    fixtureCard('Gust', { category: 'spell', type: 'Spell' }, [{ set: 'OGN', number: '020' }]),
    fixtureCard("Kai'Sa", {}, [{ set: 'OGN', number: '039' }]),
    fixtureCard('Windy Peak', { category: 'battlefield', type: 'Battlefield' }, [{ set: 'OGN', number: '290' }]),
  ];
  const catalog: CollectionCatalogView = {
    catalogVersion: 'fixture',
    sets: [],
    cards: Object.fromEntries(cards.map((c) => [c.card.cardKey, c.card])),
    printings: Object.fromEntries(cards.flatMap((c) => c.printings).map((p) => [p.printingId, p])),
  };
  const [ion, gust, kaisa, peak] = cards;
  const of = (c: (typeof cards)[number], count: number) => line(c.card.cardKey, c.card.defaultPrintingId, count);
  const url = (c: (typeof cards)[number]) => c.printings[0].art.thumbnailUrl;
  /** Bea asks Ari for 5 copies (Ion Arc ×3, Gust, Kai'Sa) and gives 1. */
  const five = (over: Partial<TradeRow> = {}) =>
    tradeRow({ id: 't-five', proposer: 'uB', awaiting: 'uA', initiator: 'uB', sending: [of(peak, 1)], receiving: [of(ion, 3), of(gust, 1), of(kaisa, 1)], updatedAt: NOW - 5 * 60_000, ...over });
  const side = (tile: Element, i: number) => tile.querySelectorAll('.side')[i];
  const images = (s: Element) => Array.from(s.querySelectorAll('app-card-thumb img:not(.dimmed)')).map((i) => i.getAttribute('src'));

  it('TRADE-111a (b), (c) / AC 36 "You give 5" left: three pictures in the trade’s order and "+2"; "You get 1" right: one, no number', async () => {
    const { el } = await render({ open: [five()], catalog });
    const t = rows(el, 'trades-you')[0];
    expect(sides(t)).toEqual(['You give 5', 'You get 1']);
    expect(images(side(t, 0))).toEqual([url(ion), url(gust), url(kaisa)]);
    expect(txt(side(t, 0).querySelector('.more-copies'))).toBe('+2');
    expect(images(side(t, 1))).toEqual([url(peak)]);
    expect(side(t, 1).querySelector('.more-copies')).toBeNull();
    expect(side(t, 1).querySelector('.art--landscape')).not.toBeNull(); // a Battlefield is shown whole
    expect(t.querySelector('.avatar')).toBeNull();
  });

  it('TRADE-111a (c) one card × 3 shows one picture and "+2"; a fourth line is counted, not pictured', async () => {
    const { el } = await render({ open: [five({ receiving: [of(ion, 3)], sending: [of(ion, 1), of(gust, 2), of(kaisa, 1), of(peak, 1)] })], catalog });
    const t = rows(el, 'trades-you')[0];
    expect([images(side(t, 0)).length, txt(side(t, 0).querySelector('.more-copies'))]).toEqual([1, '+2']);
    expect([images(side(t, 1)).length, txt(side(t, 1).querySelector('.more-copies'))]).toEqual([3, '+2']);
  });

  it('TRADE-111a (d) / AC 36 one link, "Review Bea’s trade", described by name, chips, time and both sides with the pictured cards’ names; the pictures are hidden', async () => {
    const { el } = await render({ open: [five()], catalog });
    const t = rows(el, 'trades-you')[0];
    const links = t.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('aria-label')).toBe('Review Bea’s trade');
    expect(links[0].getAttribute('href')).toBe('/friends/trades/t-five');
    expect(described(t)).toBe("Bea, New trade, 5 min ago, You give 5: Ion Arc, Gust, Kai'Sa, and 2 more, You get 1: Windy Peak");
    expect(Array.from(t.querySelectorAll('.pictures')).every((p) => p.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('TRADE-111a (c), (d) / AC 36 a gift: the empty side reads "Nothing" with the gift icon; View is the link and Cancel trade is outside it', async () => {
    const { el } = await render({ open: [giftToCy()], catalog });
    const t = rows(el, 'trades-friends')[0];
    expect(txt(side(t, 1).querySelector('.nothing'))).toBe('Nothing');
    expect(side(t, 1).querySelector('app-icon')!.getAttribute('name')).toBe('redeem');
    expect(Array.from(t.querySelectorAll('a')).map((a) => a.getAttribute('aria-label'))).toEqual(['View the trade with Cy']);
    expect(t.querySelector('.cancel-trade')!.closest('a')).toBeNull();
  });

  it('TRADE-111a (b), (d) / AC 36 a History tile has no button; its name is the link', async () => {
    const { el } = await render({ history: [{ rows: [closed('h1', 'accepted', NOW - 60_000)], more: false }], catalog });
    const t = rows(el, 'trades-history')[0];
    expect(t.querySelector('button, .actions')).toBeNull();
    const links = t.querySelectorAll('a');
    expect([links.length, txt(links[0]), links[0].getAttribute('aria-label')]).toEqual([1, 'Bea', 'View the trade with Bea']);
    expect(described(t)).toMatch(/^Accepted, 1 min ago, You give 2/);
  });

  it('TRADE-111a (c) a stand-in shows the card’s default printing, with no label', async () => {
    const view = withStandIns(REAL, listDoc()).view;
    const { el } = await render({ open: [five({ receiving: [line(FURY, R01, 1)] })], catalog: view });
    const s = side(rows(el, 'trades-you')[0], 0);
    expect(images(s)).toEqual([view.printings[view.cards[FURY].defaultPrintingId].art.thumbnailUrl]);
    expect(txt(s.querySelector('.pictures'))).toBe('');
  });

  it('TRADE-111a (c) card data still loading: one empty box per line; a card with no picture: a box without its name', async () => {
    const loading = await render({ open: [five()], catalog: 'loading' });
    expect(side(rows(loading.el, 'trades-you')[0], 0).querySelectorAll('.thumb-box')).toHaveLength(3);
    TestBed.resetTestingModule();
    const { el } = await render({ open: [five()] });
    const s = side(rows(el, 'trades-you')[0], 0);
    expect(s.querySelectorAll('app-card-thumb')).toHaveLength(3);
    expect(images(s)).toEqual([]);
  });
});

describe('SPEC-019 TRADE-111 filter by friend, /friends/trades?with=<uid> (v0.1.13, H-1125; FRND-005 (f) AC 25)', () => {
  const FRIENDS = [
    { uid: 'uB', username: 'Bea' },
    { uid: 'uC', username: 'Cy' },
  ];
  const all = () => ({
    open: [giftToCy(), fromBea(), counterToBea()],
    history: [{ rows: [closed('t-old-b', 'declined', NOW - 86_400_000), closed('t-old-c', 'accepted', NOW - 2 * 86_400_000, { parties: ['uA', 'uC'], partyNames: { uA: 'Ari', uC: 'Cy' } })], more: false }],
    friends: FRIENDS,
  });
  const ids = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLAnchorElement>('[data-list] a[href^="/friends/trades/t"]')).map((a) => a.getAttribute('href'));

  it(`TRADE-111 / AC 25 ?with=uB lists only Bea's trades in each group, under "Showing trades with Bea" and Show all trades (to /friends/trades)`, async () => {
    const { el } = await render({ ...all(), url: '/?with=uB' });
    expect(txt(el.querySelector('.filter-line'))).toBe('Showing trades with Bea');
    const showAll = el.querySelector<HTMLAnchorElement>('a.show-all')!;
    expect(txt(showAll)).toBe('Show all trades');
    expect(showAll.getAttribute('href')).toBe('/friends/trades');
    expect(heads(el)).toEqual(['Waiting for you', 'Waiting for friends', 'History']);
    expect(ids(el)).toEqual(['/friends/trades/t-bea', '/friends/trades/t-bea2', '/friends/trades/t-old-b']);
    expect(el.textContent).not.toContain('Cy');
  });

  it('TRADE-111 an empty group is left out under the filter: ?with=uC shows only "Waiting for friends" and History', async () => {
    const { el } = await render({ ...all(), url: '/?with=uC' });
    expect(txt(el.querySelector('.filter-line'))).toBe('Showing trades with Cy');
    expect(heads(el)).toEqual(['Waiting for friends', 'History']);
    expect(ids(el)).toEqual(['/friends/trades/t-cy', '/friends/trades/t-old-c']);
  });

  it('TRADE-111 a friend with no trades in any group: "No trades with {friend}." instead of the empty state', async () => {
    const { el } = await render({ ...all(), friends: [...FRIENDS, { uid: 'uD', username: 'Dee' }], url: '/?with=uD' });
    expect(txt(el.querySelector('.filter-line'))).toBe('Showing trades with Dee');
    expect(txt(el.querySelector('.no-trades-with'))).toBe('No trades with Dee.');
    expect(txt(el.querySelector('app-empty-state h2'))).toBe('No trades with Dee.'); // FRND-074 (a)
    expect(el.querySelectorAll('section.friends-section')).toHaveLength(0);
  });

  it('TRADE-111 an unknown or removed uid shows the unfiltered tab (no filter line)', async () => {
    const { el } = await render({ ...all(), url: '/?with=uZ' });
    expect(el.querySelector('.filter-line')).toBeNull();
    expect(el.querySelector('a.show-all')).toBeNull();
    expect(ids(el)).toHaveLength(5);
  });

  it('TRADE-111 without ?with= the tab is unfiltered and shows no filter line', async () => {
    const { el } = await render(all());
    expect(el.querySelector('.filter-line')).toBeNull();
    expect(ids(el)).toHaveLength(5);
  });
});
